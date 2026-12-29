import { afterEach, describe, expect, it, vi } from 'vitest';

describe('Supabase client setup (src/lib/supabase.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('returns null and reports unconfigured without crashing when env vars are missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const { supabase, isSupabaseConfigured, getSupabaseClient } = await import('../lib/supabase');

    expect(isSupabaseConfigured()).toBe(false);
    expect(supabase).toBeNull();
    expect(() => getSupabaseClient()).toThrow(/Supabase is not configured/i);
  });

  it('initializes a reusable Supabase client when valid env vars are provided', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example-project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'example-anon-key-placeholder');
    vi.resetModules();

    const { supabase, isSupabaseConfigured, getSupabaseClient } = await import('../lib/supabase');

    expect(isSupabaseConfigured()).toBe(true);
    expect(supabase).not.toBeNull();
    expect(getSupabaseClient()).toBe(supabase);
    expect(typeof supabase?.auth.getSession).toBe('function');
  });
});
