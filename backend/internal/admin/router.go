package admin

import (
	"github.com/go-chi/chi/v5"

	"github.com/go-rshok/pitomo/backend/internal/auth"
	appmw "github.com/go-rshok/pitomo/backend/internal/middleware"
)

func Mount(r chi.Router, authSvc *auth.Service, h *Handler) {
	r.Route("/admin/api", func(ar chi.Router) {
		ar.Use(appmw.JWT(authSvc.Tokens()))
		ar.Use(AdminOnly(authSvc))

		ar.Get("/auth/me", h.meHandler)
		ar.Get("/meta", h.metaHandler)

		ar.Get("/stats/overview", h.statsOverviewHandler)
		ar.Get("/stats/timeseries", h.statsTimeseriesHandler)
		ar.Get("/stats/scans/breakdown", h.scansBreakdownHandler)

		ar.Get("/settings/ocr", h.getOCRSettingsHandler)
		ar.Put("/settings/ocr", h.putOCRSettingsHandler)
		ar.Get("/settings/ocr/ollama/tags", h.getOllamaTagsHandler)
		ar.Post("/settings/ocr/ollama/pull", h.postOllamaPullHandler)

		ar.Post("/{resource}/bulk-delete", h.bulkDeleteHandler)
		ar.Get("/{resource}/export", h.exportHandler)
		ar.Get("/{resource}", h.listHandler)
		ar.Post("/{resource}", h.createHandler)
		ar.Get("/{resource}/{id}", h.detailHandler)
		ar.Patch("/{resource}/{id}", h.patchHandler)
		ar.Delete("/{resource}/{id}", h.deleteHandler)
	})
}
