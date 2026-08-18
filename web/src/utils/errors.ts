import type { TranslationKey } from "../i18n/translations";

/** Known API error codes (backend + frontend-only). Unknown codes fall back to error_UNKNOWN. */
export const ERROR_CODES = [
  "INTERNAL_ERROR",
  "INVALID_BODY",
  "INVALID_ID",
  "UNAUTHORIZED",
  "ENDPOINT_NOT_FOUND",
  "TOKEN_REQUIRED",
  "REFRESH_TOKEN_REQUIRED",
  "INVALID_REFRESH_TOKEN",
  "INVALID_WEBHOOK_SECRET",
  "INVALID_PAYLOAD",
  "USER_NOT_FOUND",
  "INVALID_BIRTH_DATE",
  "INVALID_LOCALE",
  "PET_NOT_FOUND",
  "PHOTO_NOT_FOUND",
  "NAME_REQUIRED",
  "INVALID_VACCINATION_DATE",
  "INVALID_TREATMENT_DATE",
  "INVALID_OPERATION_DATE",
  "PHOTO_FIELD_REQUIRED",
  "UNSUPPORTED_IMAGE_TYPE",
  "OWNER_NOT_FOUND",
  "FILE_TOO_LARGE",
  "PASSPORT_FIELD_REQUIRED",
  "UNSUPPORTED_FILE_TYPE",
  "FILE_PATH_REQUIRED",
  "SCAN_NOT_FOUND",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "SCAN_FAILED",
  "SCAN_TIMEOUT",
  "NETWORK_ERROR",
  "UNKNOWN",
  "INVALID_REMINDER",
  "INVALID_REMINDER_TIME",
  "INVALID_REMINDER_INTERVAL",
  "INVALID_REMINDER_PET",
  "REMINDER_NOTIFICATION_NOT_FOUND",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const ERROR_CODE_SET = new Set<string>(ERROR_CODES);

export function isErrorCode(value: string): value is ErrorCode {
  return ERROR_CODE_SET.has(value);
}

export function normalizeErrorCode(raw: string): ErrorCode {
  const code = raw.toUpperCase().replace(/-/g, "_");
  return isErrorCode(code) ? code : "UNKNOWN";
}

export function errorCodeToTranslationKey(code: string): TranslationKey {
  const normalized = normalizeErrorCode(code);
  return `error_${normalized}` as TranslationKey;
}

export function inferErrorCodeFromResponse(status: number, _errorMsg?: string): ErrorCode {
  if (status === 401 || status === 403) return "UNAUTHORIZED";
  if (status === 404) return "NOT_FOUND";
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 408 || status === 504) return "SCAN_TIMEOUT";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN";
}

export function resolveErrorCode(error: unknown): ErrorCode {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string") return normalizeErrorCode(code);
  }
  if (error instanceof TypeError) return "NETWORK_ERROR";
  if (error instanceof Error) {
    if (error.message === "scan_timeout") return "SCAN_TIMEOUT";
    if (error.message === "Failed to fetch" || error.message === "NetworkError when attempting to fetch resource") {
      return "NETWORK_ERROR";
    }
  }
  return "UNKNOWN";
}
