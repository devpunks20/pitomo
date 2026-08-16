-- +goose Up
ALTER TABLE passport_scans ADD COLUMN IF NOT EXISTS ocr_result JSONB NOT NULL DEFAULT '{}';

-- +goose Down
ALTER TABLE passport_scans DROP COLUMN IF EXISTS ocr_result;
