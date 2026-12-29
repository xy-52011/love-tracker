/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_ENABLE_PWA: string
  readonly VITE_GIFT_ADMIN_CODE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
