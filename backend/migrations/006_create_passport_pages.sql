-- +goose Up
CREATE TABLE IF NOT EXISTS passport_pages (
    id BIGSERIAL PRIMARY KEY,
    scan_id UUID NOT NULL REFERENCES passport_scans(id) ON DELETE CASCADE,
    page_number INT NOT NULL DEFAULT 1,
    file_path TEXT NOT NULL DEFAULT '',
    ocr_text TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_passport_pages_scan_id ON passport_pages(scan_id);

-- +goose Down
DROP TABLE IF EXISTS passport_pages;
