/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_ENABLE_DEMO_OTP?: string;
  readonly VITE_APP_ENV?: string;
  readonly VITE_VERCEL_ENV?: string;
  readonly VITE_MAP_STYLE_URL?: string;
  readonly VITE_MAPTILER_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
