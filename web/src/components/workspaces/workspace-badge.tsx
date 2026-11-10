import { Icon, type IconName } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WORKSPACE_COLORS, type WorkspaceColor } from "@/lib/starters";

/** Small colour dot + name: shows which workspace an item belongs to (D-018). */
export function WorkspaceTag({ name, color, className }: { name: string; color: WorkspaceColor; className?: string }) {
  return (
    <span className={cx("inline-flex max-w-[12rem] items-center gap-1.5 text-xs text-text-soft", className)}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: WORKSPACE_COLORS[color] }} />
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Rounded square icon in the workspace colour. */
export function WorkspaceIconBox({ icon, color, size = "md" }: { icon: string; color: WorkspaceColor; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "size-8 rounded-[10px]", md: "size-10 rounded-[12px]", lg: "size-14 rounded-[16px]" }[size];
  const iconSize = { sm: 15, md: 18, lg: 24 }[size];
  return (
    <span
      aria-hidden="true"
      className={cx("grid shrink-0 place-items-center border bg-surface-raised", dims)}
      style={{ borderColor: `${WORKSPACE_COLORS[color]}55`, color: WORKSPACE_COLORS[color] }}
    >
      <Icon name={icon as IconName} size={iconSize} />
    </span>
  );
}
