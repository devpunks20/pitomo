-- +goose Up
CREATE TABLE IF NOT EXISTS passport_scans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pet_id BIGINT NULL REFERENCES pets(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    file_path TEXT NOT NULL DEFAULT '',
    worker_id TEXT NOT NULL DEFAULT '',
    error_message TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ NULL,
    completed_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_passport_scans_status ON passport_scans(status);
CREATE INDEX IF NOT EXISTS idx_passport_scans_user_id ON passport_scans(user_id);

-- +goose Down
DROP TABLE IF EXISTS passport_scans;
