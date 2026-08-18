package models

import (
	"encoding/json"
	"time"
)

type User struct {
	ID        int64      `json:"id"`
	TgID      string     `json:"tg_id"`
	Username  string     `json:"username"`
	FirstName string     `json:"first_name"`
	LastName  string     `json:"last_name"`
	PhotoURL  string     `json:"photo_url"`
	Email     string     `json:"email,omitempty"`
	BirthDate *time.Time `json:"birth_date,omitempty"`
	Locale    string     `json:"locale"`
	IsAdmin   bool       `json:"is_admin"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
}

type Pet struct {
	ID             int64         `json:"id"`
	UserID         int64         `json:"user_id"`
	Name           string        `json:"name"`
	Species        string        `json:"species"`
	Breed          string        `json:"breed"`
	BirthDate      *time.Time    `json:"birth_date,omitempty"`
	Microchip      string        `json:"microchip"`
	Notes          string        `json:"notes"`
	Sex            string        `json:"sex,omitempty"`
	Color          string        `json:"color,omitempty"`
	WeightKg       *float64      `json:"weight_kg,omitempty"`
	Tattoo         string        `json:"tattoo,omitempty"`
	PassportNumber string        `json:"passport_number,omitempty"`
	PhotoPath      string        `json:"-"`
	PhotoURL       string        `json:"photo_url,omitempty"`
	Sterilized     bool          `json:"sterilized"`
	AgeYears       *int          `json:"age_years,omitempty"`
	CreatedAt      time.Time     `json:"created_at"`
	UpdatedAt      time.Time     `json:"updated_at"`
	Vaccinations   []Vaccination `json:"vaccinations,omitempty"`
	Treatments     []Treatment   `json:"treatments,omitempty"`
	Operations     []Operation   `json:"operations,omitempty"`
}

type PetSummary struct {
	ID        int64      `json:"id"`
	Name      string     `json:"name"`
	Species   string     `json:"species"`
	Breed     string     `json:"breed"`
	BirthDate *time.Time `json:"birth_date,omitempty"`
	PhotoURL  string     `json:"photo_url,omitempty"`
	AgeYears  *int       `json:"age_years,omitempty"`
}

type Vaccination struct {
	ID             int64      `json:"id,omitempty"`
	PetID          int64      `json:"pet_id,omitempty"`
	VaccineName    string     `json:"vaccine_name"`
	ProductName    string     `json:"product_name,omitempty"`
	BatchNumber    string     `json:"batch_number,omitempty"`
	AdministeredAt *time.Time `json:"administered_at,omitempty"`
	NextDueAt      *time.Time `json:"next_due_at,omitempty"`
	Veterinarian   string     `json:"veterinarian,omitempty"`
	Dose           string     `json:"dose,omitempty"`
	Notes          string     `json:"notes,omitempty"`
	CreatedAt      time.Time  `json:"created_at,omitempty"`
}

type Treatment struct {
	ID              int64      `json:"id,omitempty"`
	PetID           int64      `json:"pet_id,omitempty"`
	ProductName     string     `json:"product_name"`
	ActiveSubstance string     `json:"active_substance,omitempty"`
	Dose            string     `json:"dose,omitempty"`
	AdministeredAt  *time.Time `json:"administered_at,omitempty"`
	NextDueAt       *time.Time `json:"next_due_at,omitempty"`
	Veterinarian    string     `json:"veterinarian,omitempty"`
	TreatmentType   string     `json:"treatment_type,omitempty"`
	TreatmentName   string     `json:"treatment_name,omitempty"`
	Notes           string     `json:"notes,omitempty"`
	CreatedAt       time.Time  `json:"created_at,omitempty"`
}

type Operation struct {
	ID            int64      `json:"id,omitempty"`
	PetID         int64      `json:"pet_id,omitempty"`
	Name          string     `json:"name"`
	OperationDate *time.Time `json:"operation_date,omitempty"`
	Clinic        string     `json:"clinic,omitempty"`
	Notes         string     `json:"notes,omitempty"`
	CreatedAt     time.Time  `json:"created_at,omitempty"`
}

type Reminder struct {
	ID                int64      `json:"id"`
	UserID            int64      `json:"user_id"`
	PetID             *int64     `json:"pet_id"`
	AllPets           bool       `json:"all_pets"`
	PetName           string     `json:"pet_name,omitempty"`
	PetNames          []string   `json:"pet_names"`
	Type              string     `json:"type"`
	Title             string     `json:"title"`
	Notes             string     `json:"notes"`
	RemindAt          time.Time  `json:"remind_at"`
	RemindAtMSK       string     `json:"remind_at_msk"`
	Once              bool       `json:"once"`
	IntervalValue     *int       `json:"interval_value"`
	IntervalUnit      *string    `json:"interval_unit"`
	NotifyBeforeValue *int       `json:"notify_before_value"`
	NotifyBeforeUnit  *string    `json:"notify_before_unit"`
	Status            string     `json:"status"`
	LastNotifiedAt    *time.Time `json:"last_notified_at"`
	CompletedAt       *time.Time `json:"completed_at"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

type ReminderSuggestion struct {
	Type       string `json:"type"`
	PetID      int64  `json:"pet_id"`
	PetName    string `json:"pet_name"`
	Title      string `json:"title"`
	Source     string `json:"source"`
	SourceDate string `json:"source_date,omitempty"`
}

// ReminderNotification is a fired due reminder kept until the user reads it.
// Upcoming (not yet fired) reminders are never represented here.
type ReminderNotification struct {
	ID         int64      `json:"id"`
	ReminderID *int64     `json:"reminder_id"`
	Kind       string     `json:"kind"`
	Title      string     `json:"title"`
	Body       string     `json:"body"`
	PetID      *int64     `json:"pet_id"`
	AllPets    bool       `json:"all_pets"`
	PetName    string     `json:"pet_name,omitempty"`
	PetNames   []string   `json:"pet_names"`
	FiredAt    time.Time  `json:"fired_at"`
	ReadAt     *time.Time `json:"read_at"`
	CreatedAt  time.Time  `json:"created_at"`
}

type PassportScan struct {
	ID           string          `json:"id"`
	UserID       int64           `json:"user_id"`
	PetID        *int64          `json:"pet_id,omitempty"`
	Status       string          `json:"status"`
	FilePath     string          `json:"file_path,omitempty"`
	WorkerID     string          `json:"worker_id,omitempty"`
	ErrorMessage string          `json:"error_message,omitempty"`
	OCRResult    json.RawMessage `json:"ocr_result,omitempty"`
	CreatedAt    time.Time       `json:"created_at"`
	UpdatedAt    time.Time       `json:"updated_at"`
	StartedAt    *time.Time      `json:"started_at,omitempty"`
	CompletedAt  *time.Time      `json:"completed_at,omitempty"`
}

type TokenPair struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresIn    int    `json:"expires_in"`
}

type StartLoginResponse struct {
	Token    string `json:"token"`
	Deeplink string `json:"deeplink"`
}

type PollLoginResponse struct {
	Status       string `json:"status"`
	AccessToken  string `json:"access_token,omitempty"`
	RefreshToken string `json:"refresh_token,omitempty"`
	ExpiresIn    int    `json:"expires_in,omitempty"`
	User         *User  `json:"user,omitempty"`
}

func ComputeAgeYears(birthDate *time.Time) *int {
	if birthDate == nil {
		return nil
	}
	now := time.Now()
	years := now.Year() - birthDate.Year()
	if now.YearDay() < birthDate.YearDay() {
		years--
	}
	if years < 0 {
		years = 0
	}
	return &years
}
