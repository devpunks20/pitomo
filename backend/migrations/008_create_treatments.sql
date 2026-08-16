-- +goose Up
CREATE TABLE IF NOT EXISTS treatments (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
    scan_id UUID NULL REFERENCES passport_scans(id) ON DELETE SET NULL,
    treatment_name TEXT NOT NULL DEFAULT '',
    administered_at DATE NULL,
    product_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_treatments_pet_id ON treatments(pet_id);

-- +goose Down
DROP TABLE IF EXISTS treatments;
