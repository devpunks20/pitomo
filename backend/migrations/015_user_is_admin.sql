-- +goose Up
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN users.is_admin IS 'When true, grants access to /admin/api CMS endpoints.';

-- +goose Down
ALTER TABLE users DROP COLUMN IF EXISTS is_admin;
