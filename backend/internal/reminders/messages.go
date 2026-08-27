package reminders

import (
	"fmt"
	"html"
	"strconv"
	"strings"
	"time"
)

func normalizeLocale(locale string) string {
	switch strings.ToLower(strings.TrimSpace(locale)) {
	case "en", "kk", "zh":
		return strings.ToLower(strings.TrimSpace(locale))
	default:
		return "ru"
	}
}

func AllPetsLabel(locale string) string {
	switch normalizeLocale(locale) {
	case "en":
		return "All pets"
	case "kk":
		return "Барлық үй жануарлары"
	case "zh":
		return "全部宠物"
	default:
		return "Все питомцы"
	}
}

func FormatNotification(locale, kind, title, petLabel string, remindAt time.Time, publicBaseURL string) string {
	locale = normalizeLocale(locale)
	safeTitle := html.EscapeString(strings.TrimSpace(title))
	safePet := html.EscapeString(strings.TrimSpace(petLabel))
	when := remindAt.In(Moscow).Format("02.01.2006 15:04")
	base := strings.TrimRight(strings.TrimSpace(publicBaseURL), "/")
	if base == "" {
		base = "https://pitomo.rpcmesh.com"
	}
	link := html.EscapeString(base + "/app/reminders")

	var header, pets, clock, open string
	switch locale {
	case "en":
		if kind == KindLead {
			header = "🔔 Upcoming: " + safeTitle
		} else {
			header = "🔔 Reminder: " + safeTitle
		}
		pets = "🐾 " + safePet
		clock = "🕐 " + when + " MSK"
		open = "Open reminders"
	case "kk":
		if kind == KindLead {
			header = "🔔 Жақында: " + safeTitle
		} else {
			header = "🔔 Еске салғыш: " + safeTitle
		}
		pets = "🐾 " + safePet
		clock = "🕐 " + when + " МСК"
		open = "Еске салғыштарды ашу"
	case "zh":
		if kind == KindLead {
			header = "🔔 即将到期：" + safeTitle
		} else {
			header = "🔔 提醒：" + safeTitle
		}
		pets = "🐾 " + safePet
		clock = "🕐 " + when + " 莫斯科时间"
		open = "打开提醒"
	default:
		if kind == KindLead {
			header = "🔔 Скоро: " + safeTitle
		} else {
			header = "🔔 Напоминание: " + safeTitle
		}
		pets = "🐾 " + safePet
		clock = "🕐 " + when + " МСК"
		open = "Открыть напоминания"
	}

	return fmt.Sprintf("%s\n%s\n%s\n\n<a href=\"%s\">%s</a>", header, pets, clock, link, html.EscapeString(open))
}

const readCallbackPrefix = "rn:"

type InlineKeyboardButton struct {
	Text         string `json:"text"`
	CallbackData string `json:"callback_data,omitempty"`
}

type InlineKeyboardMarkup struct {
	InlineKeyboard [][]InlineKeyboardButton `json:"inline_keyboard"`
}

func FormatReadCallback(notificationID int64) string {
	return readCallbackPrefix + strconv.FormatInt(notificationID, 10)
}

func ParseReadCallback(data string) (int64, bool) {
	data = strings.TrimSpace(data)
	if !strings.HasPrefix(data, readCallbackPrefix) {
		return 0, false
	}
	id, err := strconv.ParseInt(data[len(readCallbackPrefix):], 10, 64)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

func ReadButtonLabel(locale string) string {
	switch normalizeLocale(locale) {
	case "en":
		return "Read"
	case "kk":
		return "Оқу"
	case "zh":
		return "阅读"
	default:
		return "Прочитать"
	}
}

func ReadButtonMarkup(locale string, notificationID int64) *InlineKeyboardMarkup {
	return &InlineKeyboardMarkup{
		InlineKeyboard: [][]InlineKeyboardButton{{
			{Text: ReadButtonLabel(locale), CallbackData: FormatReadCallback(notificationID)},
		}},
	}
}

func EmptyInlineKeyboard() *InlineKeyboardMarkup {
	return &InlineKeyboardMarkup{InlineKeyboard: [][]InlineKeyboardButton{}}
}

func CallbackReadText(locale string, already bool) string {
	switch normalizeLocale(locale) {
	case "en":
		if already {
			return "Already read"
		}
		return "Read"
	case "kk":
		if already {
			return "Оқылған"
		}
		return "Оқылды"
	case "zh":
		if already {
			return "已读过"
		}
		return "已读"
	default:
		if already {
			return "Уже прочитано"
		}
		return "Прочитано"
	}
}

func CallbackReadErrorText(locale string) string {
	switch normalizeLocale(locale) {
	case "en":
		return "Not found"
	case "kk":
		return "Табылмады"
	case "zh":
		return "未找到"
	default:
		return "Не найдено"
	}
}
