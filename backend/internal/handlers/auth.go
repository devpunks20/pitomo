package handlers

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/telegram"
)

type AuthHandler struct {
	auth *auth.Service
	cfg  *config.Config
	tg   *telegram.Client
}

func NewAuthHandler(authSvc *auth.Service, cfg *config.Config) *AuthHandler {
	var tg *telegram.Client
	if cfg.TelegramBotToken != "" {
		tg = telegram.NewClient(cfg.TelegramBotToken)
	}
	return &AuthHandler{auth: authSvc, cfg: cfg, tg: tg}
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

type telegramUpdate struct {
	Message *struct {
		Text string `json:"text"`
		Chat *struct {
			ID int64 `json:"id"`
		} `json:"chat"`
		From *struct {
			ID        int64  `json:"id"`
			Username  string `json:"username"`
			FirstName string `json:"first_name"`
			LastName  string `json:"last_name"`
		} `json:"from"`
	} `json:"message"`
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

func (h *AuthHandler) sendTelegramReply(r *http.Request, chatID int64, text string) {
	if h.tg == nil {
		return
	}
	if err := h.tg.SendMessage(r.Context(), chatID, text, "HTML"); err != nil {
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
