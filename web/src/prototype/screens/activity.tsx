"use client";

import { useMemo, useState } from "react";
import type { Activity } from "../data";
import { Icon, type IconName } from "../icons";
import { Link, useNavigate } from "../nav";
import { timeAgo, useStore } from "../store";
import { Button, ConfirmDialog, Dialog, Empty, Menu, PageTitle, Pill, SearchInput, WsDot, cx } from "../ui";

const KIND: Record<Activity["kind"], { label: string; icon: IconName; to: string }> = {
  chat: { label: "Conversation", icon: "chat", to: "/assistant" },
  workspace: { label: "Workspace", icon: "layers", to: "/workspaces" },
  memory: { label: "Memory", icon: "memory", to: "/memory" },
  tool: { label: "Tool", icon: "plug", to: "/tools" },
  course: { label: "Course", icon: "graduation", to: "/university" },
  document: { label: "Document", icon: "file", to: "/university" },
  settings: { label: "Settings", icon: "settings", to: "/settings" },
};

function dayLabel(at: number) {
  const d = new Date(at);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
}

export function ActivityScreen() {
  const { state, update, toast } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [ws, setWs] = useState("all");
  const [kind, setKind] = useState<Activity["kind"] | "all">("all");
  const [open, setOpen] = useState<Activity | null>(null);
  const [clearing, setClearing] = useState(false);
  const wsById = (id: string) => state.workspaces.find((w) => w.id === id);

  const list = useMemo(
    () =>
      [...state.activity]
        .sort((a, b) => b.at - a.at)
        .filter((a) => (ws === "all" || a.workspaceId === ws) && (kind === "all" || a.kind === kind) && (!q.trim() || `${a.title} ${a.detail}`.toLowerCase().includes(q.trim().toLowerCase()))),
    [state.activity, ws, kind, q],
  );
  const groups = list.reduce<{ day: string; items: Activity[] }[]>((acc, a) => {
    const day = dayLabel(a.at);
    const g = acc.find((x) => x.day === day);
    if (g) g.items.push(a);
    else acc.push({ day, items: [a] });
    return acc;
  }, []);
  const wsLabel = ws === "all" ? "All workspaces" : wsById(ws)?.name ?? "Workspace";
  const kinds = Array.from(new Set(state.activity.map((a) => a.kind)));

  return (
    <div>
      <PageTitle
        title="Activity"
        description="A private history of what you and the assistant did, across all workspaces."
        actions={
          <Button variant="ghost" icon="trash" disabled={!state.activity.length} onClick={() => setClearing(true)}>
            Clear history
          </Button>
        }
      />
      {!state.settings.privacy.saveHistory && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-[var(--radius-sm)] border border-[#d6b98c]/40 px-4 py-3 text-sm text-[#d6b98c]">
          <Icon name="info" size={16} /> New activity isn&apos;t being saved. <Link to="/settings#privacy" className="underline underline-offset-4">Change in Privacy</Link>
        </p>
      )}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search history" label="Search history" className="flex-1" />
        <Menu
          label="Filter by workspace"
          items={[
            { label: "All workspaces", checked: ws === "all", onSelect: () => setWs("all") },
            "divider",
            ...state.workspaces.map((w) => ({ label: w.name, icon: w.icon, checked: ws === w.id, onSelect: () => setWs(w.id) })),
          ]}
          trigger={({ toggle, ref, props }) => (
            <button ref={ref} type="button" onClick={toggle} {...props} aria-label={`Workspace filter: ${wsLabel}`} className="flex h-11 items-center gap-2 rounded-[var(--radius-sm)] border border-hairline-strong bg-surface px-3.5 text-sm text-platinum hover:border-silver/60 sm:w-56">
              <Icon name="filter" size={15} className="text-text-soft" />
              <span className="flex-1 truncate text-left">{wsLabel}</span>
              <Icon name="chevron" size={15} className="text-text-soft" />
            </button>
          )}
        />
      </div>
      <div role="group" aria-label="Filter by type" className="nf-chips mb-6 flex gap-2 overflow-x-auto pb-1">
        {(["all", ...kinds] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cx("h-9 shrink-0 rounded-full border px-3.5 text-sm transition-colors", kind === k ? "border-transparent bg-platinum text-bg" : "border-hairline-strong text-text-soft hover:text-platinum")}
          >
            {k === "all" ? "Everything" : KIND[k].label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        state.activity.length === 0 ? (
          <Empty icon="clock" title="No activity yet" body="As you chat, upload documents and change workspaces, a history appears here." action={<Button variant="primary" icon="chat" onClick={() => navigate("/assistant")}>Start a conversation</Button>} />
        ) : (
          <Empty icon="search" title="Nothing matches these filters" action={<Button onClick={() => { setQ(""); setWs("all"); setKind("all"); }}>Clear filters</Button>} />
        )
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.day} aria-label={g.day}>
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-text-soft">{g.day}</h2>
              <ul className="nf-card divide-y divide-hairline p-1">
                {g.items.map((a) => {
                  const w = wsById(a.workspaceId);
                  return (
                    <li key={a.id}>
                      <button type="button" onClick={() => setOpen(a)} className="flex w-full items-center gap-3 rounded-[16px] px-3 py-3 text-left hover:bg-surface-raised">
                        <span className="grid grid-cols-1 size-9 shrink-0 place-items-center rounded-full border border-hairline-strong text-silver">
                          <Icon name={KIND[a.kind].icon} size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-platinum">{a.title}</span>
                          <span className="block truncate text-[13px] text-text-soft">{a.detail}</span>
                        </span>
                        <span className="hidden shrink-0 flex-col items-end gap-1 text-xs text-text-soft sm:flex">
                          {new Date(a.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                          {w && <span className="flex items-center gap-1.5"><WsDot color={w.color} />{w.name}</span>}
                        </span>
                        <Icon name="chevronRight" size={16} className="shrink-0 text-text-soft" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Dialog
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.title ?? ""}
        description={open ? `${KIND[open.kind].label} · ${timeAgo(open.at)}` : undefined}
        footer={
          open && (
            <>
              <Button
                variant="ghost"
                icon="trash"
                onClick={() => {
                  const a = open;
                  update((s) => void (s.activity = s.activity.filter((x) => x.id !== a.id)));
                  setOpen(null);
                  toast("Removed from history", "success", { label: "Undo", run: () => update((s) => void s.activity.push(a)) });
                }}
              >
                Remove
              </Button>
              <Button variant="primary" icon="chevronRight" onClick={() => { const to = KIND[open.kind].to; setOpen(null); navigate(to); }}>
                Open {KIND[open.kind].label.toLowerCase()}
              </Button>
            </>
          )
        }
      >
        {open && (
          <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
            <dt className="text-text-soft">What happened</dt>
            <dd className="text-platinum">{open.detail}</dd>
            <dt className="text-text-soft">Workspace</dt>
            <dd className="flex items-center gap-2 text-platinum">{wsById(open.workspaceId) ? <><WsDot color={wsById(open.workspaceId)!.color} />{wsById(open.workspaceId)!.name}</> : "Deleted workspace"}</dd>
            <dt className="text-text-soft">When</dt>
            <dd className="text-platinum">{new Date(open.at).toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })}</dd>
            <dt className="text-text-soft">Stored</dt>
            <dd className="text-platinum"><Pill>This browser only</Pill></dd>
          </dl>
        )}
      </Dialog>
      <ConfirmDialog
        open={clearing}
        onClose={() => setClearing(false)}
        title="Clear all activity?"
        body="Your history list will be emptied. Conversations, memories and courses are not affected."
        confirmLabel="Clear history"
        onConfirm={() => {
          update((s) => void (s.activity = []));
          setClearing(false);
          toast("Activity history cleared");
        }}
      />
    </div>
  );
}
