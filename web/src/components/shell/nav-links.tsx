"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { isActive, type NavItem } from "@/lib/navigation";

export function NavLinks({
  items,
  labels,
  soonLabel,
  onNavigate,
}: {
  items: readonly NavItem[];
  labels: Record<string, string>;
  soonLabel: (milestone: string) => string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/";
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx(
                "group relative flex h-10 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm transition-colors duration-150",
                active ? "bg-surface-raised text-white" : "text-text-soft hover:bg-surface hover:text-platinum",
              )}
            >
              {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-px bg-silver" />}
              <Icon name={item.icon} className={active ? "text-silver" : undefined} />
              <span className="flex-1">{labels[item.key]}</span>
              {item.availableIn && (
                <span className="text-[10px] uppercase tracking-[0.14em] text-text-soft/70" title={soonLabel(item.availableIn)}>
                  {item.availableIn}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
