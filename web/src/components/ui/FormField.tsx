import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  children: ReactNode;
  className?: string;
  fieldId?: string;
  highlighted?: boolean;
};

export function FormField({ label, children, className, fieldId, highlighted }: FormFieldProps) {
  return (
    <label
      className={["form-field", highlighted ? "form-field--error" : "", className].filter(Boolean).join(" ")}
      data-field-id={fieldId}
    >
      <span>{label}</span>
      {children}
    </label>
  );
}
