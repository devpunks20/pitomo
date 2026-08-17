type ToggleSwitchProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  id?: string;
  "aria-labelledby"?: string;
  "aria-label"?: string;
  className?: string;
};

/** iOS-style toggle for admin settings. */
export function ToggleSwitch({
  checked,
  onChange,
  disabled,
  id,
  className = "",
  ...aria
}: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={`admin-toggle${checked ? " is-on" : ""}${className ? ` ${className}` : ""}`}
      onClick={() => onChange(!checked)}
      {...aria}
    >
      <span className="admin-toggle-thumb" aria-hidden />
    </button>
  );
}
