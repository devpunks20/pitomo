package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/go-rshok/pitomo/backend/internal/apperrors"
	"github.com/go-rshok/pitomo/backend/internal/middleware"
	"github.com/go-rshok/pitomo/backend/internal/models"
	"github.com/go-rshok/pitomo/backend/internal/reminders"
)

type RemindersHandler struct {
	pool *pgxpool.Pool
}

func NewRemindersHandler(pool *pgxpool.Pool) *RemindersHandler {
	return &RemindersHandler{pool: pool}
}

const reminderSelectCols = `
	id, user_id, pet_id, all_pets, type, title, notes, remind_at,
	once, interval_value, interval_unit, notify_before_value, notify_before_unit,
	status, last_notified_at, completed_at, created_at, updated_at
`

type reminderPayload struct {
	PetID             *int64  `json:"pet_id"`
	AllPets           *bool   `json:"all_pets"`
	Type              string  `json:"type"`
	Title             string  `json:"title"`
	Notes             string  `json:"notes"`
	RemindAt          *string `json:"remind_at"`
	Date              *string `json:"date"`
	Time              *string `json:"time"`
	Once              *bool   `json:"once"`
	IntervalValue     *int    `json:"interval_value"`
	IntervalUnit      *string `json:"interval_unit"`
	NotifyBeforeValue *int    `json:"notify_before_value"`
	NotifyBeforeUnit  *string `json:"notify_before_unit"`
}

type reminderInput struct {
	PetID             *int64
	AllPets           bool
	Type              string
	Title             string
	Notes             string
	RemindAt          time.Time
	Once              bool
	IntervalValue     *int
	IntervalUnit      *string
	NotifyBeforeValue *int
	NotifyBeforeUnit  *string
}

func (h *RemindersHandler) List(w http.ResponseWriter, r *http.Request) {
	// status=active → upcoming schedules (not due-fired / still status=active).
	// Frontend Active = this list + GET /reminder-notifications?status=unread.
	// Frontend Готово = GET /reminder-notifications?status=read (not status=completed).
	userID := middleware.UserIDFromContext(r.Context())
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	if status == "" {
		status = reminders.StatusActive
	}
	switch status {
	case reminders.StatusActive, reminders.StatusCompleted, "all":
	default:
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidReminder)
		return
	}

	q := `SELECT ` + reminderSelectCols + ` FROM reminders WHERE user_id = $1`
	args := []any{userID}
	if status != "all" {
		q += ` AND status = $2`
		args = append(args, status)
	}
	switch status {
	case reminders.StatusCompleted:
		q += ` ORDER BY completed_at DESC NULLS LAST, id DESC`
	case "all":
		q += ` ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, remind_at ASC, id`
	default:
		q += ` ORDER BY remind_at ASC, id`
	}

	rows, err := h.pool.Query(r.Context(), q, args...)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	defer rows.Close()

	items := make([]models.Reminder, 0)
	for rows.Next() {
		item, err := scanReminder(rows.Scan)
		if err != nil {
			writeInternalError(w, err)
			return
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		writeInternalError(w, err)
		return
	}

	pets, allNames, err := h.loadUserPets(r.Context(), userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	out := make([]models.Reminder, 0, len(items))
	for i := range items {
		presentReminder(&items[i], pets, allNames)
		out = append(out, items[i])
	}
	writeJSON(w, http.StatusOK, out)
}

func (h *RemindersHandler) Get(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseReminderID(w, r)
	if !ok {
		return
	}
	item, err := h.loadReminder(r.Context(), id, userID)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotFound)
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *RemindersHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	in, errCode := decodeReminderPayload(r)
	if errCode != "" {
		writeErrorCode(w, http.StatusBadRequest, errCode)
		return
	}
	if errCode := h.validatePetScope(r.Context(), userID, in); errCode != "" {
		writeErrorCode(w, http.StatusBadRequest, errCode)
		return
	}

	var item models.Reminder
	err := h.pool.QueryRow(r.Context(), `
		INSERT INTO reminders (
			user_id, pet_id, all_pets, type, title, notes, remind_at,
			once, interval_value, interval_unit, notify_before_value, notify_before_unit, status
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'active')
		RETURNING `+reminderSelectCols,
		userID, in.PetID, in.AllPets, in.Type, in.Title, in.Notes, in.RemindAt,
		in.Once, in.IntervalValue, in.IntervalUnit, in.NotifyBeforeValue, in.NotifyBeforeUnit,
	).Scan(reminderScanDest(&item)...)
	if err != nil {
		writeInternalError(w, err)
		return
	}

	presented, err := h.presentByUser(r.Context(), item, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, presented)
}

