package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"

	"github.com/go-rshok/pitomo/backend/internal/config"
	"github.com/go-rshok/pitomo/backend/internal/models"
)

var validLocales = map[string]bool{"ru": true, "en": true, "kk": true, "zh": true}

type Service struct {
	pool   *pgxpool.Pool
	cfg    *config.Config
	tokens *TokenService
}

func NewService(pool *pgxpool.Pool, cfg *config.Config) *Service {
	return &Service{
		pool:   pool,
		cfg:    cfg,
		tokens: NewTokenService(cfg),
	}
}

func (s *Service) StartLogin(ctx context.Context) (*models.StartLoginResponse, error) {
	token := randomToken(32)
	expires := time.Now().Add(10 * time.Minute)
	_, err := s.pool.Exec(ctx,
		`INSERT INTO login_tokens (token, status, expires_at) VALUES ($1, 'pending', $2)`,
		token, expires,
	)
	if err != nil {
		return nil, err
	}
	bot := strings.TrimPrefix(s.cfg.TelegramBotUsername, "@")
	deeplink := fmt.Sprintf("https://t.me/%s?start=%s", bot, token)
	return &models.StartLoginResponse{Token: token, Deeplink: deeplink}, nil
}

func (s *Service) PollLogin(ctx context.Context, token string) (*models.PollLoginResponse, error) {
	var status string
	var userID *int64
	err := s.pool.QueryRow(ctx,
		`SELECT status, user_id FROM login_tokens WHERE token = $1 AND expires_at > NOW()`,
		token,
	).Scan(&status, &userID)
	if err != nil {
		return &models.PollLoginResponse{Status: "expired"}, nil
	}
	if status != "confirmed" || userID == nil {
		return &models.PollLoginResponse{Status: status}, nil
	}
	user, err := s.getUserByID(ctx, *userID)
	if err != nil {
		return nil, err
	}
	pair, err := s.tokens.Issue(ctx, s.pool, user.ID, "telegram", "")
	if err != nil {
		return nil, err
	}
	return &models.PollLoginResponse{
		Status:       "confirmed",
		AccessToken:  pair.AccessToken,
		RefreshToken: pair.RefreshToken,
		ExpiresIn:    pair.ExpiresIn,
		User:         user,
	}, nil
}

func (s *Service) LabConfirm(ctx context.Context, token string, tgID int64, firstName, lastName, username string) error {
	user, err := s.upsertTelegramUser(ctx, fmt.Sprintf("%d", tgID), firstName, lastName, username, "")
	if err != nil {
		return err
	}
	_, err = s.pool.Exec(ctx,
		`UPDATE login_tokens SET status = 'confirmed', user_id = $2 WHERE token = $1`,
		token, user.ID,
	)
	return err
}

func (s *Service) ConfirmFromTelegram(ctx context.Context, token string, tgID, firstName, lastName, username, photoURL string) error {
	user, err := s.upsertTelegramUser(ctx, tgID, firstName, lastName, username, photoURL)
	if err != nil {
		return err
	}
	res, err := s.pool.Exec(ctx,
		`UPDATE login_tokens SET status = 'confirmed', user_id = $2
		 WHERE token = $1 AND status = 'pending' AND expires_at > NOW()`,
		token, user.ID,
	)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return errors.New("login token not found or expired")
	}
	return nil
}

func (s *Service) Refresh(ctx context.Context, refreshToken string) (*models.TokenPair, error) {
	hash := hashToken(refreshToken)
	var userID int64
	var sessionID string
	err := s.pool.QueryRow(ctx,
		`SELECT user_id, session_id FROM user_sessions
		 WHERE refresh_token_hash = $1 AND is_active = TRUE AND expires_at > NOW()`,
		hash,
	).Scan(&userID, &sessionID)
	if err != nil {
		return nil, errors.New("invalid refresh token")
	}
	return s.tokens.Issue(ctx, s.pool, userID, "telegram", sessionID)
}

func (s *Service) Tokens() *TokenService {
	return s.tokens
}

type UpdateProfileInput struct {
	FirstName  *string
	LastName   *string
	Email      *string
	BirthDate  *time.Time
	ClearBirth bool
	Locale     *string
}

