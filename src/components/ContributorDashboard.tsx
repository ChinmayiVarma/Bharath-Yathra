import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, MapPinPlus, Info, Eye, Pencil, Upload, Trash2 } from 'lucide-react';
import type { Category, Destination, Region } from '../types';
import type { DestinationSubmission, UserAccount, VerificationFlowKind } from '../types/rbac';
import type { UserCreditsState } from '../services/creditsService';
import { YathraCreditsWallet } from './YathraCreditsWallet';
import { ContributorKycCard } from './ContributorKycCard';
import {
  canEditSubmission,
  canSubmitDestination,
  createEntityId,
  formatDisplayTimestamp,
  hasDuplicateDestination,
  INDIAN_STATES_AND_UTS,
  isKycVerifiedContributor,
  isMeaningfulText,
  isSimulatedDemoAccount,
  normalizeIndianState,
  nowIso,
  validateIndianCoordinates,
  validatePhotoFile,
} from '../utils/permissions';

interface ContributorDashboardProps {
  user: UserAccount;
  destinations: Destination[];
  submissions: DestinationSubmission[];
  creditsState?: UserCreditsState;
  creditsLoading?: boolean;
  onStartVerification: (flow: VerificationFlowKind) => void;
  onSubmitDestination: (submission: DestinationSubmission) => void;
  onSubmitPhotoContribution?: (params: {
    destinationId: string;
    destinationName: string;
    state: string;
    photoLabel: string;
    photoCount: number;
  }) => void;
  onUpdateSubmission: (submission: DestinationSubmission) => void;
}

const REGIONS: Region[] = ['South', 'North', 'West', 'Northeast', 'East'];
const CATEGORIES: Category[] = [
  'Stepwells & Architecture',
  'Natural Wonders',
  'Living Heritage',
  'Sacred & Coastal',
];

