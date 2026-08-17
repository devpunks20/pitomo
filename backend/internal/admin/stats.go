package admin

import (
	"fmt"
	"net/http"
	"strings"
	"time"
)

type StatsOverview struct {
	UsersTotal       int64 `json:"users_total"`
	UsersNew         int64 `json:"users_new"`
	PetsTotal        int64 `json:"pets_total"`
	PetsNew          int64 `json:"pets_new"`
	ScansTotal       int64 `json:"scans_total"`
	ScansNew         int64 `json:"scans_new"`
	ScansCompleted   int64 `json:"scans_completed"`
	ScansFailed      int64 `json:"scans_failed"`
	ScansPending     int64 `json:"scans_pending"`
	ScansProcessing  int64 `json:"scans_processing"`
	VaccinationsTotal int64 `json:"vaccinations_total"`
	TreatmentsTotal  int64 `json:"treatments_total"`
	OperationsTotal  int64 `json:"operations_total"`
	AdminsTotal      int64 `json:"admins_total"`
}

type StatsTimeseries struct {
	Points []map[string]any `json:"points"`
}

type ScansBreakdown struct {
	Pending    int64 `json:"pending"`
	Processing int64 `json:"processing"`
	Completed  int64 `json:"completed"`
	Failed     int64 `json:"failed"`
}

func (h *Handler) statsOverviewHandler(w http.ResponseWriter, r *http.Request) {
	from, to, err := parseDateRange(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx := r.Context()

	var ov StatsOverview
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM users`).Scan(&ov.UsersTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM users WHERE is_admin = TRUE`).Scan(&ov.AdminsTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM pets`).Scan(&ov.PetsTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM passport_scans`).Scan(&ov.ScansTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM passport_scans WHERE status = 'completed'`).Scan(&ov.ScansCompleted)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM passport_scans WHERE status = 'failed'`).Scan(&ov.ScansFailed)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM passport_scans WHERE status = 'pending'`).Scan(&ov.ScansPending)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM passport_scans WHERE status = 'processing'`).Scan(&ov.ScansProcessing)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM vaccinations`).Scan(&ov.VaccinationsTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM treatments`).Scan(&ov.TreatmentsTotal)
	_ = h.pool.QueryRow(ctx, `SELECT COUNT(*) FROM operations`).Scan(&ov.OperationsTotal)

	if from != nil && to != nil {
		_ = h.pool.QueryRow(ctx,
			`SELECT COUNT(*) FROM users WHERE created_at >= $1 AND created_at < $2`, from, to,
		).Scan(&ov.UsersNew)
		_ = h.pool.QueryRow(ctx,
			`SELECT COUNT(*) FROM pets WHERE created_at >= $1 AND created_at < $2`, from, to,
		).Scan(&ov.PetsNew)
		_ = h.pool.QueryRow(ctx,
			`SELECT COUNT(*) FROM passport_scans WHERE created_at >= $1 AND created_at < $2`, from, to,
		).Scan(&ov.ScansNew)
	}

	writeJSON(w, http.StatusOK, ov)
}

func (h *Handler) statsTimeseriesHandler(w http.ResponseWriter, r *http.Request) {
	from, to, err := parseDateRange(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	if from == nil || to == nil {
		writeJSON(w, http.StatusOK, StatsTimeseries{Points: []map[string]any{}})
		return
	}
	granularity := r.URL.Query().Get("granularity")
	if granularity == "" {
		granularity = "day"
	}
	trunc := "day"
	switch granularity {
	case "week":
		trunc = "week"
	case "month":
		trunc = "month"
	}

	metrics := strings.Split(r.URL.Query().Get("metrics"), ",")
	metricSet := make(map[string]bool)
	for _, m := range metrics {
		m = strings.TrimSpace(m)
		if m != "" {
			metricSet[m] = true
		}
	}
	allMetrics := len(metricSet) == 0

	sql := fmt.Sprintf(`
WITH days AS (
  SELECT generate_series(date_trunc('%s', $1::timestamptz), date_trunc('%s', $2::timestamptz), ('1 ' || '%s')::interval) AS bucket
)
SELECT
  to_char(d.bucket, 'YYYY-MM-DD') AS date,
  COALESCE((SELECT COUNT(*) FROM users u WHERE date_trunc('%s', u.created_at) = d.bucket), 0) AS users_new,
  COALESCE((SELECT COUNT(*) FROM pets p WHERE date_trunc('%s', p.created_at) = d.bucket), 0) AS pets_new,
  COALESCE((SELECT COUNT(*) FROM passport_scans s WHERE date_trunc('%s', s.created_at) = d.bucket), 0) AS scans_created,
  COALESCE((SELECT COUNT(*) FROM passport_scans s WHERE date_trunc('%s', s.completed_at) = d.bucket AND s.status = 'completed'), 0) AS scans_completed,
  COALESCE((SELECT COUNT(*) FROM passport_scans s WHERE date_trunc('%s', s.updated_at) = d.bucket AND s.status = 'failed'), 0) AS scans_failed
FROM days d
ORDER BY d.bucket
`, trunc, trunc, trunc, trunc, trunc, trunc, trunc, trunc)

	rows, err := h.pool.Query(r.Context(), sql, from, to)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}
	defer rows.Close()

	points, err := scanRows(rows)
	if err != nil {
		writeDetail(w, http.StatusInternalServerError, err.Error())
		return
	}

	if !allMetrics {
		for _, p := range points {
			for k := range p {
				if k == "date" {
					continue
				}
				metricName := strings.TrimSuffix(k, "_new")
				if k == "scans_created" {
					metricName = "scans_created"
				}
				if !metricSet[k] && !metricSet[metricName] {
					delete(p, k)
				}
			}
		}
	}

	writeJSON(w, http.StatusOK, StatsTimeseries{Points: points})
}

func (h *Handler) scansBreakdownHandler(w http.ResponseWriter, r *http.Request) {
	from, to, err := parseDateRange(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx := r.Context()
	var bd ScansBreakdown

	where := ""
	args := []any{}
	if from != nil && to != nil {
		where = " WHERE created_at >= $1 AND created_at < $2"
		args = append(args, from, to)
	}

	q := func(status string, dest *int64) {
		if where == "" {
			_ = h.pool.QueryRow(ctx,
				`SELECT COUNT(*) FROM passport_scans WHERE status = $1`, status,
			).Scan(dest)
			return
		}
		_ = h.pool.QueryRow(ctx,
			`SELECT COUNT(*) FROM passport_scans WHERE created_at >= $1 AND created_at < $2 AND status = $3`,
			args[0], args[1], status,
		).Scan(dest)
	}
	q("pending", &bd.Pending)
	q("processing", &bd.Processing)
	q("completed", &bd.Completed)
	q("failed", &bd.Failed)

	writeJSON(w, http.StatusOK, bd)
}

func parseDateRange(r *http.Request) (*time.Time, *time.Time, error) {
	fromStr := r.URL.Query().Get("from")
	toStr := r.URL.Query().Get("to")
	if fromStr == "" || toStr == "" {
		return nil, nil, nil
	}
	fromDay, err := time.Parse("2006-01-02", fromStr)
	if err != nil {
		return nil, nil, fmt.Errorf("invalid from date")
	}
	toDay, err := time.Parse("2006-01-02", toStr)
	if err != nil {
		return nil, nil, fmt.Errorf("invalid to date")
	}
	from := fromDay.UTC()
	to := toDay.Add(24 * time.Hour).UTC()
	return &from, &to, nil
}
