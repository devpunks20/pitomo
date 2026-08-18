package reminders

import (
	"context"
	"log"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	DefaultTickInterval = 20 * time.Second
	lookahead           = 14 * 24 * time.Hour
)

type Sender interface {
	SendMessage(ctx context.Context, chatID int64, text, parseMode string, replyMarkup any) (messageID int64, err error)
}

type Clock interface {
	Now() time.Time
}

type realClock struct{}

func (realClock) Now() time.Time { return time.Now().UTC() }

type Scheduler struct {
	pool          *pgxpool.Pool
	sender        Sender
	clock         Clock
	interval      time.Duration
	publicBaseURL string
}

func NewScheduler(pool *pgxpool.Pool, sender Sender, publicBaseURL string) *Scheduler {
	return &Scheduler{
		pool:          pool,
		sender:        sender,
		clock:         realClock{},
		interval:      DefaultTickInterval,
		publicBaseURL: publicBaseURL,
	}
}

func (s *Scheduler) WithClock(c Clock) *Scheduler {
	if c != nil {
		s.clock = c
	}
	return s
}

func (s *Scheduler) WithInterval(d time.Duration) *Scheduler {
	if d > 0 {
		s.interval = d
	}
	return s
}

func (s *Scheduler) Run(ctx context.Context) {
	ticker := time.NewTicker(s.interval)
	defer ticker.Stop()
	s.Tick(ctx)
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.Tick(ctx)
		}
	}
}

type dueRow struct {
	ID                int64
	UserID            int64
	PetID             *int64
	AllPets           bool
	Title             string
	Notes             string
	RemindAt          time.Time
	Once              bool
	IntervalValue     *int
	IntervalUnit      *string
	NotifyBeforeValue *int
	NotifyBeforeUnit  *string
	LeadSentFor       *time.Time
	DueSentFor        *time.Time
	TgID              string
	Locale            string
	PetName           string
}

func (s *Scheduler) Tick(ctx context.Context) {
	if s.pool == nil {
		return
	}
	now := TruncateUTC(s.clock.Now())
	horizon := now.Add(lookahead)

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		log.Printf("reminders scheduler: begin: %v", err)
		return
	}
	defer tx.Rollback(ctx)

	rows, err := tx.Query(ctx, `
		SELECT r.id, r.user_id, r.pet_id, r.all_pets, r.title, r.notes, r.remind_at,
		       r.once, r.interval_value, r.interval_unit,
		       r.notify_before_value, r.notify_before_unit,
		       r.lead_sent_for, r.due_sent_for,
		       u.tg_id, u.locale, COALESCE(p.name, '')
		FROM reminders r
		JOIN users u ON u.id = r.user_id
		LEFT JOIN pets p ON p.id = r.pet_id
		WHERE r.status = 'active' AND r.remind_at <= $1
		ORDER BY r.remind_at, r.id
		FOR UPDATE OF r SKIP LOCKED
	`, horizon)
	if err != nil {
		log.Printf("reminders scheduler: query: %v", err)
		return
	}

	var items []dueRow
	for rows.Next() {
		var row dueRow
		if err := rows.Scan(
			&row.ID, &row.UserID, &row.PetID, &row.AllPets, &row.Title, &row.Notes, &row.RemindAt,
			&row.Once, &row.IntervalValue, &row.IntervalUnit,
			&row.NotifyBeforeValue, &row.NotifyBeforeUnit,
			&row.LeadSentFor, &row.DueSentFor,
			&row.TgID, &row.Locale, &row.PetName,
		); err != nil {
			rows.Close()
			log.Printf("reminders scheduler: scan: %v", err)
			return
		}
		items = append(items, row)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		log.Printf("reminders scheduler: rows: %v", err)
		return
	}

	for i := range items {
		if err := s.processOne(ctx, tx, now, &items[i]); err != nil {
			log.Printf("reminders scheduler: reminder %d: %v", items[i].ID, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		log.Printf("reminders scheduler: commit: %v", err)
	}
}

func (s *Scheduler) processOne(ctx context.Context, tx pgx.Tx, now time.Time, row *dueRow) error {
	sendLead := ShouldSendLead(now, row.RemindAt, row.NotifyBeforeValue, row.NotifyBeforeUnit, row.LeadSentFor)
	sendDue := ShouldSendDue(now, row.RemindAt, row.DueSentFor)
	if !sendLead && !sendDue {
		return nil
	}

	petLabel := strings.TrimSpace(row.PetName)
	if row.AllPets || (petLabel == "" && row.PetID == nil) {
		petLabel = AllPetsLabel(row.Locale)
	}

	chatID, chatOK := parseChatID(row.TgID)
	leadSentFor := row.LeadSentFor
	dueSentFor := row.DueSentFor
	var lastNotified *time.Time
	remindAt := row.RemindAt
	status := StatusActive
	var completedAt *time.Time

	persist := func() error {
		_, err := tx.Exec(ctx, `
			UPDATE reminders SET
				lead_sent_for = $2,
				due_sent_for = $3,
				last_notified_at = COALESCE($4, last_notified_at),
				remind_at = $5,
				status = $6,
				completed_at = $7,
				updated_at = NOW()
			WHERE id = $1
		`, row.ID, leadSentFor, dueSentFor, lastNotified, remindAt, status, completedAt)
		return err
	}

	if sendLead {
		if chatOK {
			msg := FormatNotification(row.Locale, KindLead, row.Title, petLabel, row.RemindAt, s.publicBaseURL)
			if _, err := s.send(ctx, chatID, msg, nil); err != nil {
				return err
			}
		}
		t := TruncateUTC(row.RemindAt)
		leadSentFor = &t
		lastNotified = &now
	}

	if sendDue {
		notifID, err := InsertDueNotification(ctx, tx, row.UserID, row.ID, row.Title, row.Notes, row.PetID, row.AllPets)
		if err != nil {
			return err
		}
		if chatOK {
			msg := FormatNotification(row.Locale, KindDue, row.Title, petLabel, row.RemindAt, s.publicBaseURL)
			msgID, sendErr := s.send(ctx, chatID, msg, ReadButtonMarkup(row.Locale, notifID))
			if sendErr != nil {
				_ = DeleteNotification(ctx, tx, notifID)
				if sendLead {
					_ = persist()
				}
				return sendErr
			}
			if err := SetNotificationTelegram(ctx, tx, notifID, chatID, msgID); err != nil {
				return err
			}
		}
		t := TruncateUTC(row.RemindAt)
		dueSentFor = &t
		lastNotified = &now

		if row.Once || row.IntervalValue == nil || row.IntervalUnit == nil || *row.IntervalValue < 1 || !ValidIntervalUnit(*row.IntervalUnit) {
			status = StatusCompleted
			completedAt = &now
		} else {
			remindAt = AdvanceUntilFuture(row.RemindAt, *row.IntervalValue, *row.IntervalUnit, now)
			leadSentFor = nil
		}
	}

	return persist()
}

func (s *Scheduler) send(ctx context.Context, chatID int64, text string, replyMarkup any) (int64, error) {
	if s.sender == nil || chatID == 0 {
		return 0, nil
	}
	return s.sender.SendMessage(ctx, chatID, text, "HTML", replyMarkup)
}

func parseChatID(tgID string) (int64, bool) {
	id, err := strconv.ParseInt(strings.TrimSpace(tgID), 10, 64)
	if err != nil || id == 0 {
		return 0, false
	}
	return id, true
}
