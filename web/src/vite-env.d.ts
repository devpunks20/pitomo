/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_TELEGRAM_BOT_USERNAME: string;
  readonly VITE_AUTH_LAB_CONFIRM: string;
  readonly VITE_DEFAULT_LOCALE: string;
  readonly VITE_PUBLIC_HOST: string;
  readonly VITE_USE_MOCKS: string;
  /** GA4 Measurement ID (`G-…`). Empty = analytics disabled. */
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** Yandex Metrika counter number. Empty = analytics disabled. */
  readonly VITE_YANDEX_METRIKA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