func (h *RemindersHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseReminderID(w, r)
	if !ok {
		return
	}
	in, errCode := decodeReminderPayload(r)
	if errCode != "" {
		writeErrorCode(w, http.StatusBadRequest, errCode)
		return
	}
	if errCode := h.validatePetScope(r.Context(), userID, in); errCode != "" {
		writeErrorCode(w, http.StatusBadRequest, errCode)
		return
	}

	var item models.Reminder
	err := h.pool.QueryRow(r.Context(), `
		UPDATE reminders SET
			pet_id = $3, all_pets = $4, type = $5, title = $6, notes = $7, remind_at = $8,
			once = $9, interval_value = $10, interval_unit = $11,
			notify_before_value = $12, notify_before_unit = $13, updated_at = NOW()
		WHERE id = $1 AND user_id = $2
		RETURNING `+reminderSelectCols,
		id, userID, in.PetID, in.AllPets, in.Type, in.Title, in.Notes, in.RemindAt,
		in.Once, in.IntervalValue, in.IntervalUnit, in.NotifyBeforeValue, in.NotifyBeforeUnit,
	).Scan(reminderScanDest(&item)...)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotFound)
		return
	}

	presented, err := h.presentByUser(r.Context(), item, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, presented)
}

func (h *RemindersHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseReminderID(w, r)
	if !ok {
		return
	}
	res, err := h.pool.Exec(r.Context(), `DELETE FROM reminders WHERE id = $1 AND user_id = $2`, id, userID)
	if err != nil || res.RowsAffected() == 0 {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotFound)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *RemindersHandler) Complete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	id, ok := parseReminderID(w, r)
	if !ok {
		return
	}

	var item models.Reminder
	err := h.pool.QueryRow(r.Context(), `
		UPDATE reminders SET
			status = 'completed',
			completed_at = COALESCE(completed_at, NOW()),
			updated_at = NOW()
		WHERE id = $1 AND user_id = $2
		RETURNING `+reminderSelectCols,
		id, userID,
	).Scan(reminderScanDest(&item)...)
	if err != nil {
		writeErrorCode(w, http.StatusNotFound, apperrors.CodeReminderNotFound)
		return
	}

	presented, err := h.presentByUser(r.Context(), item, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, presented)
}

