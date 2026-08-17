/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_TELEGRAM_BOT_USERNAME?: string;
  readonly VITE_AUTH_LAB_CONFIRM?: string;
  readonly VITE_PROXY_TARGET?: string;
  readonly VITE_PROXY_STRIP_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
