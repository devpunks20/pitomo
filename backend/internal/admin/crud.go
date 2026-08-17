package admin

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/auth"
	"github.com/go-rshok/pitomo/backend/internal/settings"
)

type Handler struct {
	pool      *pgxpool.Pool
	auth      *auth.Service
	settings  *settings.Store
	resources []ResourceDef
	byName    map[string]*ResourceDef
	uploadDir string
	scanDir   string
}

func NewHandler(pool *pgxpool.Pool, authSvc *auth.Service, uploadDir, scanDir string) *Handler {
	resources := buildResources()
	byName := make(map[string]*ResourceDef, len(resources))
	for i := range resources {
		byName[resources[i].Meta.Name] = &resources[i]
	}
	return &Handler{
		pool:      pool,
		auth:      authSvc,
		settings:  settings.NewStore(pool),
		resources: resources,
		byName:    byName,
		uploadDir: uploadDir,
		scanDir:   scanDir,
	}
}

type ListResponse struct {
	Count   int64            `json:"count"`
	Results []map[string]any `json:"results"`
}

func (h *Handler) listHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	q := parseListQuery(r, &def.Meta)
	count, rows, err := h.listRows(r.Context(), def, q)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	if rows == nil {
		rows = []map[string]any{}
	}
	writeJSON(w, http.StatusOK, ListResponse{Count: count, Results: rows})
}

func (h *Handler) detailHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	id := chi.URLParam(r, "id")
	row, err := h.getOne(r.Context(), def, id)
	if err != nil {
		if err == pgx.ErrNoRows {
			writeError(w, http.StatusNotFound, "not_found", "record not found")
			return
		}
		writeQueryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, row)
}

func (h *Handler) createHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	if def.Meta.ReadOnly || len(def.CreateFields) == 0 {
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "create not allowed")
		return
	}
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_body", "invalid JSON body")
		return
	}
	row, err := h.createRow(r.Context(), def, body)
	if err != nil {
		writeDetail(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, row)
}

func (h *Handler) patchHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	if def.Meta.ReadOnly {
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "update not allowed")
		return
	}
	id := chi.URLParam(r, "id")
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_body", "invalid JSON body")
		return
	}
	row, err := h.patchRow(r.Context(), def, id, body)
	if err != nil {
		if err == pgx.ErrNoRows {
			writeError(w, http.StatusNotFound, "not_found", "record not found")
			return
		}
		writeDetail(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, row)
}

func (h *Handler) deleteHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	if def.Meta.ReadOnly {
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "delete not allowed")
		return
	}
	id := chi.URLParam(r, "id")
	if err := h.deleteOne(r.Context(), def, id); err != nil {
		if err == pgx.ErrNoRows {
			writeError(w, http.StatusNotFound, "not_found", "record not found")
			return
		}
		writeDetail(w, http.StatusBadRequest, err.Error())
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type bulkDeleteBody struct {
	IDs []any `json:"ids"`
}

func (h *Handler) bulkDeleteHandler(w http.ResponseWriter, r *http.Request) {
	def, ok := h.byName[chi.URLParam(r, "resource")]
	if !ok {
		writeError(w, http.StatusNotFound, "not_found", "resource not found")
		return
	}
	if def.Meta.ReadOnly {
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "delete not allowed")
		return
	}
	var body bulkDeleteBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.IDs) == 0 {
		writeError(w, http.StatusBadRequest, "invalid_body", "ids required")
		return
	}
	deleted, err := h.bulkDelete(r.Context(), def, body.IDs)
	if err != nil {
		writeDetail(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]int{"deleted": deleted})
}

