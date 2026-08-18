-- +goose Up
CREATE TABLE IF NOT EXISTS reminder_notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reminder_id BIGINT NULL REFERENCES reminders(id) ON DELETE SET NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    pet_id BIGINT NULL,
    all_pets BOOLEAN NOT NULL DEFAULT FALSE,
    fired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at TIMESTAMPTZ NULL,
    telegram_chat_id BIGINT NULL,
    telegram_message_id BIGINT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT reminder_notifications_kind_check CHECK (kind IN ('due'))
);

CREATE INDEX IF NOT EXISTS idx_reminder_notifications_user_read_fired
    ON reminder_notifications (user_id, read_at, fired_at DESC);

CREATE INDEX IF NOT EXISTS idx_reminder_notifications_reminder_id
    ON reminder_notifications (reminder_id);

-- +goose Down
DROP TABLE IF EXISTS reminder_notifications;
