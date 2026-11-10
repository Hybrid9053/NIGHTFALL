"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";

const inputClass =
  "h-11 w-full rounded-[var(--radius-sm)] border bg-bg px-4 text-[15px] text-platinum placeholder:text-text-soft/70 " +
  "transition-colors duration-150 focus:outline-none focus-visible:outline-none disabled:opacity-50";

function FieldShell({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-2">
      <label htmlFor={id} className="text-sm text-platinum">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-text-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & { label: string; hint?: string; error?: string };

export function TextField({ label, hint, error, className, ...props }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cx(inputClass, error ? "border-danger/60" : "border-hairline-strong focus:border-silver", className)}
        {...props}
      />
    </FieldShell>
  );
}

export function PasswordField({
  showLabel,
  hideLabel,
  ...props
}: Omit<TextFieldProps, "type"> & { showLabel: string; hideLabel: string }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const { label, hint, error, className, ...rest } = props;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cx(inputClass, "pr-12", error ? "border-danger/60" : "border-hairline-strong focus:border-silver", className)}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-full text-text-soft hover:text-platinum"
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={16} />
        </button>
      </div>
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  options,
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={cx(inputClass, "appearance-none pr-10", error ? "border-danger/60" : "border-hairline-strong focus:border-silver", className)}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} className="bg-surface-raised">
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="chevron" size={16} className="pointer-events-none absolute inset-y-0 right-3 my-auto text-text-soft" />
      </div>
    </FieldShell>
  );
}

/** Primary submit button with a pending label (works with Server Actions via useFormStatus). */
export function SubmitButton({
  label,
  pendingLabel,
  variant = "primary",
  className,
}: {
  label: string;
  pendingLabel: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "nf-sheen text-bg hover:brightness-110",
    secondary: "border border-hairline-strong bg-surface text-platinum hover:border-silver",
    danger: "border border-danger/40 text-danger hover:bg-danger/10",
  }[variant];
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={cx(
        "inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium tracking-wide transition-[filter,background-color,border-color,opacity] duration-150 disabled:cursor-wait disabled:opacity-60",
        styles,
        className,
      )}
    >
      {pending && <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border border-current border-t-transparent" />}
      {pending ? pendingLabel : label}
    </button>
  );
}

export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  const styles = {
    error: "border-danger/40 text-danger",
    success: "border-success/40 text-success",
    info: "border-hairline-strong text-text-soft",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-[var(--radius-sm)] border bg-surface px-4 py-3 text-sm", styles)}>
      {children}
    </div>
  );
}
