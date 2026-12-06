import type { SVGProps } from "react";
import { Icon as BaseIcon, ICON_NAMES, type IconName as BaseIconName } from "@/components/ui/icon";

/**
 * Prototype icon set: the app's existing thin-stroke icons plus a few extra glyphs
 * the prototype needs. Same 1.5px / 24-grid style. The production icon file is untouched.
 */
const extra = {
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
  send: "M12 19V5M6 11l6-6 6 6",
  mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm-7-4a7 7 0 0 0 14 0M12 18v3",
  paperclip: "M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.5 3.5 0 0 1 5 5L10.5 17a2 2 0 0 1-3-3l7-7",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  memory:
    "M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3 2 2 0 0 0 3-1V5a2 2 0 0 0-3-1Zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 2 2 0 0 1-3-1",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8Zm6 9v4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
  sidebar: "M4 4h16v16H4zM9 4v16",
  file: "M6 3h8l5 5v13H6zM14 3v5h5",
  chat: "M4 5h16v11H9l-5 4V5Z",
  thumbUp: "M7 11v9H4v-9h3Zm0 0 4-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7",
  pin: "M9 4h6l-1 5 4 3v2H6v-2l4-3-1-5Zm3 10v6",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  filter: "M4 5h16l-6 8v6l-4-2v-4L4 5Z",
  stop: "M7 7h10v10H7z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6M12 7.5h.01",
  alert: "M12 3 2 20h20L12 3Zm0 6v5M12 17h.01",
  chevronRight: "m10 8 4 4-4 4",
  share: "M8 12h.01M16 6h.01M16 18h.01M9.5 11l5-4M9.5 13l5 4",
  bolt: "M13 3 5 14h6l-1 7 8-11h-6l1-7Z",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
} as const;

export type IconName = BaseIconName | keyof typeof extra;

export function Icon({ name, size = 18, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  if ((ICON_NAMES as string[]).includes(name)) return <BaseIcon name={name as BaseIconName} size={size} {...props} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <path d={extra[name as keyof typeof extra]} />
    </svg>
  );
}

export const WORKSPACE_ICONS: IconName[] = ["layers", "graduation", "briefcase", "code", "flask", "heart", "leaf", "book", "star", "home"];
