import { useId, useRef, useState } from "react";
import { AnchoredPopover } from "./AnchoredPopover";

export type SelectOption = {
  value: string;
  label: string;
};

type CustomSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "—",
  disabled = false,
  className,
}: CustomSelectProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const selected = options.find((o) => o.value === value);
  const label = selected?.label ?? placeholder;

  return (
    <div
      ref={rootRef}
      className={["custom-select", open ? "custom-select--open" : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        id={id}
        className="custom-select__trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        <span className={selected ? "" : "custom-select__placeholder"}>{label}</span>
        <svg className="custom-select__chevron" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M5 7.5L10 12.5L15 7.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
        </svg>
      </button>
      <AnchoredPopover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={rootRef}
        className="custom-select__menu"
        matchWidth
        role="listbox"
        labelledBy={id}
      >
        {options.map((opt) => (
          <button
            key={opt.value || "__empty"}
            type="button"
            role="option"
            aria-selected={opt.value === value}
            className={[
              "custom-select__option",
              opt.value === value ? "custom-select__option--active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => {
              onChange(opt.value);
              setOpen(false);
            }}
          >
            {opt.label}
          </button>
        ))}
      </AnchoredPopover>
    </div>
  );
}
