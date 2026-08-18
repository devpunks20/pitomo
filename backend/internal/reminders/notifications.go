package reminders

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotificationNotFound = errors.New("reminder notification not found")

const (
	NotificationStatusUnread = "unread"
	NotificationStatusRead   = "read"
	NotificationStatusAll    = "all"

	CallbackMarked      = "marked"
	CallbackAlreadyRead = "already_read"
	CallbackNotFound    = "not_found"

	notificationSelectCols = `
	id, user_id, reminder_id, kind, title, body, pet_id, all_pets,
	fired_at, read_at, telegram_chat_id, telegram_message_id, created_at
`
)

type Notification struct {
	ID                int64
	UserID            int64
	ReminderID        *int64
	Kind              string
	Title             string
	Body              string
	PetID             *int64
	AllPets           bool
	FiredAt           time.Time
	ReadAt            *time.Time
	TelegramChatID    *int64
	TelegramMessageID *int64
	CreatedAt         time.Time
}

type TelegramCallbackResult struct {
	Status    string
	Locale    string
	ChatID    int64
	MessageID int64
}

func notificationScanDest(n *Notification) []any {
	return []any{
		&n.ID, &n.UserID, &n.ReminderID, &n.Kind, &n.Title, &n.Body, &n.PetID, &n.AllPets,
		&n.FiredAt, &n.ReadAt, &n.TelegramChatID, &n.TelegramMessageID, &n.CreatedAt,
	}
}

func InsertDueNotification(ctx context.Context, tx pgx.Tx, userID, reminderID int64, title, body string, petID *int64, allPets bool) (int64, error) {
	var id int64
	err := tx.QueryRow(ctx, `
		INSERT INTO reminder_notifications (
			user_id, reminder_id, kind, title, body, pet_id, all_pets, fired_at
		) VALUES ($1,$2,'due',$3,$4,$5,$6,NOW())
		RETURNING id
	`, userID, reminderID, title, body, petID, allPets).Scan(&id)
	return id, err
}

func SetNotificationTelegram(ctx context.Context, tx pgx.Tx, id, chatID, messageID int64) error {
	_, err := tx.Exec(ctx, `
		UPDATE reminder_notifications
		SET telegram_chat_id = $2,
		    telegram_message_id = CASE WHEN $3 > 0 THEN $3 ELSE telegram_message_id END
		WHERE id = $1
	`, id, chatID, messageID)
	return err
}

func DeleteNotification(ctx context.Context, tx pgx.Tx, id int64) error {
	_, err := tx.Exec(ctx, `DELETE FROM reminder_notifications WHERE id = $1`, id)
	return err
}

func ValidNotificationStatus(status string) bool {
	switch status {
	case NotificationStatusUnread, NotificationStatusRead, NotificationStatusAll:
		return true
	default:
		return false
	}
}

func ListUserNotifications(ctx context.Context, pool *pgxpool.Pool, userID int64, status string) ([]Notification, error) {
	q := `SELECT ` + notificationSelectCols + ` FROM reminder_notifications WHERE user_id = $1`
	args := []any{userID}
	switch status {
	case NotificationStatusUnread:
		q += ` AND read_at IS NULL`
	case NotificationStatusRead:
		q += ` AND read_at IS NOT NULL`
	}
	q += ` ORDER BY fired_at DESC, id DESC`

	rows, err := pool.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]Notification, 0)
	for rows.Next() {
		var n Notification
		if err := rows.Scan(notificationScanDest(&n)...); err != nil {
			return nil, err
		}
		items = append(items, n)
	}
	return items, rows.Err()
}

func MarkUserNotificationRead(ctx context.Context, pool *pgxpool.Pool, userID, id int64) (*Notification, error) {
	var n Notification
	err := pool.QueryRow(ctx, `
		UPDATE reminder_notifications
		SET read_at = COALESCE(read_at, NOW())
		WHERE id = $1 AND user_id = $2 AND kind = 'due'
		RETURNING `+notificationSelectCols,
		id, userID,
	).Scan(notificationScanDest(&n)...)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotificationNotFound
		}
		return nil, err
	}
	return &n, nil
}

func DeleteUserNotification(ctx context.Context, pool *pgxpool.Pool, userID, id int64) error {
	res, err := pool.Exec(ctx, `
		DELETE FROM reminder_notifications WHERE id = $1 AND user_id = $2
	`, id, userID)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return ErrNotificationNotFound
	}
	return nil
}

func HandleTelegramReadCallback(ctx context.Context, pool *pgxpool.Pool, tgID string, notificationID int64) (TelegramCallbackResult, error) {
	res := TelegramCallbackResult{Status: CallbackNotFound, Locale: "ru"}
	tgID = strings.TrimSpace(tgID)
	if pool == nil || tgID == "" || notificationID <= 0 {
		return res, nil
	}

	var userID int64
	var locale string
	err := pool.QueryRow(ctx, `SELECT id, locale FROM users WHERE tg_id = $1`, tgID).Scan(&userID, &locale)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return res, nil
		}
		return res, err
	}
	res.Locale = locale

	var n Notification
	err = pool.QueryRow(ctx, `
		SELECT `+notificationSelectCols+`
		FROM reminder_notifications
		WHERE id = $1 AND user_id = $2
	`, notificationID, userID).Scan(notificationScanDest(&n)...)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return res, nil
		}
		return res, err
	}
	if n.Kind != KindDue {
		return res, nil
	}
	if n.TelegramChatID != nil {
		res.ChatID = *n.TelegramChatID
	}
	if n.TelegramMessageID != nil {
		res.MessageID = *n.TelegramMessageID
	}

	if n.ReadAt != nil {
		res.Status = CallbackAlreadyRead
		return res, nil
	}

	_, err = pool.Exec(ctx, `
		UPDATE reminder_notifications
		SET read_at = NOW()
		WHERE id = $1 AND user_id = $2 AND read_at IS NULL
	`, notificationID, userID)
	if err != nil {
		return res, err
	}
	res.Status = CallbackMarked
	return res, nil
}
