import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useLocale } from "../../context/LocaleContext";
import type { Locale } from "../../types";

type CustomDatePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

const localeMap: Record<Locale, string> = {
  ru: "ru-RU",
  en: "en-US",
  kk: "kk-KZ",
  zh: "zh-CN",
};

function parseISO(value: string): Date | null {
  if (!value || value.length < 10) return null;
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function tryISO(year: number, month: number, day: number): string | null {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return toISO(dt);
}

/** Parse manual input; returns "" for empty, ISO string for valid, null for invalid. */
function parseUserDateInput(raw: string, locale: Locale): string | null {
  const s = raw.trim();
  if (!s) return "";

  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return tryISO(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dotted = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (dotted) {
    const a = Number(dotted[1]);
    const b = Number(dotted[2]);
    const y = Number(dotted[3]);
    if (locale === "en") return tryISO(y, a, b);
    return tryISO(y, b, a);
  }

  const ymd = s.match(/^(\d{4})[./](\d{1,2})[./](\d{1,2})$/);
  if (ymd) return tryISO(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));

  return null;
}

function formatDisplay(value: string, locale: Locale): string {
  const dt = parseISO(value);
  if (!dt) return "";
  return new Intl.DateTimeFormat(localeMap[locale], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(dt);
}

function buildCalendar(year: number, month: number) {
  const first = new Date(year, month, 1);
  const startDay = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function CustomDatePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
}: CustomDatePickerProps) {
  const { locale, tr } = useLocale();
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [focused, setFocused] = useState(false);

  const parsed = parseISO(value);
  const today = new Date();
  const [viewYear, setViewYear] = useState(parsed?.getFullYear() ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.getMonth() ?? today.getMonth());

  const inputPlaceholder = placeholder ?? tr("datepicker_placeholder");

  useEffect(() => {
    if (!focused) {
      setInputText(value ? formatDisplay(value, locale) : "");
    }
  }, [value, locale, focused]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [value, parsed]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(localeMap[locale], { month: "long", year: "numeric" }).format(
        new Date(viewYear, viewMonth, 1),
      ),
    [locale, viewYear, viewMonth],
  );

  const weekdays = useMemo(() => {
    const base = new Date(2024, 0, 1);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return new Intl.DateTimeFormat(localeMap[locale], { weekday: "short" }).format(d);
    });
  }, [locale]);

  const cells = buildCalendar(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDay = (day: number) => {
    onChange(toISO(new Date(viewYear, viewMonth, day)));
    setOpen(false);
  };

  const commitInput = () => {
    const next = parseUserDateInput(inputText, locale);
    if (next === null) {
      setInputText(value ? formatDisplay(value, locale) : "");
      return;
    }
    onChange(next);
    setInputText(next ? formatDisplay(next, locale) : "");
  };

  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitInput();
      setOpen(false);
      inputRef.current?.blur();
    }
    if (e.key === "Escape") {
      setInputText(value ? formatDisplay(value, locale) : "");
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div
      ref={rootRef}
      className={["custom-datepicker", open ? "custom-datepicker--open" : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="custom-datepicker__control">
        <input
          ref={inputRef}
          id={id}
          type="text"
          className="custom-datepicker__input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commitInput();
          }}
          onKeyDown={onInputKeyDown}
          placeholder={inputPlaceholder}
          disabled={disabled}
          inputMode="numeric"
          autoComplete="off"
          aria-haspopup="dialog"
          aria-expanded={open}
        />
        <button
          type="button"
          className="custom-datepicker__toggle"
          disabled={disabled}
          aria-label={tr("datepicker_open")}
          onClick={() => {
            if (disabled) return;
            setOpen((v) => !v);
          }}
        >
          <svg className="custom-datepicker__icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M3 9h18M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </div>

      {open ? (
        <div className="custom-datepicker__popup" role="dialog" aria-labelledby={id}>
          <div className="custom-datepicker__header">
            <button type="button" className="custom-datepicker__nav" onClick={prevMonth} aria-label="Prev">
              ‹
            </button>
            <span className="custom-datepicker__month">{monthLabel}</span>
            <button type="button" className="custom-datepicker__nav" onClick={nextMonth} aria-label="Next">
              ›
            </button>
          </div>
          <div className="custom-datepicker__weekdays">
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="custom-datepicker__grid">
            {cells.map((day, i) =>
              day == null ? (
                <span key={`e-${i}`} className="custom-datepicker__cell custom-datepicker__cell--empty" />
              ) : (
                <button
                  key={`d-${day}-${i}`}
                  type="button"
                  className={[
                    "custom-datepicker__cell",
                    value === toISO(new Date(viewYear, viewMonth, day))
                      ? "custom-datepicker__cell--selected"
                      : "",
                    toISO(new Date(viewYear, viewMonth, day)) === toISO(today)
                      ? "custom-datepicker__cell--today"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectDay(day)}
                >
                  {day}
                </button>
              ),
            )}
          </div>
          <div className="custom-datepicker__footer">
            <button
              type="button"
              className="custom-datepicker__clear"
              onClick={() => {
                onChange("");
                setInputText("");
                setOpen(false);
              }}
            >
              {tr("datepicker_clear")}
            </button>
            <button
              type="button"
              className="custom-datepicker__today"
              onClick={() => {
                onChange(toISO(today));
                setOpen(false);
              }}
            >
              {tr("datepicker_today")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
