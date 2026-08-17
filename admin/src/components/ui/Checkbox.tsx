import type { InputHTMLAttributes, Ref } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  inputRef?: Ref<HTMLInputElement>;
};

/** Custom checkbox — use instead of raw `input[type=checkbox]`. */
export function Checkbox({ className = "", inputRef, ...props }: Props) {
  return (
    <input
      ref={inputRef}
      type="checkbox"
      className={`admin-checkbox ${className}`.trim()}
      {...props}
    />
  );
}
