-- +goose Up
CREATE TABLE IF NOT EXISTS operations (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT '',
    operation_date DATE NULL,
    clinic TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operations_pet_id ON operations(pet_id);

-- +goose Down
DROP TABLE IF EXISTS operations;
