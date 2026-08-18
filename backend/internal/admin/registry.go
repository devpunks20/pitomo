package admin

import (
	"net/http"
)

type FieldSpec struct {
	Name           string  `json:"name"`
	Label          string  `json:"label"`
	Column         string  `json:"column,omitempty"`
	Type           string  `json:"type"`
	Filterable     bool    `json:"filterable,omitempty"`
	Searchable     bool    `json:"searchable,omitempty"`
	ReadOnly       bool    `json:"read_only,omitempty"`
	ReadOnlyCreate bool    `json:"read_only_create,omitempty"`
	ReadOnlyUpdate bool    `json:"read_only_update,omitempty"`
	ListDefault    bool    `json:"list_default,omitempty"`
	LinkResource   *string `json:"link_resource,omitempty"`
	Section        *string `json:"section,omitempty"`
	Widget         *string `json:"widget,omitempty"`
}

type ResourceMeta struct {
	Name       string      `json:"name"`
	Label      string      `json:"label"`
	ReadOnly   bool        `json:"read_only,omitempty"`
	SoftDelete bool        `json:"soft_delete,omitempty"`
	Fields     []FieldSpec `json:"fields"`
	Ordering   []string    `json:"ordering,omitempty"`
}

type MetaResponse struct {
	Resources []ResourceMeta `json:"resources"`
}

type ResourceDef struct {
	Meta         ResourceMeta
	Table        string
	PKColumn     string
	PKType       string
	Writable     map[string]bool
	CreateFields map[string]bool
}

func strPtr(s string) *string { return &s }

func field(name, label, column, typ string, opts ...func(*FieldSpec)) FieldSpec {
	f := FieldSpec{Name: name, Label: label, Column: column, Type: typ}
	for _, o := range opts {
		o(&f)
	}
	if f.Column == "" {
		f.Column = column
	}
	return f
}

func withFilterable(f *FieldSpec)     { f.Filterable = true }
func withSearchable(f *FieldSpec)     { f.Searchable = true }
func withReadOnly(f *FieldSpec)       { f.ReadOnly = true }
func withReadOnlyCreate(f *FieldSpec) { f.ReadOnlyCreate = true }
func withReadOnlyUpdate(f *FieldSpec) { f.ReadOnlyUpdate = true }
func withListDefault(f *FieldSpec)    { f.ListDefault = true }
func withLink(res string) func(*FieldSpec) {
	return func(f *FieldSpec) { f.LinkResource = strPtr(res) }
}
func withSection(s string) func(*FieldSpec) {
	return func(f *FieldSpec) { f.Section = strPtr(s) }
}
func withWidget(w string) func(*FieldSpec) {
	return func(f *FieldSpec) { f.Widget = strPtr(w) }
}

const linkSelf = "<self>"

func buildResources() []ResourceDef {
	return []ResourceDef{
		usersResource(),
		userSessionsResource(),
		loginTokensResource(),
		petsResource(),
		passportScansResource(),
		passportPagesResource(),
		vaccinationsResource(),
		treatmentsResource(),
		operationsResource(),
		remindersResource(),
	}
}

func usersResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf), withSection("Основное")),
		field("tg_id", "Telegram ID", "tg_id", "string", withFilterable, withSearchable, withReadOnly, withListDefault, withWidget("copy"), withSection("Основное")),
		field("username", "Username", "username", "string", withFilterable, withSearchable, withListDefault, withSection("Основное")),
		field("first_name", "Имя", "first_name", "string", withSearchable, withListDefault, withSection("Основное")),
		field("last_name", "Фамилия", "last_name", "string", withSearchable, withListDefault, withSection("Основное")),
		field("photo_url", "Фото URL", "photo_url", "string", withReadOnly, withWidget("url"), withSection("Основное")),
		field("email", "Email", "email", "string", withFilterable, withSearchable, withSection("Контакты")),
		field("birth_date", "Дата рождения", "birth_date", "date", withSection("Контакты")),
		field("locale", "Язык", "locale", "string", withFilterable, withListDefault, withSection("Контакты")),
		field("is_admin", "Админ", "is_admin", "bool", withFilterable, withListDefault, withSection("Доступ")),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault, withSection("Система")),
		field("updated_at", "Обновлён", "updated_at", "datetime", withReadOnly, withSection("Система")),
	}
	writable := map[string]bool{
		"username": true, "first_name": true, "last_name": true,
		"email": true, "birth_date": true, "locale": true, "is_admin": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "users", Label: "Пользователи",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "users", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: map[string]bool{},
	}
}

func userSessionsResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("user_id", "ID пользователя", "user_id", "number", withFilterable, withListDefault, withLink("users")),
		field("session_id", "Сессия", "session_id", "string", withFilterable, withSearchable, withReadOnly, withListDefault, withWidget("copy")),
		field("login_method", "Метод", "login_method", "string", withFilterable, withReadOnly),
		field("ip_address", "IP", "ip_address", "string", withFilterable, withReadOnly),
		field("is_active", "Активна", "is_active", "bool", withFilterable, withListDefault),
		field("created_at", "Создана", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
		field("expires_at", "Истекает", "expires_at", "datetime", withFilterable, withListDefault, withReadOnly),
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "user_sessions", Label: "Сессии",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "user_sessions", PKColumn: "id", PKType: "int64",
		Writable:     map[string]bool{"is_active": true},
		CreateFields: map[string]bool{},
	}
}

func loginTokensResource() ResourceDef {
	fields := []FieldSpec{
		field("token", "Токен", "token", "string", withFilterable, withSearchable, withReadOnly, withListDefault, withLink(linkSelf), withWidget("copy")),
		field("status", "Статус", "status", "string", withFilterable, withListDefault),
		field("user_id", "ID пользователя", "user_id", "number", withFilterable, withLink("users")),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
		field("expires_at", "Истекает", "expires_at", "datetime", withFilterable, withListDefault),
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "login_tokens", Label: "Токены входа",
			ReadOnly: true, Fields: fields, Ordering: []string{"-created_at", "token"},
		},
		Table: "login_tokens", PKColumn: "token", PKType: "string",
		Writable: map[string]bool{}, CreateFields: map[string]bool{},
	}
}

func petsResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("user_id", "ID пользователя", "user_id", "number", withFilterable, withListDefault, withLink("users")),
		field("name", "Кличка", "name", "string", withFilterable, withSearchable, withListDefault),
		field("species", "Вид", "species", "string", withFilterable, withSearchable, withListDefault),
		field("breed", "Порода", "breed", "string", withFilterable, withSearchable),
		field("birth_date", "Дата рождения", "birth_date", "date", withFilterable),
		field("microchip", "Чип", "microchip", "string", withFilterable, withSearchable, withWidget("copy")),
		field("sex", "Пол", "sex", "string", withFilterable),
		field("color", "Окрас", "color", "string", withFilterable),
		field("weight_kg", "Вес (кг)", "weight_kg", "number", withFilterable),
		field("tattoo", "Клеймо", "tattoo", "string", withFilterable),
		field("passport_number", "№ паспорта", "passport_number", "string", withFilterable, withSearchable),
		field("photo_path", "Фото (path)", "photo_path", "string", withReadOnly, withWidget("copy")),
		field("sterilized", "Стерилизация", "sterilized", "bool", withFilterable, withListDefault),
		field("notes", "Заметки", "notes", "text", withSearchable),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
		field("updated_at", "Обновлён", "updated_at", "datetime", withReadOnly),
	}
	writable := map[string]bool{
		"user_id": true, "name": true, "species": true, "breed": true, "birth_date": true,
		"microchip": true, "sex": true, "color": true, "weight_kg": true, "tattoo": true,
		"passport_number": true, "sterilized": true, "notes": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "pets", Label: "Питомцы",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "pets", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: writable,
	}
}

func passportScansResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "string", withFilterable, withReadOnly, withListDefault, withLink(linkSelf), withWidget("copy")),
		field("user_id", "ID пользователя", "user_id", "number", withFilterable, withListDefault, withLink("users")),
		field("pet_id", "ID питомца", "pet_id", "number", withFilterable, withLink("pets")),
		field("status", "Статус", "status", "string", withFilterable, withListDefault),
		field("file_path", "Файл", "file_path", "string", withReadOnly, withWidget("copy")),
		field("worker_id", "ID воркера", "worker_id", "string", withFilterable),
		field("error_message", "Ошибка", "error_message", "text"),
		field("ocr_result", "OCR JSON", "ocr_result", "json", withWidget("json_viewer")),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
		field("updated_at", "Обновлён", "updated_at", "datetime", withReadOnly),
		field("started_at", "Старт", "started_at", "datetime", withFilterable),
		field("completed_at", "Завершён", "completed_at", "datetime", withFilterable),
	}
	writable := map[string]bool{
		"user_id": true, "pet_id": true, "status": true, "error_message": true, "ocr_result": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "passport_scans", Label: "Сканирования",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "passport_scans", PKColumn: "id", PKType: "uuid",
		Writable: writable, CreateFields: map[string]bool{},
	}
}

func passportPagesResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("scan_id", "ID скана", "scan_id", "string", withFilterable, withListDefault, withLink("passport_scans")),
		field("page_number", "Страница", "page_number", "number", withFilterable, withListDefault),
		field("file_path", "Файл", "file_path", "string", withReadOnly, withWidget("copy")),
		field("ocr_text", "OCR текст", "ocr_text", "text", withReadOnly),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "passport_pages", Label: "Страницы скана (служебная)",
			ReadOnly: true,
			Fields:   fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "passport_pages", PKColumn: "id", PKType: "int64",
		Writable: map[string]bool{}, CreateFields: map[string]bool{},
	}
}

func vaccinationsResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("pet_id", "ID питомца", "pet_id", "number", withFilterable, withListDefault, withLink("pets")),
		field("scan_id", "ID скана", "scan_id", "string", withFilterable, withLink("passport_scans")),
		field("vaccine_name", "Вакцина", "vaccine_name", "string", withFilterable, withSearchable, withListDefault),
		field("product_name", "Препарат", "product_name", "string", withSearchable),
		field("batch_number", "Серия", "batch_number", "string", withFilterable),
		field("administered_at", "Дата", "administered_at", "date", withFilterable, withListDefault),
		field("next_due_at", "Следующая", "next_due_at", "date", withFilterable),
		field("veterinarian", "Ветеринар", "veterinarian", "string", withSearchable),
		field("dose", "Доза", "dose", "string"),
		field("notes", "Заметки", "notes", "text"),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
	}
	writable := map[string]bool{
		"pet_id": true, "scan_id": true, "vaccine_name": true, "product_name": true,
		"batch_number": true, "administered_at": true, "next_due_at": true,
		"veterinarian": true, "dose": true, "notes": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "vaccinations", Label: "Вакцинации",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "vaccinations", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: writable,
	}
}

func treatmentsResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("pet_id", "ID питомца", "pet_id", "number", withFilterable, withListDefault, withLink("pets")),
		field("scan_id", "ID скана", "scan_id", "string", withFilterable, withLink("passport_scans")),
		field("treatment_name", "Название", "treatment_name", "string", withFilterable, withSearchable, withListDefault),
		field("product_name", "Препарат", "product_name", "string", withSearchable),
		field("active_substance", "Действующее", "active_substance", "string", withSearchable),
		field("dose", "Доза", "dose", "string"),
		field("administered_at", "Дата", "administered_at", "date", withFilterable, withListDefault),
		field("next_due_at", "Следующая", "next_due_at", "date", withFilterable),
		field("veterinarian", "Ветеринар", "veterinarian", "string", withSearchable),
		field("treatment_type", "Тип", "treatment_type", "string", withFilterable),
		field("notes", "Заметки", "notes", "text"),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
	}
	writable := map[string]bool{
		"pet_id": true, "scan_id": true, "treatment_name": true, "product_name": true,
		"active_substance": true, "dose": true, "administered_at": true, "next_due_at": true,
		"veterinarian": true, "treatment_type": true, "notes": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "treatments", Label: "Обработки",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "treatments", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: writable,
	}
}

func operationsResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("pet_id", "ID питомца", "pet_id", "number", withFilterable, withListDefault, withLink("pets")),
		field("name", "Операция", "name", "string", withFilterable, withSearchable, withListDefault),
		field("operation_date", "Дата", "operation_date", "date", withFilterable, withListDefault),
		field("clinic", "Клиника", "clinic", "string", withSearchable),
		field("notes", "Заметки", "notes", "text"),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
	}
	writable := map[string]bool{
		"pet_id": true, "name": true, "operation_date": true, "clinic": true, "notes": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "operations", Label: "Операции",
			Fields: fields, Ordering: []string{"-created_at", "id"},
		},
		Table: "operations", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: writable,
	}
}

func remindersResource() ResourceDef {
	fields := []FieldSpec{
		field("id", "ID", "id", "number", withFilterable, withReadOnly, withListDefault, withLink(linkSelf)),
		field("user_id", "ID пользователя", "user_id", "number", withFilterable, withListDefault, withLink("users")),
		field("pet_id", "ID питомца", "pet_id", "number", withFilterable, withListDefault, withLink("pets")),
		field("all_pets", "Все питомцы", "all_pets", "bool", withFilterable, withListDefault),
		field("type", "Тип", "type", "string", withFilterable, withSearchable, withListDefault),
		field("title", "Название", "title", "string", withFilterable, withSearchable, withListDefault),
		field("notes", "Заметки", "notes", "text", withSearchable),
		field("remind_at", "Когда", "remind_at", "datetime", withFilterable, withListDefault),
		field("once", "Однократно", "once", "bool", withFilterable, withListDefault),
		field("interval_value", "Интервал", "interval_value", "number", withFilterable),
		field("interval_unit", "Ед. интервала", "interval_unit", "string", withFilterable),
		field("notify_before_value", "Предупредить за", "notify_before_value", "number"),
		field("notify_before_unit", "Ед. предупреждения", "notify_before_unit", "string"),
		field("status", "Статус", "status", "string", withFilterable, withListDefault),
		field("lead_sent_for", "Lead sent for", "lead_sent_for", "datetime", withReadOnly),
		field("due_sent_for", "Due sent for", "due_sent_for", "datetime", withReadOnly),
		field("last_notified_at", "Последнее уведомление", "last_notified_at", "datetime", withFilterable, withReadOnly),
		field("completed_at", "Завершено", "completed_at", "datetime", withFilterable),
		field("created_at", "Создан", "created_at", "datetime", withFilterable, withReadOnly, withListDefault),
		field("updated_at", "Обновлён", "updated_at", "datetime", withReadOnly),
	}
	writable := map[string]bool{
		"user_id": true, "pet_id": true, "all_pets": true, "type": true, "title": true, "notes": true,
		"remind_at": true, "once": true, "interval_value": true, "interval_unit": true,
		"notify_before_value": true, "notify_before_unit": true, "status": true, "completed_at": true,
	}
	return ResourceDef{
		Meta: ResourceMeta{
			Name: "reminders", Label: "Напоминания",
			Fields: fields, Ordering: []string{"remind_at", "id"},
		},
		Table: "reminders", PKColumn: "id", PKType: "int64",
		Writable: writable, CreateFields: writable,
	}
}

func (h *Handler) metaHandler(w http.ResponseWriter, r *http.Request) {
	resources := make([]ResourceMeta, 0, len(h.resources))
	for _, def := range h.resources {
		resources = append(resources, def.Meta)
	}
	writeJSON(w, http.StatusOK, MetaResponse{Resources: resources})
}
