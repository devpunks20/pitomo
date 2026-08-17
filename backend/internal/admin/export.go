package admin

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

func (h *Handler) exportHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	format := strings.ToLower(r.URL.Query().Get("format"))
	if format == "" {
		format = "csv"
	}
	if format != "csv" {
		writeError(w, http.StatusBadRequest, "validation_error", "only csv export supported")
		return
	}

	q := parseListQuery(r, &def.Meta)
	count, _, err := h.listRows(r.Context(), def, q)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	if count > maxExportRows {
		writeError(w, http.StatusBadRequest, "export_too_large", fmt.Sprintf("export limited to %d rows", maxExportRows))
		return
	}

	rows, err := h.listAll(r.Context(), def, q, maxExportRows)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}

	filename := fmt.Sprintf("%s-%s.csv", def.Meta.Name, time.Now().UTC().Format("20060102-150405"))
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	w.Write([]byte{0xEF, 0xBB, 0xBF})

	cw := csv.NewWriter(w)
	headers := make([]string, 0, len(def.Meta.Fields))
	colNames := make([]string, 0, len(def.Meta.Fields))
	for _, f := range def.Meta.Fields {
		headers = append(headers, f.Label)
		colNames = append(colNames, f.Name)
	}
	_ = cw.Write(headers)
	for _, row := range rows {
		record := make([]string, len(colNames))
		for i, col := range colNames {
			record[i] = cellString(row[col])
		}
		_ = cw.Write(record)
	}
	cw.Flush()
}

func cellString(v any) string {
	if v == nil {
		return ""
	}
	switch t := v.(type) {
	case string:
		return t
	case []byte:
		return string(t)
	default:
		b, _ := json.Marshal(t)
		return string(b)
	}
}