func (h *Handler) listRows(ctx context.Context, def *ResourceDef, q ListQuery) (int64, []map[string]any, error) {
	b := newSQLBuilder()
	applyFilters(b, &def.Meta, q)
	applyOrdering(b, &def.Meta, q.Ordering)

	whereSQL := ""
	if len(b.where) > 0 {
		whereSQL = " WHERE " + strings.Join(b.where, " AND ")
	}

	countSQL := fmt.Sprintf("SELECT COUNT(*) FROM %s%s", def.Table, whereSQL)
	var count int64
	if err := h.pool.QueryRow(ctx, countSQL, b.args...).Scan(&count); err != nil {
		return 0, nil, err
	}

	orderSQL := ""
	if len(b.order) > 0 {
		orderSQL = " ORDER BY " + strings.Join(b.order, ", ")
	}
	offset := (q.Page - 1) * q.PageSize
	limitArg := b.addArg(q.PageSize)
	offsetArg := b.addArg(offset)

	selectSQL := fmt.Sprintf(
		"SELECT %s FROM %s%s%s LIMIT %s OFFSET %s",
		selectColumns(&def.Meta), def.Table, whereSQL, orderSQL, limitArg, offsetArg,
	)

	rows, err := h.pool.Query(ctx, selectSQL, b.args...)
	if err != nil {
		return 0, nil, err
	}
	defer rows.Close()

	results, err := scanRows(rows)
	if err != nil {
		return 0, nil, err
	}
	return count, results, nil
}

func (h *Handler) getOne(ctx context.Context, def *ResourceDef, id string) (map[string]any, error) {
	pk, err := parsePKValue(def, id)
	if err != nil {
		return nil, err
	}
	ph := "$1"
	sql := fmt.Sprintf("SELECT %s FROM %s WHERE %s = %s", selectColumns(&def.Meta), def.Table, def.PKColumn, ph)
	rows, err := h.pool.Query(ctx, sql, pk)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	results, err := scanRows(rows)
	if err != nil {
		return nil, err
	}
	if len(results) == 0 {
		return nil, pgx.ErrNoRows
	}
	return results[0], nil
}

func (h *Handler) createRow(ctx context.Context, def *ResourceDef, body map[string]any) (map[string]any, error) {
	cols := make([]string, 0)
	args := make([]any, 0)
	placeholders := make([]string, 0)
	i := 1
	for k, v := range body {
		if !def.CreateFields[k] {
			continue
		}
		field := fieldByName(&def.Meta, k)
		if field == nil {
			continue
		}
		val, err := coerceValue(field, v)
		if err != nil {
			return nil, err
		}
		cols = append(cols, field.Column)
		args = append(args, val)
		placeholders = append(placeholders, fmt.Sprintf("$%d", i))
		i++
	}
	if len(cols) == 0 {
		return nil, fmt.Errorf("no writable fields")
	}
	if def.Table == "pets" {
		cols = append(cols, "updated_at")
		args = append(args, time.Now())
		placeholders = append(placeholders, fmt.Sprintf("$%d", i))
	}
	sql := fmt.Sprintf(
		"INSERT INTO %s (%s) VALUES (%s) RETURNING %s",
		def.Table, strings.Join(cols, ", "), strings.Join(placeholders, ", "), selectColumns(&def.Meta),
	)
	rows, err := h.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	results, err := scanRows(rows)
	if err != nil || len(results) == 0 {
		return nil, err
	}
	return results[0], nil
}

func (h *Handler) patchRow(ctx context.Context, def *ResourceDef, id string, body map[string]any) (map[string]any, error) {
	pk, err := parsePKValue(def, id)
	if err != nil {
		return nil, err
	}
	sets := make([]string, 0)
	args := make([]any, 0)
	i := 1
	for k, v := range body {
		if !def.Writable[k] {
			continue
		}
		field := fieldByName(&def.Meta, k)
		if field == nil || field.ReadOnly {
			continue
		}
		val, err := coerceValue(field, v)
		if err != nil {
			return nil, err
		}
		sets = append(sets, fmt.Sprintf("%s = $%d", field.Column, i))
		args = append(args, val)
		i++
	}
	if len(sets) == 0 {
		return h.getOne(ctx, def, id)
	}
	if def.Table == "users" || def.Table == "pets" || def.Table == "passport_scans" {
		sets = append(sets, fmt.Sprintf("updated_at = $%d", i))
		args = append(args, time.Now())
		i++
	}
	args = append(args, pk)
	sql := fmt.Sprintf(
		"UPDATE %s SET %s WHERE %s = $%d RETURNING %s",
		def.Table, strings.Join(sets, ", "), def.PKColumn, i, selectColumns(&def.Meta),
	)
	rows, err := h.pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	results, err := scanRows(rows)
	if err != nil {
		return nil, err
	}
	if len(results) == 0 {
		return nil, pgx.ErrNoRows
	}
	return results[0], nil
}

