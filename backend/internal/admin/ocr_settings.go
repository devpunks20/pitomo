package admin

import (
	"encoding/json"
	"net/http"

	"github.com/go-rshok/pitomo/backend/internal/settings"
)

func (h *Handler) getOCRSettingsHandler(w http.ResponseWriter, r *http.Request) {
	cfg, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, settings.OCRSettingsForAdmin(cfg))
}

func (h *Handler) putOCRSettingsHandler(w http.ResponseWriter, r *http.Request) {
	var body settings.OCRSettings
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_body", "invalid JSON body")
		return
	}

	current, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	merged := settings.MergeOCRUpdate(current, body)

	if err := h.settings.SaveOCR(r.Context(), merged); err != nil {
		writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		return
	}

	cfg, err := h.settings.GetOCR(r.Context())
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, settings.OCRSettingsForAdmin(cfg))
}
