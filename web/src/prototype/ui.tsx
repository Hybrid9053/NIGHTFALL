"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "@/components/ui/primitives";
import { Icon, type IconName } from "./icons";
import { useStore } from "./store";

export { cx };

/* ---------------- Buttons ---------------- */
type Variant = "primary" | "secondary" | "ghost" | "danger";
const base =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium tracking-wide select-none " +
  "transition-[background-color,border-color,color,opacity,transform] duration-150 ease-[var(--ease-out-soft)] " +
  "disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]";
const variants: Record<Variant, string> = {
  primary: "nf-sheen text-bg hover:brightness-110",
  secondary: "border border-hairline-strong bg-surface text-platinum hover:border-silver hover:bg-surface-raised",
  ghost: "text-text-soft hover:text-platinum hover:bg-surface",
  danger: "border border-danger/40 text-danger hover:bg-danger/10",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  className,
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; icon?: IconName }) {
  return (
    <button type={type} className={cx(base, variants[variant], size === "sm" ? "h-9 px-3.5" : "h-11 px-5", className)} {...props}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

/** Icon-only button: always has an accessible label and a tooltip. */
export function IconButton({
  icon,
  label,
  className,
  size = 18,
  active,
  ...props
}: ComponentPropsWithRef<"button"> & { icon: IconName; label: string; size?: number; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "grid size-11 shrink-0 place-items-center rounded-full text-text-soft transition-colors hover:bg-surface-raised hover:text-platinum disabled:opacity-40",
        active && "bg-surface-raised text-platinum",
        className,
      )}
      {...props}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

/* ---------------- Badges ---------------- */
export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "success" | "danger" | "warn"; className?: string }) {
  const tones = {
    neutral: "border-hairline-strong text-text-soft",
    accent: "border-[color:var(--nf-accent)]/50 text-[color:var(--nf-accent)]",
    success: "border-success/40 text-success",
    danger: "border-danger/40 text-danger",
    warn: "border-[#d6b98c]/50 text-[#d6b98c]",
  };
  return (
    <span className={cx("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em]", tones[tone], className)}>
      {children}
    </span>
  );
}

export function SimBadge({ label = "Simulated" }: { label?: string }) {
  return (
    <span title="This runs locally in your browser. No real service is connected." className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-[#d6b98c]/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d6b98c]">
      <Icon name="bolt" size={11} />
      {label}
    </span>
  );
}

/* ---------------- Page header & cards ---------------- */
export function PageTitle({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <div className="mb-3">{eyebrow}</div>}
        <h1 className="text-3xl font-light tracking-tight text-white sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-text-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("nf-card p-5", className)} {...props}>
      {children}
    </div>
  );
}

export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-text-soft">{children}</h2>
      {action}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed border-hairline-strong px-6 py-10 text-center">
      <span className="mb-4 grid grid-cols-1 size-12 place-items-center rounded-full border border-hairline-strong text-silver">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-base text-platinum">{title}</p>
      {body && <p className="mt-2 max-w-sm text-sm leading-relaxed text-text-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("animate-pulse rounded-[var(--radius-sm)] bg-surface-raised", className)} />;
}

/* ---------------- Form fields ---------------- */
const inputCls =
  "w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-surface px-3.5 py-2.5 text-[15px] text-platinum placeholder:text-text-muted " +
  "transition-colors focus:border-silver focus:outline-none aria-[invalid=true]:border-danger";

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-platinum">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-err`} role="alert" className="flex items-center gap-1.5 text-[13px] text-danger">
          <Icon name="alert" size={14} />
          {error}
        </p>
      ) : (
        hint && <p className="text-[13px] text-text-soft">{hint}</p>
      )}
    </div>
  );
}

