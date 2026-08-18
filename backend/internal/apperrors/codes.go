// Package apperrors defines machine-readable API error codes and JSON error responses.
//
// Error response shape:
//
//	{"code": "PET_NOT_FOUND"}
//
// Internal errors never expose technical details in the response body.
// The optional "error" field is reserved for non-sensitive diagnostic hints only.
//
// Error codes reference:
//
// General
//   - INTERNAL_ERROR              — unexpected server failure (HTTP 500)
//   - INVALID_BODY                — request body is missing or malformed JSON (HTTP 400)
//   - INVALID_ID                  — path or query id is invalid (HTTP 400)
//   - UNAUTHORIZED                — missing or invalid credentials (HTTP 401)
//   - ENDPOINT_NOT_FOUND          — endpoint is disabled or unavailable (HTTP 404)
//
// Authentication
//   - TOKEN_REQUIRED              — login status token query param is required (HTTP 400)
//   - REFRESH_TOKEN_REQUIRED      — refresh_token field is required (HTTP 400)
//   - INVALID_REFRESH_TOKEN       — refresh token is invalid or expired (HTTP 401)
//   - INVALID_WEBHOOK_SECRET      — Telegram webhook secret is invalid (HTTP 401)
//   - INVALID_PAYLOAD             — Telegram webhook payload is invalid (HTTP 400)
//   - USER_NOT_FOUND              — authenticated user record not found (HTTP 404)
//   - INVALID_BIRTH_DATE          — birth_date must be YYYY-MM-DD (HTTP 400)
//   - INVALID_LOCALE              — locale must be one of ru, en, kk, zh (HTTP 400)
//
// Pets
//   - PET_NOT_FOUND               — pet does not exist or is not owned by the user (HTTP 404)
//   - PHOTO_NOT_FOUND             — pet photo does not exist (HTTP 404)
//   - NAME_REQUIRED               — pet name is required (HTTP 400)
//   - INVALID_VACCINATION_DATE    — vaccination date field is invalid (HTTP 400)
//   - INVALID_TREATMENT_DATE      — treatment date field is invalid (HTTP 400)
//   - INVALID_OPERATION_DATE      — operation date field is invalid (HTTP 400)
//   - PHOTO_FIELD_REQUIRED        — multipart photo field is required (HTTP 400)
//   - UNSUPPORTED_IMAGE_TYPE      — uploaded image type is not allowed (HTTP 400)
//   - OWNER_NOT_FOUND             — pet owner record is missing (HTTP 500)
//
// Uploads
//   - FILE_TOO_LARGE              — uploaded file exceeds size limit or multipart is invalid (HTTP 400)
//   - PASSPORT_FIELD_REQUIRED     — multipart passport field is required (HTTP 400)
//   - UNSUPPORTED_FILE_TYPE       — uploaded passport scan type is not allowed (HTTP 400)
//   - FILE_PATH_REQUIRED          — file_path is required for internal scan stub (HTTP 400)
//
// Passport scans
//   - SCAN_NOT_FOUND              — passport scan does not exist or is not accessible (HTTP 404)
//
// Reminders
//   - REMINDER_NOT_FOUND          — reminder does not exist or is not owned by the user (HTTP 404)
//   - INVALID_REMINDER            — reminder payload is invalid (HTTP 400)
//   - INVALID_REMINDER_TIME       — remind_at / date+time is missing or invalid (HTTP 400)
//   - INVALID_REMINDER_INTERVAL   — recurring interval is missing or invalid (HTTP 400)
//   - INVALID_REMINDER_PET        — pet_id / all_pets combination is invalid or pet is not owned (HTTP 400)
//   - REMINDER_NOTIFICATION_NOT_FOUND — due notification does not exist or is not owned (HTTP 404)
package apperrors

const (
	CodeInternalError                = "INTERNAL_ERROR"
	CodeInvalidBody                  = "INVALID_BODY"
	CodeInvalidID                    = "INVALID_ID"
	CodeUnauthorized                 = "UNAUTHORIZED"
	CodeEndpointNotFound             = "ENDPOINT_NOT_FOUND"
	CodeTokenRequired                = "TOKEN_REQUIRED"
	CodeRefreshTokenRequired         = "REFRESH_TOKEN_REQUIRED"
	CodeInvalidRefreshToken          = "INVALID_REFRESH_TOKEN"
	CodeInvalidWebhookSecret         = "INVALID_WEBHOOK_SECRET"
	CodeInvalidPayload               = "INVALID_PAYLOAD"
	CodeUserNotFound                 = "USER_NOT_FOUND"
	CodeInvalidBirthDate             = "INVALID_BIRTH_DATE"
	CodeInvalidLocale                = "INVALID_LOCALE"
	CodePetNotFound                  = "PET_NOT_FOUND"
	CodePhotoNotFound                = "PHOTO_NOT_FOUND"
	CodeNameRequired                 = "NAME_REQUIRED"
	CodeInvalidVaccinationDate       = "INVALID_VACCINATION_DATE"
	CodeInvalidTreatmentDate         = "INVALID_TREATMENT_DATE"
	CodeInvalidOperationDate         = "INVALID_OPERATION_DATE"
	CodePhotoFieldRequired           = "PHOTO_FIELD_REQUIRED"
	CodeUnsupportedImageType         = "UNSUPPORTED_IMAGE_TYPE"
	CodeOwnerNotFound                = "OWNER_NOT_FOUND"
	CodeFileTooLarge                 = "FILE_TOO_LARGE"
	CodePassportFieldRequired        = "PASSPORT_FIELD_REQUIRED"
	CodeUnsupportedFileType          = "UNSUPPORTED_FILE_TYPE"
	CodeFilePathRequired             = "FILE_PATH_REQUIRED"
	CodeScanNotFound                 = "SCAN_NOT_FOUND"
	CodeReminderNotFound             = "REMINDER_NOT_FOUND"
	CodeInvalidReminder              = "INVALID_REMINDER"
	CodeInvalidReminderTime          = "INVALID_REMINDER_TIME"
	CodeInvalidReminderInterval      = "INVALID_REMINDER_INTERVAL"
	CodeInvalidReminderPet           = "INVALID_REMINDER_PET"
	CodeReminderNotificationNotFound = "REMINDER_NOTIFICATION_NOT_FOUND"
)
