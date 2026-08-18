package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
	"github.com/go-rshok/pitomo/backend/internal/reminders"
)

// ListNotifications returns fired due reminder notifications.
// Frontend tabs:
//   - Active: GET /reminders?status=active (upcoming schedules) plus GET /reminder-notifications?status=unread
//   - Готово: GET /reminder-notifications?status=read
//
// Fired unread items stay in Active until POST .../read. Lead warnings are not listed.
func (h *RemindersHandler) ListNotifications(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	if status == "" {
		status = reminders.NotificationStatusUnread
	}
	if !reminders.ValidNotificationStatus(status) {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidReminder)
		return
	}

	items, err := reminders.ListUserNotifications(r.Context(), h.pool, userID, status)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	pets, allNames, err := h.loadUserPets(r.Context(), userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	out := make([]models.ReminderNotification, 0, len(items))
	for i := range items {
		out = append(out, presentNotification(items[i], pets, allNames))
	}
	writeJSON(w, http.StatusOK, out)
}

func (h *RemindersHandler) MarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseNotificationID(w, r)
	if !ok {
		return
	}

	item, err := reminders.MarkUserNotificationRead(r.Context(), h.pool, userID, id)
	if err != nil {
		if errors.Is(err, reminders.ErrNotificationNotFound) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotificationNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}
	pets, allNames, err := h.loadUserPets(r.Context(), userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, presentNotification(*item, pets, allNames))
}

func (h *RemindersHandler) DeleteNotification(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseNotificationID(w, r)
	if !ok {
		return
	}
	err := reminders.DeleteUserNotification(r.Context(), h.pool, userID, id)
	if err != nil {
		if errors.Is(err, reminders.ErrNotificationNotFound) {
			writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotificationNotFound)
			return
		}
		writeInternalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func parseNotificationID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id <= 0 {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return 0, false
	}
	return id, true
}

func presentNotification(n reminders.Notification, pets map[int64]string, allNames []string) models.ReminderNotification {
	petName, petNames := petDisplay(n.AllPets, n.PetID, pets, allNames)
	out := models.ReminderNotification{
		ID:         n.ID,
		ReminderID: n.ReminderID,
		Kind:       n.Kind,
		Title:      n.Title,
		Body:       n.Body,
		PetID:      n.PetID,
		AllPets:    n.AllPets,
		PetName:    petName,
		PetNames:   petNames,
		FiredAt:    reminders.TruncateUTC(n.FiredAt),
		CreatedAt:  n.CreatedAt,
	}
	if n.ReadAt != nil {
		t := reminders.TruncateUTC(*n.ReadAt)
		out.ReadAt = &t
	}
	return out
}
