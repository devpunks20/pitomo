/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_TELEGRAM_BOT_USERNAME: string;
  readonly VITE_AUTH_LAB_CONFIRM: string;
  readonly VITE_DEFAULT_LOCALE: string;
  readonly VITE_PUBLIC_HOST: string;
  readonly VITE_USE_MOCKS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
