package handlers

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/reminders"
	"github.com/go-rshok/pitomo/backend/internal/telegram"
)

type telegramBot interface {
	SendMessage(ctx context.Context, chatID int64, text, parseMode string, replyMarkup any) (int64, error)
	AnswerCallbackQuery(ctx context.Context, callbackQueryID, text string) error
	EditMessageReplyMarkup(ctx context.Context, chatID, messageID int64, replyMarkup any) error
}

type AuthHandler struct {
	auth *auth.Service
	cfg  *config.Config
	tg   telegramBot
	pool *pgxpool.Pool
}

func NewAuthHandler(authSvc *auth.Service, cfg *config.Config, pool *pgxpool.Pool) *AuthHandler {
	var tg telegramBot
	if cfg != nil && cfg.TelegramBotToken != "" {
		tg = telegram.NewClient(cfg.TelegramBotToken)
	}
	return &AuthHandler{auth: authSvc, cfg: cfg, tg: tg, pool: pool}
}

func (h *AuthHandler) Start(w http.ResponseWriter, r *http.Request) {
	resp, err := h.auth.StartLogin(r.Context())
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *AuthHandler) Status(w http.ResponseWriter, r *http.Request) {
	token := r.URL.Query().Get("token")
	if token == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeTokenRequired)
		return
	}
	resp, err := h.auth.PollLogin(r.Context(), token)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

type labConfirmRequest struct {
	Token     string `json:"token"`
	TgID      int64  `json:"tg_id"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Username  string `json:"username"`
}

func (h *AuthHandler) LabConfirm(w http.ResponseWriter, r *http.Request) {
	if !h.cfg.AuthLabConfirm {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeEndpointNotFound)
		return
	}
	var body labConfirmRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Token == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}
	if body.FirstName == "" {
		body.FirstName = "Lab"
	}
	if body.TgID == 0 {
		body.TgID = 9000001
	}
	if err := h.auth.LabConfirm(r.Context(), body.Token, body.TgID, body.FirstName, body.LastName, body.Username); err != nil {
		writeInternalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type refreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

func (h *AuthHandler) Refresh(w http.ResponseWriter, r *http.Request) {
	var body refreshRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.RefreshToken == "" {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeRefreshTokenRequired)
		return
	}
	pair, err := h.auth.Refresh(r.Context(), body.RefreshToken)
	if err != nil {
		writeErrorCode(w, http.StatusUnauthorized, apperrors.CodeInvalidRefreshToken)
		return
	}
	writeJSON(w, http.StatusOK, pair)
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	user, err := h.auth.GetUserByID(r.Context(), userID)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeUserNotFound)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

type updateMeRequest struct {
	FirstName *string `json:"first_name"`
	LastName  *string `json:"last_name"`
	Email     *string `json:"email"`
	BirthDate *string `json:"birth_date"`
	Locale    *string `json:"locale"`
}

func (h *AuthHandler) UpdateMe(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	var body updateMeRequest
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBody)
		return
	}

	in := auth.UpdateProfileInput{
		FirstName: body.FirstName,
		LastName:  body.LastName,
		Email:     body.Email,
		Locale:    body.Locale,
	}
	if body.BirthDate != nil {
		if strings.TrimSpace(*body.BirthDate) == "" {
			in.ClearBirth = true
		} else {
			t, err := time.Parse("2006-01-02", *body.BirthDate)
			if err != nil {
				writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidBirthDate)
				return
			}
			in.BirthDate = &t
		}
	}

	user, err := h.auth.UpdateProfile(r.Context(), userID, in)
	if err != nil {
		if err.Error() == "invalid locale" {
			writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidLocale)
			return
		}
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, user)
}

type telegramUser struct {
	ID        int64  `json:"id"`
	Username  string `json:"username"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
}

type telegramChat struct {
	ID int64 `json:"id"`
}

type telegramMessage struct {
	MessageID int64         `json:"message_id"`
	Text      string        `json:"text"`
	Chat      *telegramChat `json:"chat"`
	From      *telegramUser `json:"from"`
}

type telegramCallbackQuery struct {
	ID      string           `json:"id"`
	From    *telegramUser    `json:"from"`
	Data    string           `json:"data"`
	Message *telegramMessage `json:"message"`
}

type telegramUpdate struct {
	Message       *telegramMessage       `json:"message"`
	CallbackQuery *telegramCallbackQuery `json:"callback_query"`
}