func (h *RemindersHandler) Suggestions(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserIDFromContext(r.Context())
	ctx := r.Context()

	type petRow struct {
		ID   int64
		Name string
	}
	petRows, err := h.pool.Query(ctx, `SELECT id, name FROM pets WHERE user_id = $1 ORDER BY id`, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	pets := make([]petRow, 0)
	petName := map[int64]string{}
	for petRows.Next() {
		var p petRow
		if err := petRows.Scan(&p.ID, &p.Name); err != nil {
			petRows.Close()
			writeInternalError(w, err)
			return
		}
		pets = append(pets, p)
		petName[p.ID] = p.Name
	}
	petRows.Close()
	if err := petRows.Err(); err != nil {
		writeInternalError(w, err)
		return
	}

	active := map[string]struct{}{}
	aRows, err := h.pool.Query(ctx, `
		SELECT pet_id, type FROM reminders
		WHERE user_id = $1 AND status = 'active' AND pet_id IS NOT NULL
	`, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	for aRows.Next() {
		var petID int64
		var typ string
		if err := aRows.Scan(&petID, &typ); err != nil {
			aRows.Close()
			writeInternalError(w, err)
			return
		}
		active[suggestionKey(petID, typ)] = struct{}{}
	}
	aRows.Close()
	if err := aRows.Err(); err != nil {
		writeInternalError(w, err)
		return
	}

	best := map[string]models.ReminderSuggestion{}

	vRows, err := h.pool.Query(ctx, `
		SELECT v.pet_id, v.vaccine_name, v.administered_at
		FROM vaccinations v
		JOIN pets p ON p.id = v.pet_id
		WHERE p.user_id = $1
		  AND (NULLIF(TRIM(v.vaccine_name), '') IS NOT NULL OR v.administered_at IS NOT NULL)
		ORDER BY v.administered_at DESC NULLS LAST, v.id DESC
	`, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	for vRows.Next() {
		var petID int64
		var vaccineName string
		var administeredAt *time.Time
		if err := vRows.Scan(&petID, &vaccineName, &administeredAt); err != nil {
			vRows.Close()
			writeInternalError(w, err)
			return
		}
		key := suggestionKey(petID, "vaccination")
		if _, exists := best[key]; exists {
			continue
		}
		if _, blocked := active[key]; blocked {
			continue
		}
		best[key] = models.ReminderSuggestion{
			Type:       "vaccination",
			PetID:      petID,
			PetName:    petName[petID],
			Title:      reminders.VaccinationTitle(vaccineName),
			Source:     "vaccination",
			SourceDate: reminders.FormatSourceDate(administeredAt),
		}
	}
	vRows.Close()
	if err := vRows.Err(); err != nil {
		writeInternalError(w, err)
		return
	}

	tRows, err := h.pool.Query(ctx, `
		SELECT t.pet_id, t.treatment_type, t.treatment_name, t.product_name, t.administered_at
		FROM treatments t
		JOIN pets p ON p.id = t.pet_id
		WHERE p.user_id = $1
		ORDER BY t.administered_at DESC NULLS LAST, t.id DESC
	`, userID)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	for tRows.Next() {
		var petID int64
		var treatmentType, treatmentName, productName string
		var administeredAt *time.Time
		if err := tRows.Scan(&petID, &treatmentType, &treatmentName, &productName, &administeredAt); err != nil {
			tRows.Close()
			writeInternalError(w, err)
			return
		}
		typ, title, ok := reminders.ClassifyTreatment(treatmentType, treatmentName, productName, administeredAt)
		if !ok {
			continue
		}
		key := suggestionKey(petID, typ)
		if _, exists := best[key]; exists {
			continue
		}
		if _, blocked := active[key]; blocked {
			continue
		}
		best[key] = models.ReminderSuggestion{
			Type:       typ,
			PetID:      petID,
			PetName:    petName[petID],
			Title:      title,
			Source:     "treatment",
			SourceDate: reminders.FormatSourceDate(administeredAt),
		}
	}
	tRows.Close()
	if err := tRows.Err(); err != nil {
		writeInternalError(w, err)
		return
	}

	out := make([]models.ReminderSuggestion, 0, len(best))
	for _, p := range pets {
		for _, typ := range []string{"vaccination", "deworming", "ectoparasite", "vet", "food", "grooming", "medication", "custom"} {
			if s, ok := best[suggestionKey(p.ID, typ)]; ok {
				out = append(out, s)
			}
		}
	}
	writeJSON(w, http.StatusOK, out)
}

func suggestionKey(petID int64, typ string) string {
	return strconv.FormatInt(petID, 10) + ":" + typ
}

func parseReminderID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id <= 0 {
		writeErrorCode(w, http.StatusBadRequest, apperrors.CodeInvalidID)
		return 0, false
	}
	return id, true
}

func decodeReminderPayload(r *http.Request) (*reminderInput, string) {
	var body reminderPayload
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		return nil, apperrors.CodeInvalidBody
	}

	title := strings.TrimSpace(body.Title)
	if title == "" || utf8.RuneCountInString(title) > 200 {
		return nil, apperrors.CodeInvalidReminder
	}
	typ := strings.TrimSpace(body.Type)
	if !reminders.ValidType(typ) {
		return nil, apperrors.CodeInvalidReminder
	}

	allPets := false
	if body.AllPets != nil {
		allPets = *body.AllPets
	}
	var petID *int64
	if body.PetID != nil && *body.PetID != 0 {
		petID = body.PetID
	}
	if allPets {
		if petID != nil {
			return nil, apperrors.CodeInvalidReminderPet
		}
	} else if petID == nil {
		return nil, apperrors.CodeInvalidReminderPet
	}

	remindAtStr := ""
	if body.RemindAt != nil {
		remindAtStr = *body.RemindAt
	}
	dateStr := ""
	if body.Date != nil {
		dateStr = *body.Date
	}
	timeStr := ""
	if body.Time != nil {
		timeStr = *body.Time
	}
	remindAt, err := reminders.ParseRemindAtFields(remindAtStr, dateStr, timeStr)
	if err != nil {
		return nil, apperrors.CodeInvalidReminderTime
	}

	intervalValue := body.IntervalValue
	var intervalUnit *string
	if body.IntervalUnit != nil {
		u := strings.TrimSpace(*body.IntervalUnit)
		if u != "" {
			intervalUnit = &u
		}
	}

	once := true
	if body.Once != nil {
		once = *body.Once
	} else if intervalValue != nil && *intervalValue >= 1 && intervalUnit != nil && reminders.ValidIntervalUnit(*intervalUnit) {
		once = false
	}

	if once {
		intervalValue = nil
		intervalUnit = nil
	} else {
		if intervalValue == nil || *intervalValue < 1 || intervalUnit == nil || !reminders.ValidIntervalUnit(*intervalUnit) {
			return nil, apperrors.CodeInvalidReminderInterval
		}
	}

	notifyValue := body.NotifyBeforeValue
	var notifyUnit *string
	if body.NotifyBeforeUnit != nil {
		u := strings.TrimSpace(*body.NotifyBeforeUnit)
		if u != "" {
			notifyUnit = &u
		}
	}
	notifyPresent := notifyValue != nil || notifyUnit != nil
	if notifyPresent {
		if notifyValue == nil || *notifyValue < 1 || notifyUnit == nil || !reminders.ValidNotifyBeforeUnit(*notifyUnit) {
			return nil, apperrors.CodeInvalidReminder
		}
	} else {
		notifyValue = nil
		notifyUnit = nil
	}

	return &reminderInput{
		PetID:             petID,
		AllPets:           allPets,
		Type:              typ,
		Title:             title,
		Notes:             body.Notes,
		RemindAt:          remindAt,
		Once:              once,
		IntervalValue:     intervalValue,
		IntervalUnit:      intervalUnit,
		NotifyBeforeValue: notifyValue,
		NotifyBeforeUnit:  notifyUnit,
	}, ""
}

func (h *RemindersHandler) validatePetScope(ctx context.Context, userID int64, in *reminderInput) string {
	if in.AllPets {
		return ""
	}
	if in.PetID == nil {
		return apperrors.CodeInvalidReminderPet
	}
	var exists bool
	err := h.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM pets WHERE id = $1 AND user_id = $2)`, *in.PetID, userID).Scan(&exists)
	if err != nil || !exists {
		return apperrors.CodeInvalidReminderPet
	}
	return ""
}

func (h *RemindersHandler) loadReminder(ctx context.Context, id, userID int64) (*models.Reminder, error) {
	var item models.Reminder
	err := h.pool.QueryRow(ctx, `
		SELECT `+reminderSelectCols+`
		FROM reminders WHERE id = $1 AND user_id = $2
	`, id, userID).Scan(reminderScanDest(&item)...)
	if err != nil {
		return nil, err
	}
	return h.presentByUser(ctx, item, userID)
}

func (h *RemindersHandler) presentByUser(ctx context.Context, item models.Reminder, userID int64) (*models.Reminder, error) {
	pets, allNames, err := h.loadUserPets(ctx, userID)
	if err != nil {
		return nil, err
	}
	presentReminder(&item, pets, allNames)
	return &item, nil
}

func (h *RemindersHandler) loadUserPets(ctx context.Context, userID int64) (map[int64]string, []string, error) {
	rows, err := h.pool.Query(ctx, `SELECT id, name FROM pets WHERE user_id = $1 ORDER BY id`, userID)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()
	byID := make(map[int64]string)
	names := make([]string, 0)
	for rows.Next() {
		var id int64
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return nil, nil, err
		}
		byID[id] = name
		names = append(names, name)
	}
	return byID, names, rows.Err()
}

func presentReminder(r *models.Reminder, pets map[int64]string, allNames []string) {
	r.RemindAt = reminders.TruncateUTC(r.RemindAt)
	r.RemindAtMSK = reminders.FormatMSK(r.RemindAt)
	if r.LastNotifiedAt != nil {
		t := reminders.TruncateUTC(*r.LastNotifiedAt)
		r.LastNotifiedAt = &t
	}
	if r.CompletedAt != nil {
		t := reminders.TruncateUTC(*r.CompletedAt)
		r.CompletedAt = &t
	}
	r.PetName, r.PetNames = petDisplay(r.AllPets, r.PetID, pets, allNames)
	if r.AllPets {
		r.PetID = nil
	}
}

func petDisplay(allPets bool, petID *int64, pets map[int64]string, allNames []string) (string, []string) {
	if allNames == nil {
		allNames = []string{}
	}
	if allPets {
		copied := make([]string, len(allNames))
		copy(copied, allNames)
		return "", copied
	}
	if petID != nil {
		if name, ok := pets[*petID]; ok {
			return name, []string{name}
		}
	}
	return "", []string{}
}

func scanReminder(scan func(dest ...any) error) (models.Reminder, error) {
	var item models.Reminder
	err := scan(reminderScanDest(&item)...)
	return item, err
}

func reminderScanDest(r *models.Reminder) []any {
	return []any{
		&r.ID, &r.UserID, &r.PetID, &r.AllPets, &r.Type, &r.Title, &r.Notes, &r.RemindAt,
		&r.Once, &r.IntervalValue, &r.IntervalUnit, &r.NotifyBeforeValue, &r.NotifyBeforeUnit,
		&r.Status, &r.LastNotifiedAt, &r.CompletedAt, &r.CreatedAt, &r.UpdatedAt,
	}
}
