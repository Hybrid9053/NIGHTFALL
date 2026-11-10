import { useId } from "react";

/** NIGHTFALL wordmark: a silver crescent + spaced capitals. */
export function Logo({ compact = false }: { compact?: boolean }) {
  // Unique gradient id per instance: several logos can be on one page (e.g. one inside the
  // hidden desktop rail); a shared id would make the visible one reference a hidden <defs>.
  const gradientId = `nf-logo-sheen-${useId().replace(/:/g, "")}`;
  return (
    <span className="inline-flex items-center gap-3">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4f4f4" />
            <stop offset="55%" stopColor="#b8b8b8" />
            <stop offset="100%" stopColor="#8e8e8e" />
          </linearGradient>
        </defs>
        <path
          d="M20.5 4.2A12 12 0 1 0 27.8 21 9.5 9.5 0 0 1 20.5 4.2Z"
          fill={`url(#${gradientId})`}
        />
      </svg>
      {compact ? (
        <span className="sr-only">NIGHTFALL</span>
      ) : (
        <span className="nf-sheen-text text-sm font-semibold tracking-[0.42em]">NIGHTFALL</span>
      )}
    </span>
  );
}
