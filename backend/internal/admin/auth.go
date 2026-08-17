package admin

import (
	"net/http"

	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
)

type AdminUser struct {
	ID        int64  `json:"id"`
	TgID      string `json:"tg_id"`
	Username  string `json:"username,omitempty"`
	FirstName string `json:"first_name,omitempty"`
	LastName  string `json:"last_name,omitempty"`
	PhotoURL  string `json:"photo_url,omitempty"`
	IsAdmin   bool   `json:"is_admin"`
}

func (h *Handler) meHandler(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	user, err := h.auth.GetUserByID(r.Context(), userID)
	if err != nil {
		writeError(w, http.StatusNotFound, "not_found", "user not found")
		return
	}
	writeJSON(w, http.StatusOK, AdminUser{
		ID:        user.ID,
		TgID:      user.TgID,
		Username:  user.Username,
		FirstName: user.FirstName,
		LastName:  user.LastName,
		PhotoURL:  user.PhotoURL,
		IsAdmin:   user.IsAdmin,
	})
}

func AdminOnly(authSvc *auth.Service) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID := middleware.UserIDFromContext(r.Context())
			user, err := authSvc.GetUserByID(r.Context(), userID)
			if err != nil {
				writeError(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
				return
			}
			if !user.IsAdmin {
				writeError(w, http.StatusForbidden, "admin_forbidden", "admin access required")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
