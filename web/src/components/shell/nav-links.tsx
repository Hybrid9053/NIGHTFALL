"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { isActive, type NavItem } from "@/lib/navigation";

/** Main navigation: icon + text label, large touch targets, aria-current on the active page. */
export function NavLinks({ items, labels, onNavigate }: { items: readonly NavItem[]; labels: Record<string, string>; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/";
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href, item.alsoMatches);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx(
                "relative flex h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[15px] transition-colors duration-150",
                active ? "bg-surface-raised text-white" : "text-text-soft hover:bg-surface hover:text-platinum",
              )}
            >
              {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-px bg-silver" />}
              <Icon name={item.icon} className={active ? "text-silver" : undefined} />
              {labels[item.key]}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