func (h *Handler) deleteOne(ctx context.Context, def *ResourceDef, id string) error {
	if err := h.beforeDelete(ctx, def, id); err != nil {
		return err
	}
	pk, err := parsePKValue(def, id)
	if err != nil {
		return err
	}
	tag, err := h.pool.Exec(ctx,
		fmt.Sprintf("DELETE FROM %s WHERE %s = $1", def.Table, def.PKColumn), pk,
	)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

func (h *Handler) bulkDelete(ctx context.Context, def *ResourceDef, ids []any) (int, error) {
	deleted := 0
	for _, raw := range ids {
		id := fmt.Sprint(raw)
		if err := h.deleteOne(ctx, def, id); err != nil {
			if err == pgx.ErrNoRows {
				continue
			}
			return deleted, err
		}
		deleted++
	}
	return deleted, nil
}

func (h *Handler) beforeDelete(ctx context.Context, def *ResourceDef, id string) error {
	switch def.Meta.Name {
	case "users":
		uid, err := parsePKValue(def, id)
		if err != nil {
			return err
		}
		if err := h.cleanupUserFiles(ctx, uid); err != nil {
			return err
		}
		_, err = h.pool.Exec(ctx, `DELETE FROM login_tokens WHERE user_id = $1`, uid)
		return err
	case "pets":
		row, err := h.getOne(ctx, def, id)
		if err != nil {
			return err
		}
		h.removeUploadFile(row["photo_path"])
	case "passport_scans":
		if err := h.cleanupScanFiles(ctx, id); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) cleanupUserFiles(ctx context.Context, userID any) error {
	petRows, err := h.pool.Query(ctx, `SELECT photo_path FROM pets WHERE user_id = $1`, userID)
	if err != nil {
		return err
	}
	for petRows.Next() {
		var photoPath *string
		if err := petRows.Scan(&photoPath); err != nil {
			petRows.Close()
			return err
		}
		if photoPath != nil {
			h.removeUploadFile(*photoPath)
		}
	}
	petRows.Close()
	if err := petRows.Err(); err != nil {
		return err
	}

	scanRows, err := h.pool.Query(ctx, `SELECT id::text FROM passport_scans WHERE user_id = $1`, userID)
	if err != nil {
		return err
	}
	var scanIDs []string
	for scanRows.Next() {
		var scanID string
		if err := scanRows.Scan(&scanID); err != nil {
			scanRows.Close()
			return err
		}
		scanIDs = append(scanIDs, scanID)
	}
	scanRows.Close()
	if err := scanRows.Err(); err != nil {
		return err
	}
	for _, scanID := range scanIDs {
		if err := h.cleanupScanFiles(ctx, scanID); err != nil {
			return err
		}
	}
	return nil
}

func (h *Handler) cleanupScanFiles(ctx context.Context, scanID string) error {
	row, err := h.getOne(ctx, h.byName["passport_scans"], scanID)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil
		}
		return err
	}
	h.removeScanFile(row["file_path"])

	pageRows, err := h.pool.Query(ctx, `SELECT file_path FROM passport_pages WHERE scan_id = $1`, scanID)
	if err != nil {
		return err
	}
	for pageRows.Next() {
		var pagePath *string
		if err := pageRows.Scan(&pagePath); err != nil {
			pageRows.Close()
			return err
		}
		if pagePath != nil {
			h.removeScanFile(*pagePath)
		}
	}
	pageRows.Close()
	return pageRows.Err()
}

