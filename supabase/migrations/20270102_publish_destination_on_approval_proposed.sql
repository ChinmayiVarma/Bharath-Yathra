-- ============================================================================
-- Bharat Yathra — Publish Approved Destination Submissions (Proposed)
-- ============================================================================
-- Purpose:
--   Extends public.moderate_contribution_submission() so that approving a
--   'destination_submission' atomically:
--     1. Validates submission fields and jurisdiction.
--     2. Inserts the approved destination into public.destinations with
--        verification_status = 'approved' and safety_status = 'not_yet_verified'
--        (without duplicating existing destinations on retry/duplicate name+state).
--     3. Links contribution_submissions.destination_id to the published row.
--     4. Awards configured Yathra Credits exactly once.
--
-- Security:
--   - Does NOT grant INSERT/UPDATE/DELETE on public.destinations to clients.
--   - Preserves SECURITY DEFINER, SET search_path = '', and least-privilege grants.
--   - Preserves all existing destinations, roles, and V9 RLS policies.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.moderate_contribution_submission(
  p_submission_id uuid,
  p_decision text,
  p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_sub public.contribution_submissions%ROWTYPE;
  v_credits integer := 0;
  v_label text;
  v_tx_id uuid;
  v_published_dest_id integer;
  v_lat_text text;
  v_lon_text text;
  v_lat numeric(10,7);
  v_lon numeric(10,7);
BEGIN
  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Decision must be approved or rejected';
  END IF;

  SELECT * INTO v_sub
  FROM public.contribution_submissions
  WHERE id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;

  IF NOT public.can_moderate_state(v_sub.state) THEN
    RAISE EXCEPTION 'Unauthorized: outside administrator jurisdiction';
  END IF;

  IF v_sub.user_id = v_admin_id THEN
    RAISE EXCEPTION 'Self-approval blocked: you cannot moderate your own submission';
  END IF;

  IF v_sub.status <> 'pending' THEN
    RAISE EXCEPTION 'Submission already moderated (current status: %)', v_sub.status;
  END IF;

  IF p_decision = 'rejected' THEN
    IF pg_catalog.length(pg_catalog.btrim(COALESCE(p_note, ''))) < 8 THEN
      RAISE EXCEPTION 'Rejection reason must be at least 8 characters';
    END IF;

    UPDATE public.contribution_submissions
    SET status = 'rejected',
        reviewed_by = v_admin_id,
        review_note = pg_catalog.btrim(p_note),
        reviewed_at = now(),
        credits_awarded = 0
    WHERE id = v_sub.id;

    RETURN jsonb_build_object('status', 'rejected', 'credits_awarded', 0);
  END IF;

  v_published_dest_id := v_sub.destination_id;

  -- Publish approved destination_submission into public.destinations atomically
  IF v_sub.contribution_type = 'destination_submission' AND v_published_dest_id IS NULL THEN
    IF NULLIF(pg_catalog.btrim(COALESCE(v_sub.state, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Destination submission requires a valid state before publishing';
    END IF;

    v_lat_text := NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'lat', '')), '');
    v_lon_text := NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'lon', '')), '');

    IF v_lat_text IS NULL OR v_lon_text IS NULL THEN
      RAISE EXCEPTION 'Destination submission requires valid latitude and longitude coordinates';
    END IF;
    IF v_lat_text !~ '^-?[0-9]+(\.[0-9]+)?$' OR v_lon_text !~ '^-?[0-9]+(\.[0-9]+)?$' THEN
      RAISE EXCEPTION 'Destination coordinates must be valid numbers';
    END IF;

    v_lat := v_lat_text::numeric(10,7);
    v_lon := v_lon_text::numeric(10,7);
    IF v_lat < -90 OR v_lat > 90 OR v_lon < -180 OR v_lon > 180 THEN
      RAISE EXCEPTION 'Destination coordinates are out of valid range';
    END IF;

    -- Serialize concurrent approvals for the same normalized (name, state)
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(
        'bharath_yathra_publish_dest:'
        || pg_catalog.lower(pg_catalog.btrim(v_sub.title))
        || '|'
        || pg_catalog.lower(pg_catalog.btrim(v_sub.state))
      )
    );

    -- Reject duplicate submissions instead of silently linking or awarding credits
    IF EXISTS (
      SELECT 1
      FROM public.destinations d
      WHERE pg_catalog.lower(pg_catalog.btrim(d.name)) = pg_catalog.lower(pg_catalog.btrim(v_sub.title))
        AND pg_catalog.lower(pg_catalog.btrim(COALESCE(d.state, ''))) = pg_catalog.lower(pg_catalog.btrim(v_sub.state))
        AND pg_catalog.lower(COALESCE(d.verification_status, '')) IN ('approved', 'sample')
    ) THEN
      RAISE EXCEPTION 'A published destination with this name and state already exists; reject as duplicate instead';
    END IF;

    INSERT INTO public.destinations (
      name,
      state,
      district,
      region,
      category,
      terrain,
      description,
      history,
      latitude,
      longitude,
      nearest_transit,
      safety_status,
      verification_status,
      is_ai_illustration,
      created_by
    )
    VALUES (
      pg_catalog.btrim(v_sub.title),
      pg_catalog.btrim(v_sub.state),
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'district', '')), ''),
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'region', '')), ''),
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'category', '')), ''),
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'terrain', '')), ''),
      COALESCE(
        NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'description', '')), ''),
        v_sub.evidence_notes,
        pg_catalog.btrim(v_sub.title)
      ),
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'history', '')), ''),
      v_lat,
      v_lon,
      NULLIF(pg_catalog.btrim(COALESCE(v_sub.payload->>'nearest_transit', '')), ''),
      'not_yet_verified',
      'approved',
      false,
      v_sub.user_id
    )
    RETURNING id INTO v_published_dest_id;
  END IF;

  SELECT c.credits, c.label INTO v_credits, v_label
  FROM public.credit_reward_configs c
  WHERE c.reward_key = v_sub.contribution_type AND c.is_active = true;
  v_credits := COALESCE(v_credits, 0);

  IF v_credits > 0 THEN
    INSERT INTO public.credit_wallets (user_id, available_credits, total_earned, total_redeemed)
    VALUES (v_sub.user_id, 0, 0, 0)
    ON CONFLICT (user_id) DO NOTHING;

    PERFORM 1 FROM public.credit_wallets WHERE user_id = v_sub.user_id FOR UPDATE;

    INSERT INTO public.credit_transactions (
      user_id, amount, tx_type, reward_key, description, reference_type, reference_id, acted_by
    )
    VALUES (
      v_sub.user_id,
      v_credits,
      'contribution_reward',
      v_sub.contribution_type,
      COALESCE(v_label, 'Contribution approved') || ': ' || v_sub.title,
      'contribution_submission',
      v_sub.id::text,
      v_admin_id
    )
    RETURNING id INTO v_tx_id;

    UPDATE public.credit_wallets
    SET available_credits = available_credits + v_credits,
        total_earned = total_earned + v_credits,
        updated_at = now()
    WHERE user_id = v_sub.user_id;
  ELSE
    v_credits := 0;
    v_tx_id := NULL;
  END IF;

  UPDATE public.contribution_submissions
  SET status = 'approved',
      destination_id = COALESCE(v_sub.destination_id, v_published_dest_id),
      reviewed_by = v_admin_id,
      review_note = NULLIF(pg_catalog.btrim(COALESCE(p_note, '')), ''),
      reviewed_at = now(),
      credits_awarded = v_credits,
      credit_transaction_id = v_tx_id
  WHERE id = v_sub.id;

  RETURN jsonb_build_object(
    'status', 'approved',
    'credits_awarded', v_credits,
    'transaction_id', v_tx_id,
    'destination_id', v_published_dest_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.moderate_contribution_submission(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_contribution_submission(uuid, text, text) TO authenticated;