export function TextInput({ invalid, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input aria-invalid={invalid || undefined} aria-describedby={invalid && props.id ? `${props.id}-err` : undefined} className={cx(inputCls, "h-11", className)} {...props} />;
}

export function TextArea({ invalid, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return <textarea aria-invalid={invalid || undefined} className={cx(inputCls, "min-h-24 resize-y leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cx(inputCls, "h-11 appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <Icon name="chevron" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-soft" />
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <div className={cx("relative", className)}>
      <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-soft" />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cx(inputCls, "h-11 pl-10 pr-10")}
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" title="Clear search" className="absolute right-1.5 top-1/2 grid grid-cols-1 size-8 -translate-y-1/2 place-items-center rounded-full text-text-soft hover:bg-surface-raised hover:text-platinum">
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}

export function Switch({ checked, onChange, label, description, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; id?: string }) {
  const autoId = useId();
  const sid = id ?? autoId;
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <label htmlFor={sid} className="block cursor-pointer text-[15px] text-platinum">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[13px] leading-relaxed text-text-soft">{description}</p>}
      </div>
      <button
        id={sid}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors",
          checked ? "border-transparent bg-[color:var(--nf-accent)]" : "border-hairline-strong bg-surface-raised",
        )}
      >
        <span className={cx("inline-block size-5 rounded-full shadow transition-transform", checked ? "translate-x-6 bg-bg" : "translate-x-1 bg-text-soft")} />
      </button>
    </div>
  );
}

/** Segmented control (radio group) */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = options.findIndex((o) => o.value === value);
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (idx + (e.key === "ArrowRight" ? 1 : -1) + options.length) % options.length;
    onChange(options[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-hairline-strong bg-surface p-1">
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cx("h-9 rounded-full px-3.5 text-sm transition-colors", o.value === value ? "bg-platinum text-bg" : "text-text-soft hover:text-platinum")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Tabs ---------------- */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: ReactKeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    if (e.key === "Home") n = 0;
    if (e.key === "End") n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onChange(tabs[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="nf-chips -mx-1 flex gap-1 overflow-x-auto border-b border-hairline px-1">
      {tabs.map((t, i) => (
        <button
          key={t.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="tab"
          type="button"
          id={`tab-${t.value}`}
          aria-selected={t.value === value}
          aria-controls={`panel-${t.value}`}
          tabIndex={t.value === value ? 0 : -1}
          onKeyDown={(e) => onKey(e, i)}
          onClick={() => onChange(t.value)}
          className={cx(
            "relative -mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition-colors",
            t.value === value ? "border-[color:var(--nf-accent)] text-white" : "border-transparent text-text-soft hover:text-platinum",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-surface-raised px-1.5 text-[11px] text-text-soft">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Focus trap helper ---------------- */
function useFocusTrap(open: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const sel = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const first = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelectorAll<HTMLElement>(sel)[0];
    setTimeout(() => first?.focus(), 10);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === "Tab" && node) {
        const f = Array.from(node.querySelectorAll<HTMLElement>(sel));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [open, ref]);
}

/* ---------------- Dialog ---------------- */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  side = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  side?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(open, ref, onClose);
  if (!open) return null;
  const widths = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" };
  // Portalled to <body> so no ancestor stacking context (e.g. the sticky sidebar) can cover it.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <div aria-hidden="true" className="nf-fade absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          "nf-rise relative flex max-h-[92dvh] w-full flex-col border border-hairline-strong bg-[#0c0c0c] shadow-2xl",
          side
            ? "sm:absolute sm:inset-y-0 sm:right-0 sm:max-h-none sm:max-w-xl sm:rounded-none sm:border-y-0 sm:border-r-0 rounded-t-[var(--radius-lg)]"
            : cx("rounded-t-[var(--radius-lg)] sm:rounded-[var(--radius-lg)]", widths[size]),
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-normal text-white">
              {title}
            </h2>
            {description && <div className="mt-1 text-sm text-text-soft">{description}</div>}
          </div>
          <IconButton icon="close" label="Close dialog" onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-hairline px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  requireText,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  /** If set, the user must type this text to enable the confirm button. */
  requireText?: string;
}) {
  const [typed, setTyped] = useState("");
  const close = () => {
    setTyped("");
    onClose();
  };
  const ok = !requireText || typed.trim() === requireText;
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close} data-autofocus>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={!ok}
            onClick={() => {
              setTyped("");
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-[15px] leading-relaxed text-text-soft">
        {body}
        {requireText && (
          <Field label={`Type “${requireText}” to confirm`} htmlFor="confirm-text">
            <TextInput id="confirm-text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
        )}
      </div>
    </Dialog>
  );
}

/* ---------------- Dropdown menu ---------------- */
export interface MenuItem {
  label: string;
  icon?: IconName;
  onSelect: () => void;
  danger?: boolean;
  checked?: boolean;
  hint?: string;
}

export function Menu({
  trigger,
  items,
  label,
  align = "end",
  header,
  placement = "bottom",
  className,
}: {
  trigger: (p: { open: boolean; toggle: () => void; ref: Ref<HTMLButtonElement>; props: Record<string, unknown> }) => ReactNode;
  items: (MenuItem | "divider")[];
  label: string;
  align?: "start" | "end";
  header?: ReactNode;
  placement?: "bottom" | "top";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const first = list.current?.querySelector<HTMLElement>('[role^="menuitem"]');
    first?.focus();
    const onDown = (e: MouseEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const onListKey = (e: ReactKeyboardEvent) => {
    const els = Array.from(list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      els[(i + 1) % els.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      els[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      els[els.length - 1]?.focus();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    <div className={cx("relative", className)}>
      {trigger({
        open,
        toggle: () => setOpen((o) => !o),
        ref: btn,
        props: { "aria-haspopup": "menu", "aria-expanded": open, "aria-controls": open ? id : undefined },
      })}
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={onListKey}
          className={cx(
            "nf-pop absolute z-50 min-w-56 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-[var(--radius-md)] border border-hairline-strong bg-[#0e0e0e] p-1.5 shadow-2xl",
            align === "end" ? "right-0" : "left-0",
            placement === "top" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          {header}
          {items.map((it, i) =>
            it === "divider" ? (
              <div key={`d${i}`} role="separator" className="my-1.5 h-px bg-hairline" />
            ) : (
              <button
                key={it.label}
                type="button"
                role={it.checked !== undefined ? "menuitemradio" : "menuitem"}
                aria-checked={it.checked}
                tabIndex={-1}
                onClick={() => {
                  close();
                  it.onSelect();
                }}
                className={cx(
                  "flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm outline-none transition-colors focus:bg-surface-raised hover:bg-surface-raised",
                  it.danger ? "text-danger" : "text-platinum",
                )}
              >
                {it.icon && <Icon name={it.icon} size={16} className={it.danger ? "" : "text-text-soft"} />}
                <span className="min-w-0 flex-1 truncate">{it.label}</span>
                {it.hint && <span className="text-xs text-text-soft">{it.hint}</span>}
                {it.checked && <Icon name="check" size={16} className="text-[color:var(--nf-accent)]" />}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Toasts ---------------- */
export function Toaster() {
  const { toasts, dismissToast } = useStore();
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-3 lg:bottom-auto lg:top-20 lg:items-end lg:pr-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="nf-rise pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[var(--radius-md)] border border-hairline-strong bg-[#111] px-4 py-3 text-sm text-platinum shadow-2xl"
        >
          <Icon name={t.tone === "danger" ? "alert" : t.tone === "info" ? "info" : "check"} size={16} className={t.tone === "danger" ? "text-danger" : t.tone === "info" ? "text-silver" : "text-success"} />
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="rounded-full px-2 py-1 text-[13px] font-semibold text-white underline-offset-4 hover:underline"
              onClick={() => {
                t.action?.run();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" aria-label="Dismiss notification" title="Dismiss" onClick={() => dismissToast(t.id)} className="grid grid-cols-1 size-7 place-items-center rounded-full text-text-soft hover:text-platinum">
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Workspace dot ---------------- */
export function WsDot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden="true" className={cx("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: color }} />;
}

export function WsIcon({ icon, color, size = "md" }: { icon: IconName; color: string; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "size-7", md: "size-9", lg: "size-12" }[size];
  return (
    <span className={cx("grid shrink-0 place-items-center rounded-[12px] border", s)} style={{ borderColor: `${color}55`, color, background: `${color}12` }}>
      <Icon name={icon} size={size === "lg" ? 22 : size === "sm" ? 14 : 17} />
    </span>
  );
}

/** Renders simulated assistant text: paragraphs, **bold**, _italic_, bullet lines. */
export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((p, i) =>
      p.startsWith("**") ? (
        <strong key={i} className="font-semibold text-white">
          {p.slice(2, -2)}
        </strong>
      ) : p.startsWith("_") && p.endsWith("_") && p.length > 2 ? (
        <em key={i} className="text-text-soft">
          {p.slice(1, -1)}
        </em>
      ) : (
        <span key={i}>{p}</span>
      ),
    );
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^(•|\d+\.)\s/.test(l))) {
          return (
            <ul key={i} className="space-y-1.5">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-[9px] size-1 shrink-0 rounded-full bg-silver" aria-hidden="true" />
                  <span>{inline(l.replace(/^(•|\d+\.)\s/, ""))}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {/^(•)\s/.test(l) ? <>· {inline(l.slice(2))}</> : inline(l)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