export function ContributorDashboard({
  user,
  destinations,
  submissions,
  creditsState,
  creditsLoading = false,
  onStartVerification,
  onSubmitDestination,
  onSubmitPhotoContribution,
  onUpdateSubmission,
}: ContributorDashboardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [photoDestId, setPhotoDestId] = useState(destinations[0]?.id ?? '');
  const [quickPhotoLabel, setQuickPhotoLabel] = useState('');
  const [quickPhotoError, setQuickPhotoError] = useState('');
  const [quickPhotoSuccess, setQuickPhotoSuccess] = useState('');

  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [region, setRegion] = useState<Region>('South');
  const [category, setCategory] = useState<Category>('Living Heritage');
  const [era, setEra] = useState('');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [bestSeason, setBestSeason] = useState('October – March');
  const [nearestTransit, setNearestTransit] = useState('');
  const [description, setDescription] = useState('');
  const [historicalContext, setHistoricalContext] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [photoCount, setPhotoCount] = useState('1');
  const [localPhotos, setLocalPhotos] = useState<
    Array<{ id: string; name: string; sizeBytes: number; previewUrl: string }>
  >([]);
  const [photoError, setPhotoError] = useState('');
  const [references, setReferences] = useState('');
  const [safetyNotes, setSafetyNotes] = useState('');
  const [error, setError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState('');

  // Revoke temporary object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      localPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [localPhotos]);

  const handleSelectPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError('');
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added: Array<{ id: string; name: string; sizeBytes: number; previewUrl: string }> = [];
    const errors: string[] = [];
    for (const file of files) {
      const check = validatePhotoFile(file);
      if (!check.valid) {
        errors.push(check.error ?? `Invalid file: ${file.name}`);
        continue;
      }
      if (localPhotos.length + added.length >= 6) {
        errors.push('Maximum of 6 local demo photo previews per submission.');
        break;
      }
      added.push({
        id: createEntityId('img'),
        name: file.name,
        sizeBytes: file.size,
        previewUrl: URL.createObjectURL(file),
      });
    }
    if (errors.length > 0) setPhotoError(errors.join(' '));
    if (added.length > 0) {
      setLocalPhotos((prev) => {
        const next = [...prev, ...added];
        setPhotoCount(String(next.length));
        return next;
      });
    }
    e.target.value = '';
  };

  const handleRemovePhoto = (id: string) => {
    setLocalPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((p) => p.id !== id);
      setPhotoCount(String(Math.max(1, next.length)));
      return next;
    });
  };

  const isRegisteredContributor = canSubmitDestination(user);
  const isKycVerified = isKycVerifiedContributor(user, creditsState?.kycStatus);
  const isDemoAccount = isSimulatedDemoAccount(user);
  const mySubmissions = submissions.filter((s) => s.submittedById === user.id);

  const resetForm = () => {
    localPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setLocalPhotos([]);
    setPhotoError('');
    setEditingId(null);
    setPreviewMode(false);
    setName('');
    setState('');
    setDistrict('');
    setEra('');
    setLat('');
    setLon('');
    setNearestTransit('');
    setDescription('');
    setHistoricalContext('');
    setPhotoLabel('');
    setPhotoCount('1');
    setReferences('');
    setSafetyNotes('');
    setError('');
  };

  const loadForEdit = (sub: DestinationSubmission) => {
    if (!canEditSubmission(user, sub)) {
      setError(
        sub.submittedById !== user.id
          ? 'You can only edit your own submissions.'
          : 'Only submissions marked "Changes Requested" can be edited and resubmitted.',
      );
      return;
    }
    setEditingId(sub.id);
    setPreviewMode(false);
    setName(sub.name);
    setState(sub.state);
    setDistrict(sub.district);
    setRegion(sub.region);
    setCategory(sub.category);
    setEra(sub.era);
    setLat(String(sub.lat));
    setLon(String(sub.lon));
    setBestSeason(sub.bestSeason);
    setNearestTransit(sub.nearestTransit);
    setDescription(sub.description);
    setHistoricalContext(sub.historicalContext);
    setPhotoLabel(sub.photoLabel);
    setPhotoCount(String(sub.photoCount));
    setReferences(sub.references);
    setSafetyNotes(sub.safetyNotes);
    setError('');
    setSubmittedSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const validateForm = (): { ok: boolean; parsedLat?: number; parsedLon?: number } => {
    if (!isRegisteredContributor) {
      setError('Email verification is required to submit destinations as a Tier-1 Registered Contributor.');
      return { ok: false };
    }
    if (name.trim().length < 3) {
      setError('Enter a valid destination name (at least 3 characters).');
      return { ok: false };
    }
    const canonicalState = normalizeIndianState(state);
    if (!canonicalState) {
      setError('Select a valid Indian State or Union Territory.');
      return { ok: false };
    }
    if (district.trim().length < 2) {
      setError('District is required.');
      return { ok: false };
    }
    const coordCheck = validateIndianCoordinates(lat, lon);
    if (!coordCheck.valid || coordCheck.lat === undefined || coordCheck.lon === undefined) {
      setError(coordCheck.error ?? 'Enter valid GPS coordinates within India.');
      return { ok: false };
    }
    const descCheck = isMeaningfulText(description, 30, 'Description');
    if (!descCheck.valid) {
      setError(descCheck.error ?? 'Provide a meaningful description (at least 30 characters).');
      return { ok: false };
    }
    if (photoLabel.trim().length < 5) {
      setError('Describe the original photograph metadata you are submitting.');
      return { ok: false };
    }
    if (references.trim().length < 6) {
      setError('Include at least one supporting reference or source.');
      return { ok: false };
    }
    if (
      hasDuplicateDestination(
        name,
        canonicalState,
        destinations,
        submissions,
        editingId ?? undefined,
      )
    ) {
      setError('A destination with this name and state already exists in the catalog or active queue.');
      return { ok: false };
    }
    setError('');
    return { ok: true, parsedLat: coordCheck.lat, parsedLon: coordCheck.lon };
  };

  const handlePreviewClick = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateForm();
    if (!check.ok) return;
    setPreviewMode(true);
  };

  const handleConfirmSubmit = () => {
    const check = validateForm();
    if (!check.ok || check.parsedLat === undefined || check.parsedLon === undefined) return;
    const timestampIso = nowIso();

    if (editingId) {
      const existing = mySubmissions.find((s) => s.id === editingId);
      if (!existing || !canEditSubmission(user, existing)) {
        setError(
          !existing || existing.submittedById !== user.id
            ? 'You can only edit and resubmit your own submissions.'
            : 'Only submissions marked "Changes Requested" can be edited and resubmitted.',
        );
        return;
      }
      onUpdateSubmission({
        ...existing,
        name: name.trim(),
        state: normalizeIndianState(state) ?? state.trim(),
        district: district.trim(),
        region,
        category,
        era: era.trim() || 'Not specified',
        description: description.trim(),
        historicalContext: historicalContext.trim() || 'Not provided',
        lat: check.parsedLat,
        lon: check.parsedLon,
        bestSeason: bestSeason.trim() || 'Not verified',
        nearestTransit: nearestTransit.trim() || 'Information unavailable',
        photoLabel: photoLabel.trim(),
        photoCount: Math.max(1, Number.parseInt(photoCount, 10) || 1),
        references: references.trim(),
        safetyNotes: safetyNotes.trim() || 'Safety not yet verified locally.',
        status: 'Pending Review',
        submittedAt: timestampIso,
        mediaAuthenticated: false,
        history: [
          ...existing.history,
          {
            id: createEntityId('hist'),
            status: 'Pending Review',
            note: 'Edited and resubmitted by contributor after moderator feedback.',
            actor: user.name,
            timestamp: timestampIso,
          },
        ],
      });
      resetForm();
      setSubmittedSuccess('Submission updated and returned to Pending Review.');
      return;
    }

    const newSub: DestinationSubmission = {
      id: createEntityId('sub'),
      name: name.trim(),
      state: normalizeIndianState(state) ?? state.trim(),
      district: district.trim(),
      region,
      category,
      era: era.trim() || 'Not specified',
      description: description.trim(),
      historicalContext: historicalContext.trim() || 'Not provided',
      lat: check.parsedLat,
      lon: check.parsedLon,
      bestSeason: bestSeason.trim() || 'Not verified',
      nearestTransit: nearestTransit.trim() || 'Information unavailable',
      photoLabel: photoLabel.trim(),
      photoCount: Math.max(1, Number.parseInt(photoCount, 10) || 1),
      references: references.trim(),
      safetyNotes: safetyNotes.trim() || 'Safety not yet verified locally.',
      submittedById: user.id,
      submittedByName: user.name,
      submittedAt: timestampIso,
      status: 'Pending Review',
      mediaAuthenticated: false,
      history: [
        {
          id: createEntityId('hist'),
          status: 'Pending Review',
          note: 'New destination submitted for admin moderation.',
          actor: user.name,
          timestamp: timestampIso,
        },
      ],
    };

    onSubmitDestination(newSub);
    resetForm();
    setSubmittedSuccess('Submitted with status “Pending Review”. Content approval is separate from safety verification.');
  };

  if (!isRegisteredContributor) {
    return (
      <section className="mx-auto max-w-4xl px-6 py-12 sm:px-8">
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-8">
          <p className="text-xs uppercase tracking-[0.14em] text-[#8A5A18]">
            {isDemoAccount ? 'Simulated Demo Account' : 'Email Verification Required'}
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
            Registered Contributor Access
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            {isDemoAccount
              ? 'Simulated Demo OTP accounts are local prototype sessions and cannot submit destinations. Sign in with a real email-verified account to become a Tier-1 Registered Contributor.'
              : 'Verify your email address via real Supabase authentication to submit destination entries as a Tier-1 Registered Contributor. Identity KYC is optional and never required for Tier-1 submissions.'}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="border-b border-[#E6E0D5] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#1B4D3E]">
          <CheckCircle2 className="h-4 w-4" />
          {isKycVerified ? (
            <>
              <span className="font-medium">Tier 2 · Verified Contributor (KYC Confirmed)</span>
              <span aria-hidden="true" className="text-[#A8A29E]">·</span>
              <span className="font-mono text-[#57534E]">
                Ref: {creditsState?.kycStatus.providerReferenceId ?? 'Recorded'}
              </span>
            </>
          ) : (
            <>
              <span className="font-medium">Tier 1 · Registered Contributor (Email Verified)</span>
              <span aria-hidden="true" className="text-[#A8A29E]">·</span>
              <span className="text-[#57534E]">
                Optional KYC not required for submitting destinations
              </span>
            </>
          )}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
          Contributor Dashboard
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Submit destinations with state, district, validated India GPS coordinates, photograph
          metadata, historical notes, and supporting references.
        </p>
      </div>

      <div className="mt-6 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3.5 text-xs text-[#57534E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
        <p>
          <strong>Content approval ≠ safety verification:</strong> Submitted photos are not
          automatically authenticated, and approved entries publish with safety status marked{' '}
          <strong>Not yet verified</strong> until backed by verified field/official data.
        </p>
      </div>

      {creditsState && (
        <div className="mt-6 space-y-6">
          <YathraCreditsWallet
            creditsState={creditsState}
            loading={creditsLoading}
            title="Contributor Yathra Credits Wallet"
          />
          <ContributorKycCard
            kycStatus={creditsState.kycStatus}
            bonusCredits={creditsState.rewardConfigs.contributor_kyc_bonus.credits}
            isSupabaseSession={user.authProvider === 'supabase'}
          />
          {onSubmitPhotoContribution && (
            <div className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#1C1917]">
                    Submit Destination Photo (+{creditsState.rewardConfigs.destination_photo.credits} Credits on Approval)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Submit original heritage photo metadata for an existing destination. Credits are
                    awarded only after admin/moderator approval.
                  </p>
                </div>
              </div>
              {quickPhotoError && (
                <p role="alert" className="mt-3 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
                  {quickPhotoError}
                </p>
              )}
              {quickPhotoSuccess && (
                <p role="status" className="mt-3 rounded-md bg-[#1B4D3E]/10 px-3 py-2 text-xs text-[#1B4D3E]">
                  {quickPhotoSuccess}
                </p>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setQuickPhotoError('');
                  setQuickPhotoSuccess('');
                  const target = destinations.find((d) => d.id === photoDestId);
                  if (!target) {
                    setQuickPhotoError('Select a destination for your photo submission.');
                    return;
                  }
                  if (quickPhotoLabel.trim().length < 5) {
                    setQuickPhotoError('Provide a clear photo description (at least 5 characters).');
                    return;
                  }
                  onSubmitPhotoContribution({
                    destinationId: target.id,
                    destinationName: target.name,
                    state: target.state,
                    photoLabel: quickPhotoLabel.trim(),
                    photoCount: Math.max(1, localPhotos.length || 1),
                  });
                  setQuickPhotoLabel('');
                  setQuickPhotoSuccess(
                    `Photo submission for "${target.name}" queued for moderation review (+${creditsState.rewardConfigs.destination_photo.credits} credits upon approval).`,
                  );
                }}
                className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12"
              >
                <select
                  value={photoDestId}
                  onChange={(e) => setPhotoDestId(e.target.value)}
                  aria-label="Destination for photo submission"
                  className="rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs sm:col-span-4"
                >
                  {destinations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.state})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={quickPhotoLabel}
                  onChange={(e) => setQuickPhotoLabel(e.target.value)}
                  placeholder="Describe the original heritage photograph (min 5 chars)"
                  aria-label="Original heritage photograph description"
                  className="rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs sm:col-span-5"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-medium text-[#FAF8F4] hover:bg-[#152B47] sm:col-span-3"
                >
                  Submit Photo for Review
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Submission Form / Preview */}
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinPlus className="h-5 w-5 text-[#1E3A5F]" />
              <h2 className="font-serif text-xl font-medium text-[#1C1917]">
                {editingId
                  ? 'Edit & Resubmit Destination'
                  : previewMode
                    ? 'Preview Submission'
                    : 'Submit a New Destination'}
              </h2>
            </div>
            {(editingId || previewMode) && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                Cancel edit
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
              {error}
            </p>
          )}
          {submittedSuccess && (
            <p className="mt-4 rounded-md bg-[#1B4D3E]/10 px-3 py-2 text-xs font-medium text-[#1B4D3E]">
              {submittedSuccess}
            </p>
          )}

          {previewMode ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-md bg-[#FAF8F4] p-5 border border-[#E6E0D5]">
                <p className="text-xs text-[#57534E]">
                  {region} India · {state}, {district} · {category}
                </p>
                <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">{name}</h3>
                <p className="mt-2 font-mono text-xs text-[#57534E] tabular-nums">
                  GPS: {Number.parseFloat(lat).toFixed(4)}° N, {Number.parseFloat(lon).toFixed(4)}° E
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#292524]">{description}</p>
                {historicalContext && (
                  <p className="mt-2 text-xs text-[#57534E]">
                    <strong>Historical / Cultural:</strong> {historicalContext}
                  </p>
                )}
                <p className="mt-3 text-xs text-[#57534E]">
                  <strong>Photos ({photoCount}):</strong> {photoLabel} —{' '}
                  <span className="text-[#8A5A18]">pending authenticity review</span>
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  <strong>Sources:</strong> {references}
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  <strong>Safety status upon approval:</strong> Not yet verified (no score invented)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  className="rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                >
                  {editingId ? 'Confirm & Resubmit' : 'Confirm & Send to Moderation'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode(false)}
                  className="rounded-md border border-[#D6CEBE] px-4 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
                >
                  Back to edit
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePreviewClick} className="mt-5 space-y-4">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Destination Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Belum Karst Caves"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">State / UT *</span>
                  <select
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  >
                    <option value="">Select State / UT...</option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">District *</span>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g., Nandyal"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Region</span>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value as Region)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>{r} India</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Latitude (6.5–37.6) *</span>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="15.1024"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Longitude (68–97.5) *</span>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    placeholder="78.1112"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Era / Period</span>
                  <input
                    type="text"
                    value={era}
                    onChange={(e) => setEra(e.target.value)}
                    placeholder="e.g., 12th Century"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Description (30+ chars) *</span>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what makes this destination historically, culturally, or ecologically significant..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">
                  Historical, Cultural or Geographical Context
                </span>
                <textarea
                  rows={2}
                  value={historicalContext}
                  onChange={(e) => setHistoricalContext(e.target.value)}
                  placeholder="Dynasty, geology, indigenous traditions, or conservation notes..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block text-sm sm:col-span-2">
                  <span className="font-medium text-[#1C1917]">Original Photo Description *</span>
                  <input
                    type="text"
                    required
                    value={photoLabel}
                    onChange={(e) => setPhotoLabel(e.target.value)}
                    placeholder="e.g., West entrance & inner stone hall"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Photo Count</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={photoCount}
                    onChange={(e) => setPhotoCount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm"
                  />
                </label>
              </div>

              <div className="rounded-md border border-dashed border-[#D6CEBE] bg-[#FAF8F4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-[#1C1917]">
                      Local Photo Previews (JPG, JPEG, PNG, WebP · max 5 MB)
                    </p>
                    <p className="text-xs text-[#78716C]">
                      Local demo previews only — files are not permanently uploaded, publicly stored,
                      or written to localStorage.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-white px-3 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#1E3A5F]/5">
                    <Upload className="h-3.5 w-3.5" />
                    Choose images
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handleSelectPhotos}
                      className="sr-only"
                    />
                  </label>
                </div>

                {photoError && (
                  <p role="alert" className="mt-2 text-xs text-[#8C2D2D]">
                    {photoError}
                  </p>
                )}

                {localPhotos.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {localPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="overflow-hidden rounded-md border border-[#E6E0D5] bg-white"
                      >
                        <img
                          src={photo.previewUrl}
                          alt={`Local demo preview of ${photo.name}`}
                          className="h-24 w-full object-cover"
                        />
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px] text-[#57534E]">
                          <span className="truncate" title={photo.name}>
                            {photo.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(photo.id)}
                            aria-label={`Remove ${photo.name}`}
                            className="shrink-0 text-[#8C2D2D] hover:opacity-80"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Supporting References / Sources *</span>
                <input
                  type="text"
                  required
                  value={references}
                  onChange={(e) => setReferences(e.target.value)}
                  placeholder="e.g., District gazetteer, ASI record, published survey"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Best Season</span>
                  <input
                    type="text"
                    value={bestSeason}
                    onChange={(e) => setBestSeason(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Nearest Transit</span>
                  <input
                    type="text"
                    value={nearestTransit}
                    onChange={(e) => setNearestTransit(e.target.value)}
                    placeholder="Railway station or bus hub"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Field Safety Notes (Unverified)</span>
                <input
                  type="text"
                  value={safetyNotes}
                  onChange={(e) => setSafetyNotes(e.target.value)}
                  placeholder="Observed trail footing, lighting, or access advisories..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
                />
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
              >
                <Eye className="h-4 w-4" />
                Preview Before Submitting
              </button>
            </form>
          )}
        </div>

        {/* Submission Pipeline & History (OWN submissions only) */}
        <div className="lg:col-span-5">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            My Submissions ({mySubmissions.length})
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Private to your account ({user.name}). Entries requesting changes can be edited and resubmitted.
          </p>

          <div className="mt-4 divide-y divide-[#E6E0D5] border-y border-[#E6E0D5]">
            {mySubmissions.length === 0 && (
              <p className="py-6 text-xs text-[#57534E]">
                You have not submitted any destinations yet. Your own submissions will appear here
                separately from other contributors.
              </p>
            )}
            {mySubmissions.map((sub) => {
              const statusColor =
                sub.status === 'Approved'
                  ? 'text-[#1B4D3E]'
                  : sub.status === 'Rejected'
                    ? 'text-[#8C2D2D]'
                    : 'text-[#8A5A18]';
              return (
                <article key={sub.id} className="py-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`inline-flex items-center gap-1 font-medium ${statusColor}`}>
                      {sub.status === 'Approved' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : sub.status === 'Pending Review' ? (
                        <Clock className="h-3.5 w-3.5" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" />
                      )}
                      {sub.status}
                    </span>
                    <span className="font-mono text-[#78716C] tabular-nums">
                      {formatDisplayTimestamp(sub.submittedAt)}
                    </span>
                  </div>
                  <h3 className="mt-1 font-serif text-lg font-medium text-[#1C1917]">{sub.name}</h3>
                  <p className="text-xs text-[#57534E]">
                    {sub.district}, {sub.state} · {sub.lat.toFixed(2)}°N, {sub.lon.toFixed(2)}°E
                  </p>
                  <p className="mt-1 text-xs text-[#78716C]">
                    Photos: {sub.photoCount} (not auto-authenticated) · Source: {sub.references}
                  </p>
                  {sub.moderatorNote && (
                    <p className="mt-2 rounded bg-[#F2EFE9] p-2.5 text-xs text-[#292524]">
                      <strong>Moderator note:</strong> {sub.moderatorNote}
                    </p>
                  )}

                  {sub.status === 'Changes Requested' && (
                    <button
                      type="button"
                      onClick={() => loadForEdit(sub)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-[#1E3A5F] hover:bg-[#1E3A5F]/5"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit & Resubmit
                    </button>
                  )}

                  {sub.history.length > 0 && (
                    <details className="mt-2.5 text-xs text-[#57534E]">
                      <summary className="cursor-pointer font-medium hover:text-[#1C1917]">
                        History ({sub.history.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1 pl-3 border-l border-[#DED8CC]">
                        {sub.history.map((h) => (
                          <li key={h.id}>
                            <span className="font-medium text-[#1C1917]">{h.status}</span> — {h.note}{' '}
                            <span className="text-[#78716C]">
                              ({h.actor}, {formatDisplayTimestamp(h.timestamp)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
