import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useLocale } from "../../context/LocaleContext";
import { moscowDateTimeParts } from "../../utils/reminderUtils";

type CustomTimePickerProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toHHMM(hours: number, minutes: number): string {
  return `${pad(hours)}:${pad(minutes)}`;
}

function parseTime(raw: string): string | null {
  const s = raw.trim();
  if (!s) return "";

  const colon = s.match(/^(\d{1,2})[:.](\d{2})$/);
  if (colon) {
    const h = Number(colon[1]);
    const m = Number(colon[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return toHHMM(h, m);
    return null;
  }

  const compact = s.match(/^(\d{3,4})$/);
  if (compact) {
    const digits = compact[1].padStart(4, "0");
    const h = Number(digits.slice(0, 2));
    const m = Number(digits.slice(2, 4));
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return toHHMM(h, m);
    return null;
  }

  return null;
}

function splitValue(value: string): { hours: number; minutes: number } | null {
  const parsed = parseTime(value);
  if (!parsed) return null;
  const [h, m] = parsed.split(":").map(Number);
  return { hours: h, minutes: m };
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTE_STEPS = Array.from({ length: 12 }, (_, i) => i * 5);

export function CustomTimePicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
}: CustomTimePickerProps) {
  const { tr } = useLocale();
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hourRef = useRef<HTMLButtonElement>(null);
  const minuteRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [focused, setFocused] = useState(false);

  const parsed = splitValue(value);
  const inputPlaceholder = placeholder ?? tr("timepicker_placeholder");

  const minuteOptions = useMemo(() => {
    if (parsed && !MINUTE_STEPS.includes(parsed.minutes)) {
      return [...MINUTE_STEPS, parsed.minutes].sort((a, b) => a - b);
    }
    return MINUTE_STEPS;
  }, [parsed]);

  useEffect(() => {
    if (!focused) setInputText(value || "");
  }, [value, focused]);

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
    if (!open) return;
    const hourEl = hourRef.current;
    const minuteEl = minuteRef.current;
    const scrollTo = (el: HTMLButtonElement | null) => {
      const col = el?.parentElement;
      if (!el || !col) return;
      col.scrollTop = el.offsetTop - col.clientHeight / 2 + el.clientHeight / 2;
    };
    scrollTo(hourEl);
    scrollTo(minuteEl);
  }, [open, parsed?.hours, parsed?.minutes]);

  const commitInput = () => {
    const next = parseTime(inputText);
    if (next === null) {
      setInputText(value || "");
      return;
    }
    onChange(next);
    setInputText(next);
  };

  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitInput();
      setOpen(false);
      inputRef.current?.blur();
    }
    if (e.key === "Escape") {
      setInputText(value || "");
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  const selectHour = (hour: number) => {
    onChange(toHHMM(hour, parsed?.minutes ?? 0));
  };

  const selectMinute = (minute: number) => {
    onChange(toHHMM(parsed?.hours ?? 0, minute));
  };

  const selectNow = () => {
    onChange(moscowDateTimeParts().time);
    setOpen(false);
  };

  return (
    <div
      ref={rootRef}
      className={["custom-timepicker", open ? "custom-timepicker--open" : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="custom-timepicker__control">
        <input
          ref={inputRef}
          id={id}
          type="text"
          className="custom-timepicker__input"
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
          className="custom-timepicker__toggle"
          disabled={disabled}
          aria-label={tr("timepicker_open")}
          onClick={() => {
            if (disabled) return;
            setOpen((v) => !v);
          }}
        >
          <svg className="custom-timepicker__icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M12 8.25V12l2.75 1.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {open ? (
        <div className="custom-timepicker__popup" role="dialog" aria-labelledby={id}>
          <div className="custom-timepicker__cols">
            <div className="custom-timepicker__col" role="listbox" aria-label={tr("reminder_time")}>
              {HOURS.map((hour) => (
                <button
                  key={hour}
                  ref={parsed?.hours === hour ? hourRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={parsed?.hours === hour}
                  className={[
                    "custom-timepicker__cell",
                    parsed?.hours === hour ? "custom-timepicker__cell--selected" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectHour(hour)}
                >
                  {pad(hour)}
                </button>
              ))}
            </div>
            <div className="custom-timepicker__col" role="listbox">
              {minuteOptions.map((minute) => (
                <button
                  key={minute}
                  ref={parsed?.minutes === minute ? minuteRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={parsed?.minutes === minute}
                  className={[
                    "custom-timepicker__cell",
                    parsed?.minutes === minute ? "custom-timepicker__cell--selected" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectMinute(minute)}
                >
                  {pad(minute)}
                </button>
              ))}
            </div>
          </div>
          <div className="custom-timepicker__footer">
            <button type="button" className="custom-timepicker__now" onClick={selectNow}>
              {tr("timepicker_now")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
