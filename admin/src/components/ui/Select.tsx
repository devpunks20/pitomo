import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type SelectOption = {
  value: string;
  label: ReactNode;
  disabled?: boolean;
};

type ChangeLike = { target: { value: string } };

type Props = {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: ChangeLike) => void;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  options?: SelectOption[];
  id?: string;
  name?: string;
  "aria-label"?: string;
};

function optionsFromChildren(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type !== "option") return;
    const p = child.props as {
      value?: string | number;
      children?: ReactNode;
      disabled?: boolean;
    };
    out.push({
      value: String(p.value ?? ""),
      label: p.children,
      disabled: p.disabled,
    });
  });
  return out;
}

/** Custom listbox — no native OS option menu styling. */
export function Select({
  value,
  defaultValue,
  onChange,
  disabled = false,
  className = "",
  children,
  options: optionsProp,
  id,
  name,
  "aria-label": ariaLabel,
}: Props) {
  const options = optionsProp ?? optionsFromChildren(children);
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState(
    String(defaultValue ?? options[0]?.value ?? ""),
  );
  const controlled = value !== undefined;
  const current = controlled ? String(value) : internal;
  const selected = options.find((o) => o.value === current) ?? options[0];
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (v: string) => {
    if (!controlled) setInternal(v);
    onChange?.({ target: { value: v } });
    setOpen(false);
  };

  return (
    <div className={`admin-select-wrap ${className}`.trim()} ref={wrapRef}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <button
        type="button"
        id={id}
        disabled={disabled}
        className="admin-select"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="admin-select-value">{selected?.label ?? current}</span>
      </button>
      {open && (
        <ul id={listId} role="listbox" className="admin-select-menu" tabIndex={-1}>
          {options.map((o) => {
            const isSelected = o.value === current;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                className={[
                  "admin-select-option",
                  isSelected ? "is-selected" : "",
                  o.disabled ? "is-disabled" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  if (!o.disabled) pick(o.value);
                }}
              >
                {o.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
