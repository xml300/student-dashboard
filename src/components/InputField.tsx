import * as React from "react";
import { cn } from "@/lib/utils";

interface InputFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  value: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: "text" | "number" | "email" | "password" | "search" | "tel" | "url";
  error?: string;
  helperText?: string;
}

const InputField = ({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  helperText,
  id,
  className,
  ...props
}: InputFieldProps) => {
  const generatedId = React.useId();
  const inputId = id ?? generatedId;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-foreground"
      >
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        className={cn(
          "admin-input",
          error &&
            "border-status-absent focus:border-status-absent focus:shadow-[0_0_0_2px_color-mix(in_oklch,var(--status-absent)_25%,transparent)]",
          className
        )}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-status-absent" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}
    </div>
  );
};

export default InputField;