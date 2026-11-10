import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./icon";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* ---------- Button ---------- */
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 h-10 text-sm font-medium tracking-wide " +
  "transition-[background-color,border-color,color,opacity,transform] duration-150 ease-[var(--ease-out-soft)] " +
  "disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98] select-none";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: "nf-sheen text-bg hover:brightness-110",
  secondary: "border border-hairline-strong bg-surface text-platinum hover:border-silver hover:bg-surface-raised",
  ghost: "text-text-soft hover:text-platinum hover:bg-surface",
  danger: "border border-danger/40 text-danger hover:bg-danger/10",
};

export function Button({
  variant = "secondary",
  icon,
  className,
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: IconName }) {
  return (
    <button type={type} className={cx(buttonBase, buttonVariants[variant], className)} {...props}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

/* ---------- Card ---------- */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("nf-card p-6", className)} {...props} />;
}

/* ---------- Badge ---------- */
type BadgeTone = "neutral" | "silver" | "success" | "danger";
const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-hairline-strong text-text-soft",
  silver: "border-silver/50 text-silver",
  success: "border-success/40 text-success",
  danger: "border-danger/40 text-danger",
};
export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em]",
        badgeTones[tone],
      )}
    >
      {children}
    </span>
  );
}

/* ---------- Section header ---------- */
export function SectionHeader({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 id={id} className="text-xs font-semibold uppercase tracking-[0.2em] text-text-soft">
        {title}
      </h2>
      {action}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ eyebrow, title, description }: { eyebrow?: ReactNode; title: string; description?: string }) {
  return (
    <header className="mb-10 max-w-2xl">
      {eyebrow && <div className="mb-4">{eyebrow}</div>}
      <h1 className="text-4xl font-light tracking-tight text-white sm:text-5xl">{title}</h1>
      {description && <p className="mt-4 text-base leading-relaxed text-text-soft">{description}</p>}
    </header>
  );
}

/* ---------- Empty state ---------- */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed border-hairline-strong px-6 py-12 text-center">
      <span className="mb-4 grid size-12 place-items-center rounded-full border border-hairline-strong text-silver">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-base text-platinum">{title}</p>
      {body && <p className="mt-2 max-w-sm text-sm leading-relaxed text-text-soft">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ---------- Skeleton (loading state) ---------- */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-[var(--radius-sm)] bg-surface-raised", className)} />;
}

export { cx };
