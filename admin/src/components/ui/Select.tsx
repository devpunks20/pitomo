import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type SelectOption = {
  value: string;
  label: ReactNode;
  /** Muted suffix in trigger and option row (e.g. cost tier). */
  hint?: ReactNode;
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [internal, setInternal] = useState(
    String(defaultValue ?? options[0]?.value ?? ""),
  );
  const controlled = value !== undefined;
  const current = controlled ? String(value) : internal;
  const selected = options.find((o) => o.value === current) ?? options[0];
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const enabledIndices = options
    .map((o, i) => (o.disabled ? -1 : i))
    .filter((i) => i >= 0);

  const indexForValue = (v: string) => {
    const idx = options.findIndex((o) => o.value === v);
    return idx >= 0 ? idx : 0;
  };

  useEffect(() => {
    if (!open) return;
    setActiveIndex(indexForValue(current));
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, current]);

  const pick = (v: string) => {
    if (!controlled) setInternal(v);
    onChange?.({ target: { value: v } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveActive = (delta: number) => {
    if (!enabledIndices.length) return;
    const pos = enabledIndices.indexOf(activeIndex);
    const base = pos >= 0 ? pos : 0;
    const next = enabledIndices[(base + delta + enabledIndices.length) % enabledIndices.length];
    setActiveIndex(next);
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(indexForValue(current));
        return;
      }
      if (e.key === "ArrowDown") moveActive(1);
      if (e.key === "ArrowUp") moveActive(-1);
      if (e.key === "Enter" || e.key === " ") {
        const opt = options[activeIndex];
        if (opt && !opt.disabled) pick(opt.value);
      }
    }
    if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const onMenuKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveActive(1);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      moveActive(-1);
    }
    if (e.key === "Home") {
      e.preventDefault();
      if (enabledIndices[0] != null) setActiveIndex(enabledIndices[0]);
    }
    if (e.key === "End") {
      e.preventDefault();
      const last = enabledIndices[enabledIndices.length - 1];
      if (last != null) setActiveIndex(last);
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = options[activeIndex];
      if (opt && !opt.disabled) pick(opt.value);
    }
  };

  const renderOptionContent = (o: SelectOption) => (
    <>
      <span className="admin-select-option-label">{o.label}</span>
      {o.hint ? <span className="admin-select-option-hint">{o.hint}</span> : null}
    </>
  );

  return (
    <div className={`admin-select-wrap ${className}`.trim()} ref={wrapRef}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        className="admin-select"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
      >
        <span className="admin-select-value">
          {selected ? renderOptionContent(selected) : current}
        </span>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="admin-select-menu"
          tabIndex={-1}
          onKeyDown={onMenuKeyDown}
        >
          {options.map((o, i) => {
            const isSelected = o.value === current;
            const isActive = i === activeIndex;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                className={[
                  "admin-select-option",
                  isSelected ? "is-selected" : "",
                  isActive ? "is-active" : "",
                  o.disabled ? "is-disabled" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onMouseEnter={() => {
                  if (!o.disabled) setActiveIndex(i);
                }}
                onClick={() => {
                  if (!o.disabled) pick(o.value);
                }}
              >
                {renderOptionContent(o)}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