func (h *AuthHandler) Webhook(w http.ResponseWriter, r *http.Request) {
	secret := r.Header.Get("X-Telegram-Bot-Api-Secret-Token")
	if h.cfg.TelegramWebhookSecret != "" && secret != h.cfg.TelegramWebhookSecret {
		writeErrorCode(w, http.StatusUnauthorized, apperrors.CodeInvalidWebhookSecret)
		return
	}
	var update telegramUpdate
	if err := json.NewDecoder(r.Body).Decode(&update); err != nil {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidPayload)
		return
	}
	if update.CallbackQuery != nil {
		h.handleReminderReadCallback(r.Context(), update.CallbackQuery)
		w.WriteHeader(http.StatusOK)
		return
	}
	if update.Message == nil || update.Message.From == nil {
		w.WriteHeader(http.StatusOK)
		return
	}
	text := update.Message.Text
	if len(text) < 7 || text[:6] != "/start" {
		w.WriteHeader(http.StatusOK)
		return
	}
	token := text[7:]
	if token == "" {
		w.WriteHeader(http.StatusOK)
		return
	}
	from := update.Message.From
	chatID := from.ID
	if update.Message.Chat != nil {
		chatID = update.Message.Chat.ID
	}

	err := h.auth.ConfirmFromTelegram(
		r.Context(),
		token,
		strconv.FormatInt(from.ID, 10),
		from.FirstName,
		from.LastName,
		from.Username,
		"",
	)
	if err != nil {
		log.Printf("telegram login confirm failed: %v", err)
		h.sendTelegramReply(r, chatID, telegram.LoginFailedMessage(h.cfg.PublicBaseURL))
		w.WriteHeader(http.StatusOK)
		return
	}

	h.sendTelegramReply(r, chatID, telegram.LoginSuccessMessage(h.cfg.PublicBaseURL))
	w.WriteHeader(http.StatusOK)
}

func (h *AuthHandler) handleReminderReadCallback(ctx context.Context, cb *telegramCallbackQuery) {
	if cb == nil || cb.From == nil {
		return
	}
	id, ok := reminders.ParseReadCallback(cb.Data)
	locale := "ru"
	if !ok {
		h.answerCallback(ctx, cb, reminders.CallbackReadErrorText(locale), 0, 0)
		return
	}

	res, err := reminders.HandleTelegramReadCallback(ctx, h.pool, strconv.FormatInt(cb.From.ID, 10), id)
	if err != nil {
		log.Printf("telegram reminder callback: %v", err)
		h.answerCallback(ctx, cb, reminders.CallbackReadErrorText(locale), 0, 0)
		return
	}
	locale = res.Locale
	if res.Status == reminders.CallbackNotFound {
		h.answerCallback(ctx, cb, reminders.CallbackReadErrorText(locale), 0, 0)
		return
	}

	chatID := res.ChatID
	messageID := res.MessageID
	if cb.Message != nil {
		if chatID == 0 && cb.Message.Chat != nil {
			chatID = cb.Message.Chat.ID
		}
		if messageID == 0 {
			messageID = cb.Message.MessageID
		}
	}
	already := res.Status == reminders.CallbackAlreadyRead
	h.answerCallback(ctx, cb, reminders.CallbackReadText(locale, already), chatID, messageID)
}

func (h *AuthHandler) answerCallback(ctx context.Context, cb *telegramCallbackQuery, text string, chatID, messageID int64) {
	if h.tg == nil || cb == nil {
		return
	}
	if err := h.tg.AnswerCallbackQuery(ctx, cb.ID, text); err != nil {
		log.Printf("telegram answerCallbackQuery failed: %v", err)
	}
	if chatID != 0 && messageID != 0 {
		if err := h.tg.EditMessageReplyMarkup(ctx, chatID, messageID, reminders.EmptyInlineKeyboard()); err != nil {
			log.Printf("telegram editMessageReplyMarkup failed: %v", err)
		}
	}
}

func (h *AuthHandler) sendTelegramReply(r *http.Request, chatID int64, text string) {
	if h.tg == nil {
		return
	}
	if _, err := h.tg.SendMessage(r.Context(), chatID, text, "HTML", nil); err != nil {
		log.Printf("telegram sendMessage failed: %v", err)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErrorCode(w http.ResponseWriter, status int, code string) {
	apperrors.Write(w, status, code)
}

func writeInternalError(w http.ResponseWriter, err error) {
	apperrors.WriteInternal(w, err)
}
