-- +goose Up
CREATE TABLE IF NOT EXISTS reminders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pet_id BIGINT NULL REFERENCES pets(id) ON DELETE CASCADE,
    all_pets BOOLEAN NOT NULL DEFAULT FALSE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    remind_at TIMESTAMPTZ NOT NULL,
    once BOOLEAN NOT NULL DEFAULT TRUE,
    interval_value INT NULL,
    interval_unit TEXT NULL,
    notify_before_value INT NULL,
    notify_before_unit TEXT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    lead_sent_for TIMESTAMPTZ NULL,
    due_sent_for TIMESTAMPTZ NULL,
    last_notified_at TIMESTAMPTZ NULL,
    completed_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT reminders_status_check CHECK (status IN ('active', 'completed')),
    CONSTRAINT reminders_type_check CHECK (type IN (
        'vaccination', 'deworming', 'ectoparasite', 'vet',
        'food', 'grooming', 'medication', 'custom'
    )),
    CONSTRAINT reminders_interval_unit_check CHECK (
        interval_unit IS NULL OR interval_unit IN ('minute', 'hour', 'day', 'month')
    ),
    CONSTRAINT reminders_notify_before_unit_check CHECK (
        notify_before_unit IS NULL OR notify_before_unit IN ('minute', 'hour', 'day')
    ),
    CONSTRAINT reminders_all_pets_or_pet_check CHECK (all_pets = TRUE OR pet_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_status_remind_at
    ON reminders (user_id, status, remind_at);

CREATE INDEX IF NOT EXISTS idx_reminders_status_remind_at
    ON reminders (status, remind_at);

-- +goose Down
DROP TABLE IF EXISTS reminders;
