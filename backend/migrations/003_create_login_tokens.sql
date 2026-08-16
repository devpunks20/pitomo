-- +goose Up
CREATE TABLE IF NOT EXISTS login_tokens (
    token TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'pending',
    user_id BIGINT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_login_tokens_expires_at ON login_tokens(expires_at);

-- +goose Down
DROP TABLE IF EXISTS login_tokens;