func (h *Handler) removeUploadFile(path any) {
	if path == nil {
		return
	}
	s, ok := path.(string)
	if !ok || s == "" {
		return
	}
	_ = os.Remove(h.resolveUpload(s))
}

func (h *Handler) removeScanFile(path any) {
	if path == nil {
		return
	}
	s, ok := path.(string)
	if !ok || s == "" {
		return
	}
	_ = os.Remove(h.resolveScan(s))
}

func (h *Handler) resolveUpload(path string) string {
	if strings.HasPrefix(path, "/") {
		return path
	}
	return strings.TrimRight(h.uploadDir, "/") + "/" + strings.TrimPrefix(path, "/")
}

func (h *Handler) resolveScan(path string) string {
	if strings.HasPrefix(path, "/") {
		return path
	}
	return strings.TrimRight(h.scanDir, "/") + "/" + strings.TrimPrefix(path, "/")
}

func scanRows(rows pgx.Rows) ([]map[string]any, error) {
	descs := rows.FieldDescriptions()
	names := make([]string, len(descs))
	for i, d := range descs {
		names[i] = string(d.Name)
	}
	var out []map[string]any
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			return nil, err
		}
		row := make(map[string]any, len(names))
		for i, name := range names {
			row[name] = normalizeValue(vals[i])
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

func normalizeValue(v any) any {
	switch t := v.(type) {
	case nil:
		return nil
	case uuid.UUID:
		return t.String()
	case []byte:
		if u, err := uuid.FromBytes(t); err == nil && len(t) == 16 {
			return u.String()
		}
		return string(t)
	case [16]byte:
		if u, err := uuid.FromBytes(t[:]); err == nil {
			return u.String()
		}
		return fmt.Sprintf("%x", t)
	case time.Time:
		return t.UTC().Format(time.RFC3339Nano)
	default:
		if s, ok := v.(fmt.Stringer); ok {
			return s.String()
		}
		return v
	}
}

func coerceValue(field *FieldSpec, v any) (any, error) {
	if v == nil {
		return nil, nil
	}
	switch field.Type {
	case "bool":
		switch t := v.(type) {
		case bool:
			return t, nil
		case string:
			return t == "true" || t == "1", nil
		}
	case "number":
		switch t := v.(type) {
		case float64:
			return t, nil
		case json.Number:
			return t.Float64()
		case string:
			if strings.TrimSpace(t) == "" {
				return nil, nil
			}
			var f float64
			_, err := fmt.Sscan(t, &f)
			return f, err
		}
	case "date":
		switch t := v.(type) {
		case string:
			if t == "" {
				return nil, nil
			}
			_, err := time.Parse("2006-01-02", t)
			return t, err
		}
	case "datetime":
		switch t := v.(type) {
		case string:
			if t == "" {
				return nil, nil
			}
			parsed, err := time.Parse(time.RFC3339, t)
			if err != nil {
				parsed, err = time.Parse("2006-01-02T15:04:05Z", t)
			}
			if err != nil {
				return t, nil
			}
			return parsed, nil
		}
	case "json":
		switch t := v.(type) {
		case string:
			if t == "" {
				return "{}", nil
			}
			var tmp any
			if err := json.Unmarshal([]byte(t), &tmp); err != nil {
				return nil, err
			}
			return []byte(t), nil
		default:
			b, err := json.Marshal(v)
			if err != nil {
				return nil, err
			}
			return b, nil
		}
	}
	return v, nil
}

func (h *Handler) listAll(ctx context.Context, def *ResourceDef, q ListQuery, limit int) ([]map[string]any, error) {
	q.Page = 1
	q.PageSize = limit
	_, rows, err := h.listRows(ctx, def, q)
	return rows, err
}
