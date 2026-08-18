import type { ReactNode } from "react";

type CustomCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
};

export function CustomCheckbox({
  checked,
  onChange,
  disabled = false,
  children,
  className,
}: CustomCheckboxProps) {
  return (
    <label className={["custom-check", className].filter(Boolean).join(" ")}>
      <input
        type="checkbox"
        className="custom-check__input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children ? <span className="custom-check__label">{children}</span> : null}
    </label>
  );
}
