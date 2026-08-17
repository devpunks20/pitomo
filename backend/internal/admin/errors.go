package admin

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5/pgconn"
)

type ErrorBody struct {
	Detail string `json:"detail"`
	Code   string `json:"code,omitempty"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, code, detail string) {
	writeJSON(w, status, ErrorBody{Detail: detail, Code: code})
}

func writeDetail(w http.ResponseWriter, status int, detail string) {
	writeError(w, status, "", detail)
}

type validationError struct {
	msg string
}

func (e *validationError) Error() string { return e.msg }

func newValidationError(msg string) error {
	return &validationError{msg: msg}
}

func isValidationError(err error) bool {
	var ve *validationError
	return errors.As(err, &ve)
}

func isPGInvalidInput(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "22P02"
}

func writeQueryError(w http.ResponseWriter, err error) {
	if isValidationError(err) {
		writeError(w, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	if isPGInvalidInput(err) {
		writeError(w, http.StatusBadRequest, "validation_error", "invalid id")
		return
	}
	writeDetail(w, http.StatusInternalServerError, err.Error())
}