func (s *Service) UpdateProfile(ctx context.Context, userID int64, in UpdateProfileInput) (*models.User, error) {
	if in.Locale != nil {
		locale := *in.Locale
		if locale == "" {
			locale = "ru"
		}
		if !validLocales[locale] {
			return nil, errors.New("invalid locale")
		}
		in.Locale = &locale
	}
	var u models.User
	err := s.pool.QueryRow(ctx, `
		UPDATE users SET
			first_name = COALESCE($2, first_name),
			last_name = COALESCE($3, last_name),
			email = COALESCE($4, email),
			birth_date = CASE
				WHEN $5 THEN NULL
				WHEN $6::date IS NOT NULL THEN $6
				ELSE birth_date
			END,
			locale = COALESCE($7, locale),
			updated_at = NOW()
		WHERE id = $1
		RETURNING id, tg_id, username, first_name, last_name, photo_url, email, birth_date, locale, is_admin, created_at, updated_at
	`, userID, in.FirstName, in.LastName, in.Email, in.ClearBirth, in.BirthDate, in.Locale).Scan(
		&u.ID, &u.TgID, &u.Username, &u.FirstName, &u.LastName, &u.PhotoURL,
		&u.Email, &u.BirthDate, &u.Locale, &u.IsAdmin, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (s *Service) upsertTelegramUser(ctx context.Context, tgID, firstName, lastName, username, photoURL string) (*models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `
		INSERT INTO users (tg_id, username, first_name, last_name, photo_url)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT (tg_id) DO UPDATE SET
			username = EXCLUDED.username,
			first_name = EXCLUDED.first_name,
			last_name = EXCLUDED.last_name,
			photo_url = CASE WHEN EXCLUDED.photo_url <> '' THEN EXCLUDED.photo_url ELSE users.photo_url END,
			updated_at = NOW()
		RETURNING id, tg_id, username, first_name, last_name, photo_url, email, birth_date, locale, is_admin, created_at, updated_at
	`, tgID, username, firstName, lastName, photoURL).Scan(
		&u.ID, &u.TgID, &u.Username, &u.FirstName, &u.LastName, &u.PhotoURL,
		&u.Email, &u.BirthDate, &u.Locale, &u.IsAdmin, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	if u.Locale == "" {
		u.Locale = "ru"
	}
	return &u, nil
}

func (s *Service) GetUserByID(ctx context.Context, id int64) (*models.User, error) {
	return s.getUserByID(ctx, id)
}

func (s *Service) getUserByID(ctx context.Context, id int64) (*models.User, error) {
	var u models.User
	err := s.pool.QueryRow(ctx, `
		SELECT id, tg_id, username, first_name, last_name, photo_url, email, birth_date, locale, is_admin, created_at, updated_at
		FROM users WHERE id = $1
	`, id).Scan(
		&u.ID, &u.TgID, &u.Username, &u.FirstName, &u.LastName, &u.PhotoURL,
		&u.Email, &u.BirthDate, &u.Locale, &u.IsAdmin, &u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	if u.Locale == "" {
		u.Locale = "ru"
	}
	return &u, nil
}

type TokenService struct {
	cfg *config.Config
}

func NewTokenService(cfg *config.Config) *TokenService {
	return &TokenService{cfg: cfg}
}

func (t *TokenService) Issue(ctx context.Context, pool *pgxpool.Pool, userID int64, method, existingSession string) (*models.TokenPair, error) {
	sessionID := existingSession
	if sessionID == "" {
		sessionID = uuid.NewString()
	}
	refreshRaw := randomToken(48)
	refreshHash := hashToken(refreshRaw)
	expires := time.Now().Add(time.Duration(t.cfg.JWTRefreshTTLHours) * time.Hour)

	if existingSession != "" {
		_, err := pool.Exec(ctx,
			`UPDATE user_sessions SET refresh_token_hash = $1, expires_at = $2 WHERE session_id = $3`,
			refreshHash, expires, sessionID,
		)
		if err != nil {
			return nil, err
		}
	} else {
		_, err := pool.Exec(ctx, `
			INSERT INTO user_sessions (user_id, session_id, refresh_token_hash, login_method, expires_at)
			VALUES ($1, $2, $3, $4, $5)
		`, userID, sessionID, refreshHash, method, expires)
		if err != nil {
			return nil, err
		}
	}

	accessTTL := time.Duration(t.cfg.JWTAccessTTLMinutes) * time.Minute
	access, err := t.sign(userID, sessionID, "access", accessTTL)
	if err != nil {
		return nil, err
	}

	return &models.TokenPair{
		AccessToken:  access,
		RefreshToken: refreshRaw,
		ExpiresIn:    int(accessTTL.Seconds()),
	}, nil
}

func (t *TokenService) sign(userID int64, sessionID, typ string, ttl time.Duration) (string, error) {
	claims := jwt.MapClaims{
		"sub": userID,
		"sid": sessionID,
		"typ": typ,
		"exp": time.Now().Add(ttl).Unix(),
		"iat": time.Now().Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(t.cfg.JWTSecret))
}

func (t *TokenService) Parse(tokenStr, expectedTyp string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenStr, func(token *jwt.Token) (interface{}, error) {
		return []byte(t.cfg.JWTSecret), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("invalid token")
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok || claims["typ"] != expectedTyp {
		return nil, errors.New("invalid token type")
	}
	return claims, nil
}

func hashToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func randomToken(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func HashPassword(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(b), err
}
