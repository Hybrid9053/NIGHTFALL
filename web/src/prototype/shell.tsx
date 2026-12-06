"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { ACCENTS } from "./data";
import { Icon, type IconName } from "./icons";
import { Link, useNavigate, useRoute } from "./nav";
import { timeAgo, useActiveWorkspace, useStore } from "./store";
import { Button, ConfirmDialog, Dialog, IconButton, Menu, Skeleton, Toaster, WsIcon, cx } from "./ui";
import { CreateWorkspaceDialog } from "./workspace-dialog";

export const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: "/", label: "Home", icon: "home" },
  { to: "/assistant", label: "Assistant", icon: "chat" },
  { to: "/workspaces", label: "Workspaces", icon: "layers" },
  { to: "/memory", label: "Memory", icon: "memory" },
  { to: "/tools", label: "Tools", icon: "plug" },
  { to: "/university", label: "University", icon: "graduation" },
  { to: "/activity", label: "Activity", icon: "clock" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

const MOBILE_TABS = ["/", "/assistant", "/university", "/memory"];

interface ShellUI {
  openSearch: () => void;
  openCreateWorkspace: () => void;
}
const ShellCtx = createContext<ShellUI>({ openSearch: () => {}, openCreateWorkspace: () => {} });
export const useShell = () => useContext(ShellCtx);

const isActive = (route: string, to: string) => (to === "/" ? route === "/" : route === to || route.startsWith(`${to}/`));

export function PrototypeShell({ children }: { children: ReactNode }) {
  const { state, ready, update, storageError } = useStore();
  const route = useRoute();
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [createWs, setCreateWs] = useState(false);
  const collapsed = state.sidebarCollapsed;
  const { appearance } = state.settings;

  // Close the drawer when the route changes.
  const [lastRoute, setLastRoute] = useState(route);
  if (route !== lastRoute) {
    setLastRoute(route);
    setDrawer(false);
  }

  // Global keyboard shortcut: Ctrl/⌘ + K opens search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Text size scales rem units; the accent is a root variable so portalled dialogs get it too.
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = appearance.textSize === "large" ? "17.5px" : "";
    root.style.setProperty("--nf-accent", ACCENTS[appearance.accent]);
    root.classList.toggle("nf-reduce-motion", appearance.reduceMotion);
    return () => {
      root.classList.remove("nf-reduce-motion");
      root.style.fontSize = "";
      root.style.removeProperty("--nf-accent");
    };
  }, [appearance.textSize, appearance.accent, appearance.reduceMotion]);

  const ui = useMemo(() => ({ openSearch: () => setSearch(true), openCreateWorkspace: () => setCreateWs(true) }), []);
  const section = NAV.find((n) => isActive(route, n.to)) ?? NAV[0];

  return (
    <ShellCtx.Provider value={ui}>
      <div
        data-density={appearance.density}
        className="nf-proto min-h-dvh"
      >
        <div className={cx("min-h-dvh lg:grid", collapsed ? "lg:grid-cols-[84px_1fr]" : "lg:grid-cols-[272px_1fr]")}>
          {/* Desktop sidebar */}
          <aside aria-label="Sidebar" className="sticky top-0 z-40 hidden h-dvh border-r border-hairline bg-bg lg:block">
            <SidebarContent collapsed={collapsed} onToggle={() => update((s) => void (s.sidebarCollapsed = !s.sidebarCollapsed))} />
          </aside>

          {/* Mobile drawer */}
          <Drawer open={drawer} onClose={() => setDrawer(false)} />

          <div className="flex min-w-0 flex-col">
            <TopBar section={section} onMenu={() => setDrawer(true)} />
            {storageError && (
              <div role="alert" className="mx-4 mt-4 flex items-center gap-2 rounded-[var(--radius-sm)] border border-danger/40 px-4 py-3 text-sm text-danger sm:mx-8">
                <Icon name="alert" size={16} /> Your browser blocked local storage. Changes will work but won&apos;t be kept after a refresh.
              </div>
            )}
            <main id="main" tabIndex={-1} className="nf-main mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 outline-none sm:px-8 lg:px-10 lg:pb-14 lg:pt-8">
              {ready ? <div key={route} className="nf-fade">{children}</div> : <LoadingScreen />}
            </main>
          </div>
        </div>

        {/* Mobile bottom navigation */}
        <nav aria-label="Primary (mobile)" className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {MOBILE_TABS.map((to) => {
              const n = NAV.find((x) => x.to === to)!;
              const active = isActive(route, to);
              return (
                <li key={to}>
                  <Link to={to} aria-current={active ? "page" : undefined} className={cx("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", active ? "text-white" : "text-text-soft")}>
                    <Icon name={n.icon} size={20} />
                    {n.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setDrawer(true)} aria-label="More sections" aria-expanded={drawer} className={cx("flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px]", !MOBILE_TABS.includes(section.to) ? "text-white" : "text-text-soft")}>
                <Icon name="menu" size={20} />
                More
              </button>
            </li>
          </ul>
        </nav>

        <CommandPalette open={search} onClose={() => setSearch(false)} onGo={(to) => navigate(to)} />
        <CreateWorkspaceDialog open={createWs} onClose={() => setCreateWs(false)} onCreated={() => navigate("/workspaces")} />
        <Toaster />
      </div>
    </ShellCtx.Provider>
  );
}

function LoadingScreen() {
  return (
    <div aria-busy="true" aria-label="Loading NIGHTFALL" className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-10 w-2/3" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  );
}

/* ---------------- Sidebar ---------------- */
function SidebarContent({ collapsed = false, onToggle, onNavigate }: { collapsed?: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const route = useRoute();
  return (
    <div className="flex h-full flex-col">
      <div className={cx("flex h-16 items-center border-b border-hairline", collapsed ? "justify-center px-2" : "justify-between pl-5 pr-2")}>
        {!collapsed && (
          <Link to="/" onClick={onNavigate} aria-label="NIGHTFALL home">
            <Logo />
          </Link>
        )}
        {onToggle && <IconButton icon="sidebar" label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={onToggle} />}
      </div>
      <div className={cx("pt-4", collapsed ? "px-3" : "px-4")}>
        <WorkspaceSwitcher collapsed={collapsed} />
      </div>
      <nav aria-label="Primary" className={cx("mt-4 flex-1 overflow-y-auto", collapsed ? "px-3" : "px-3")}>
        <ul className="space-y-0.5">
          {NAV.map((n) => {
            const active = isActive(route, n.to);
            return (
              <li key={n.to}>
                <Link
                  to={n.to}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? n.label : undefined}
                  aria-label={collapsed ? n.label : undefined}
                  className={cx(
                    "group relative flex h-11 items-center gap-3 rounded-[12px] text-[15px] transition-colors",
                    collapsed ? "justify-center" : "px-3",
                    active ? "bg-surface-raised text-white" : "text-text-soft hover:bg-surface hover:text-platinum",
                  )}
                >
                  {active && <span aria-hidden="true" className="absolute left-0 top-2.5 h-6 w-[2px] rounded-full bg-[color:var(--nf-accent)]" />}
                  <Icon name={n.icon} size={19} />
                  {!collapsed && <span>{n.label}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={cx("border-t border-hairline p-3", collapsed && "flex justify-center")}>
        {!collapsed && (
          <p className="mb-2 flex items-center gap-2 px-2 text-[11px] uppercase tracking-[0.16em] text-[#d6b98c]">
            <Icon name="bolt" size={12} /> Prototype · local data
          </p>
        )}
        <UserMenu collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

function WorkspaceSwitcher({ collapsed }: { collapsed: boolean }) {
  const { state, update, toast } = useStore();
  const ws = useActiveWorkspace();
  const navigate = useNavigate();
  const { openCreateWorkspace } = useShell();
  return (
    <Menu
      label="Switch workspace"
      align="start"
      className="w-full"
      header={<p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">Workspaces</p>}
      items={[
        ...state.workspaces.map((w) => ({
          label: w.name,
          icon: w.icon,
          checked: w.id === ws.id,
          onSelect: () => {
            if (w.id === ws.id) return;
            update((s) => {
              s.activeWorkspaceId = w.id;
              s.activeConversationId = s.conversations.find((c) => c.workspaceId === w.id)?.id ?? null;
            });
            toast(`Switched to ${w.name}`, "info");
          },
        })),
        "divider" as const,
        { label: "New workspace", icon: "plus" as IconName, onSelect: openCreateWorkspace },
        { label: "Manage workspaces", icon: "settings" as IconName, onSelect: () => navigate("/workspaces") },
      ]}
      trigger={({ toggle, ref, props }) => (
        <button
          ref={ref}
          type="button"
          onClick={toggle}
          {...props}
          aria-label={`Current workspace: ${ws.name}. Switch workspace`}
          title={collapsed ? `Workspace: ${ws.name}` : undefined}
          className={cx("flex w-full items-center gap-3 rounded-[14px] border border-hairline-strong bg-surface text-left transition-colors hover:border-silver/60", collapsed ? "justify-center p-1.5" : "p-2 pr-3")}
        >
          <WsIcon icon={ws.icon} color={ws.color} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] uppercase tracking-[0.16em] text-text-soft">Workspace</span>
                <span className="block truncate text-sm text-white">{ws.name}</span>
              </span>
              <Icon name="chevron" size={16} className="text-text-soft" />
            </>
          )}
        </button>
      )}
    />
  );
}

function UserMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { state, reset, toast } = useStore();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const [signOut, setSignOut] = useState(false);
  const { name, email } = state.settings.profile;
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "NF";
  const go = (to: string) => {
    onNavigate?.();
    navigate(to);
  };
  return (
    <>
      <Menu
        label="Account"
        align="start"
        placement="top"
        className={collapsed ? "" : "w-full"}
        header={
          <div className="px-3 pb-2 pt-2">
            <p className="truncate text-sm text-white">{name}</p>
            <p className="truncate text-xs text-text-soft">{email}</p>
          </div>
        }
        items={[
          { label: "Profile", icon: "user", onSelect: () => go("/settings#profile") },
          { label: "Appearance", icon: "palette", onSelect: () => go("/settings#appearance") },
          { label: "Privacy", icon: "shield", onSelect: () => go("/settings#privacy") },
          "divider",
          { label: "Reset prototype data", icon: "refresh", onSelect: () => setConfirmReset(true) },
          { label: "Sign out", icon: "logout", onSelect: () => setSignOut(true) },
        ]}
        trigger={({ toggle, ref, props }) => (
          <button
            ref={ref}
            type="button"
            onClick={toggle}
            {...props}
            aria-label={`Account menu for ${name}`}
            className={cx("flex min-h-11 items-center gap-3 rounded-[12px] text-left transition-colors hover:bg-surface", collapsed ? "justify-center p-1" : "w-full p-2")}
          >
            <span className="nf-sheen grid grid-cols-1 size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-bg">{initials}</span>
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-platinum">{name}</span>
                <span className="block truncate text-xs text-text-soft">{email}</span>
              </span>
            )}
          </button>
        )}
      />
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset prototype data?"
        body="This restores the sample workspaces, conversations, memories and courses. Only this browser's prototype data is affected."
        confirmLabel="Reset data"
        onConfirm={() => {
          reset();
          setConfirmReset(false);
          toast("Prototype data reset to the sample set");
          go("/");
        }}
      />
      <Dialog
        open={signOut}
        onClose={() => setSignOut(false)}
        title="Sign out is simulated"
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setSignOut(false)}>
            Got it
          </Button>
        }
      >
        <p className="text-[15px] leading-relaxed text-text-soft">
          This prototype has no accounts. In the real NIGHTFALL app, signing out ends your session on the server. Your prototype data stays in this browser.
        </p>
      </Dialog>
    </>
  );
}

/* ---------------- Mobile drawer ---------------- */
function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div aria-hidden="true" className="nf-fade absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Navigation" className="nf-slide absolute inset-y-0 left-0 w-[min(86vw,300px)] border-r border-hairline bg-bg shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close navigation" title="Close" className="absolute right-2 top-2.5 z-10 grid grid-cols-1 size-11 place-items-center rounded-full text-text-soft hover:bg-surface hover:text-platinum">
          <Icon name="close" size={18} />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}

/* ---------------- Top bar ---------------- */
function TopBar({ section, onMenu }: { section: (typeof NAV)[number]; onMenu: () => void }) {
  const ws = useActiveWorkspace();
  const { openSearch } = useShell();
  return (
    <div className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-hairline bg-bg/85 px-2 backdrop-blur sm:px-4 lg:px-8">
      <IconButton icon="menu" label="Open navigation" onClick={onMenu} className="lg:hidden" />
      <div className="lg:hidden">
        <Link to="/" aria-label="NIGHTFALL home">
          <Logo compact />
        </Link>
      </div>
      <nav aria-label="Breadcrumb" className="ml-1 hidden min-w-0 flex-1 sm:block">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm text-text-soft">
          <li className="flex min-w-0 items-center gap-1.5">
            <Link to="/workspaces" className="flex min-w-0 items-center gap-1.5 rounded-md px-1 hover:text-platinum">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: ws.color }} />
              <span className="truncate">{ws.name}</span>
            </Link>
          </li>
          <li aria-hidden="true">
            <Icon name="chevronRight" size={14} />
          </li>
          <li aria-current="page" className="truncate text-platinum">
            {section.label}
          </li>
        </ol>
      </nav>
      <div className="flex-1 sm:hidden" />
      <button
        type="button"
        onClick={openSearch}
        aria-label="Search everything"
        className="hidden h-10 items-center gap-2 rounded-full border border-hairline-strong bg-surface pl-3.5 pr-2 text-sm text-text-soft transition-colors hover:border-silver/60 hover:text-platinum md:flex md:w-64"
      >
        <Icon name="search" size={16} />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="rounded-md border border-hairline-strong px-1.5 py-0.5 text-[11px] text-text-soft">Ctrl K</kbd>
      </button>
      <IconButton icon="search" label="Search everything" onClick={openSearch} className="md:hidden" />
      <Notifications />
    </div>
  );
}

function Notifications() {
  const { state, update } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const unread = state.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="nf-notifications"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        title="Notifications"
        className="relative grid grid-cols-1 size-11 place-items-center rounded-full text-text-soft hover:bg-surface-raised hover:text-platinum"
      >
        <Icon name="bell" size={19} />
        {unread > 0 && <span className="absolute right-2 top-2 grid grid-cols-1 min-w-4 place-items-center rounded-full bg-[color:var(--nf-accent)] px-1 text-[10px] font-semibold text-bg">{unread}</span>}
      </button>
      {open && (
        <div id="nf-notifications" role="region" aria-label="Notifications" className="nf-pop fixed inset-x-3 top-16 z-50 rounded-[var(--radius-md)] border border-hairline-strong bg-[#0e0e0e] shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <p className="text-sm text-white">Notifications</p>
            <button
              type="button"
              disabled={!unread}
              onClick={() => update((s) => s.notifications.forEach((n) => (n.read = true)))}
              className="rounded-full px-2 py-1 text-xs text-text-soft hover:text-platinum disabled:opacity-40"
            >
              Mark all as read
            </button>
          </div>
          {state.notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-text-soft">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto p-1.5">
              {state.notifications.map((n) => (
                <li key={n.id} className="group flex items-start gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      update((s) => {
                        const x = s.notifications.find((y) => y.id === n.id);
                        if (x) x.read = true;
                      });
                      setOpen(false);
                      navigate(n.to);
                    }}
                    className="flex min-w-0 flex-1 gap-3 rounded-[10px] px-3 py-2.5 text-left hover:bg-surface-raised"
                  >
                    <span aria-hidden="true" className={cx("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-[color:var(--nf-accent)]")} />
                    <span className="min-w-0">
                      <span className={cx("block text-sm", n.read ? "text-text-soft" : "text-white")}>
                        {n.title}
                        {!n.read && <span className="sr-only"> (unread)</span>}
                      </span>
                      <span className="block text-[13px] text-text-soft">{n.body}</span>
                      <span className="mt-0.5 block text-xs text-text-muted">{timeAgo(n.at)}</span>
                    </span>
                  </button>
                  <IconButton icon="close" size={14} label={`Dismiss “${n.title}”`} onClick={() => update((s) => void (s.notifications = s.notifications.filter((y) => y.id !== n.id)))} className="size-9" />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- Command palette (global search) ---------------- */
interface Result {
  id: string;
  group: string;
  label: string;
  sub?: string;
  icon: IconName;
  run: () => void;
}

function CommandPalette({ open, onClose, onGo }: { open: boolean; onClose: () => void; onGo: (to: string) => void }) {
  const { state, update } = useStore();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const close = () => {
    setQ("");
    setSel(0);
    onClose();
  };

  const results = useMemo<Result[]>(() => {
    const t = q.trim().toLowerCase();
    const has = (...s: string[]) => !t || s.some((x) => x.toLowerCase().includes(t));
    const go = (to: string, fn?: () => void) => () => {
      fn?.();
      onGo(to);
    };
    const r: Result[] = [];
    NAV.filter((n) => has(n.label)).forEach((n) => r.push({ id: `nav${n.to}`, group: "Go to", label: n.label, icon: n.icon, run: go(n.to) }));
    if (!t) return r;
    state.conversations
      .filter((c) => has(c.title, ...c.messages.map((m) => m.text)))
      .slice(0, 5)
      .forEach((c) =>
        r.push({
          id: c.id,
          group: "Conversations",
          label: c.title,
          sub: state.workspaces.find((w) => w.id === c.workspaceId)?.name,
          icon: "chat",
          run: go("/assistant", () =>
            update((s) => {
              s.activeWorkspaceId = c.workspaceId;
              s.activeConversationId = c.id;
            }),
          ),
        }),
      );
    state.workspaces.filter((w) => has(w.name, w.description)).forEach((w) => r.push({ id: w.id, group: "Workspaces", label: w.name, sub: w.description, icon: w.icon, run: go("/workspaces", () => update((s) => void (s.activeWorkspaceId = w.id))) }));
    state.memories.filter((m) => has(m.text)).slice(0, 5).forEach((m) => r.push({ id: m.id, group: "Memory", label: m.text, icon: "memory", run: go("/memory") }));
    state.courses.forEach((c) => {
      if (has(c.name, c.code, ...c.topics.map((x) => x.name))) r.push({ id: c.id, group: "Courses", label: `${c.code} · ${c.name}`, sub: c.lecturer, icon: "graduation", run: go(`/university`) });
      c.documents.filter((d) => has(d.name)).forEach((d) => r.push({ id: d.id, group: "Documents", label: d.name, sub: c.name, icon: "file", run: go("/university") }));
    });
    state.integrations.filter((i) => has(i.name, i.description)).slice(0, 4).forEach((i) => r.push({ id: i.id, group: "Tools", label: i.name, sub: i.connected ? "Connected" : "Not connected", icon: i.icon, run: go("/tools") }));
    state.activity.filter((a) => has(a.title, a.detail)).slice(0, 4).forEach((a) => r.push({ id: a.id, group: "Activity", label: a.title, sub: timeAgo(a.at), icon: "clock", run: go("/activity") }));
    return r;
  }, [q, state, onGo, update]);

  const choose = (i: number) => {
    const r = results[i];
    if (!r) return;
    close();
    r.run();
  };

  let lastGroup = "";
  return (
    <Dialog open={open} onClose={close} title="Search" description="Conversations, workspaces, memories, courses, documents and tools." size="lg">
      <div className="relative">
        <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-soft" />
        <input
          data-autofocus
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls="nf-search-results"
          aria-activedescendant={results[sel] ? `sr-${results[sel].id}` : undefined}
          aria-label="Search NIGHTFALL"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSel((s) => Math.min(s + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSel((s) => Math.max(s - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(sel);
            }
          }}
          placeholder="Try “eigen”, “Zanzibar” or “lecture”"
          className="h-12 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-surface pl-10 pr-3 text-[15px] text-platinum placeholder:text-text-muted focus:border-silver focus:outline-none"
        />
      </div>
      {results.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-platinum">No results for “{q}”</p>
          <p className="mt-1 text-sm text-text-soft">Try a shorter word, or check the spelling.</p>
        </div>
      ) : (
        <ul ref={listRef} id="nf-search-results" role="listbox" aria-label="Search results" className="mt-4 space-y-0.5">
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <li key={`${r.group}-${r.id}`} role="none">
                {header && <p className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">{header}</p>}
                <div
                  id={`sr-${r.id}`}
                  role="option"
                  aria-selected={i === sel}
                  onMouseEnter={() => setSel(i)}
                  onClick={() => choose(i)}
                  className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2", i === sel ? "bg-surface-raised text-white" : "text-platinum")}
                >
                  <Icon name={r.icon} size={16} className="shrink-0 text-text-soft" />
                  <span className="min-w-0 flex-1 truncate text-sm">{r.label}</span>
                  {r.sub && <span className="hidden max-w-[40%] truncate text-xs text-text-soft sm:block">{r.sub}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
