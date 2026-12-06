"use client";

import { Icon, type IconName } from "../icons";
import { Link, useNavigate } from "../nav";
import { useShell } from "../shell";
import { daysUntil, timeAgo, useActiveWorkspace, useStore } from "../store";
import { Button, Panel, SectionLabel, WsDot, WsIcon, cx } from "../ui";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeScreen() {
  const { state, update } = useStore();
  const ws = useActiveWorkspace();
  const navigate = useNavigate();
  const { openSearch, openCreateWorkspace } = useShell();
  const first = state.settings.profile.name.split(" ")[0] || "there";
  const nextExam = [...state.courses].filter((c) => daysUntil(c.examDate) >= 0).sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  const recent = [...state.conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  const wsName = (id: string) => state.workspaces.find((w) => w.id === id);

  const startChat = (prompt?: string) => {
    update((s) => {
      s.activeConversationId = null;
    });
    navigate(prompt ? `/assistant?q=${encodeURIComponent(prompt)}` : "/assistant");
  };

  const actions: { label: string; sub: string; icon: IconName; run: () => void }[] = [
    { label: "Ask anything", sub: "Start a new conversation", icon: "chat", run: () => startChat() },
    { label: "Upload a lecture", sub: "Add notes to a course", icon: "upload", run: () => navigate("/university") },
    { label: "Save a memory", sub: "Something NIGHTFALL should know", icon: "memory", run: () => navigate("/memory?add=1") },
    { label: "New workspace", sub: "A separate space with its own AI", icon: "plus", run: openCreateWorkspace },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-text-soft">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="mt-3 text-4xl font-light tracking-tight text-white sm:text-5xl">
            {greeting()}, <span className="nf-sheen-text">{first}</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-text-soft">
            You&apos;re in <span className="text-platinum">{ws.name}</span>. {ws.personality.name} is ready
            {nextExam ? ` — ${nextExam.name} exam in ${daysUntil(nextExam.examDate)} days.` : "."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon="search" onClick={openSearch}>
            Search
          </Button>
          <Button variant="primary" icon="chat" onClick={() => startChat()}>
            Ask {ws.personality.name}
          </Button>
        </div>
      </header>

      {/* Ask bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = new FormData(e.currentTarget).get("q")?.toString().trim();
          startChat(v || undefined);
        }}
        className="nf-card flex items-center gap-2 p-2 pl-4"
      >
        <Icon name="sparkles" size={18} className="shrink-0 text-[color:var(--nf-accent)]" />
        <label htmlFor="home-ask" className="sr-only">
          Ask NIGHTFALL
        </label>
        <input id="home-ask" name="q" placeholder={`Ask ${ws.personality.name} anything…`} className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-platinum placeholder:text-text-muted focus:outline-none" />
        <Button type="submit" variant="primary" size="sm" icon="send" aria-label="Send question">
          <span className="hidden sm:inline">Ask</span>
        </Button>
      </form>

      <section aria-labelledby="qa">
        <SectionLabel>
          <span id="qa">Quick actions</span>
        </SectionLabel>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.run} className="nf-card group flex min-h-28 flex-col justify-between p-4 text-left transition-colors hover:border-hairline-strong">
              <span className="grid grid-cols-1 size-10 place-items-center rounded-full border border-hairline-strong text-silver transition-colors group-hover:text-white">
                <Icon name={a.icon} size={18} />
              </span>
              <span className="mt-4">
                <span className="block text-[15px] text-white">{a.label}</span>
                <span className="block text-[13px] text-text-soft">{a.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section aria-labelledby="rc" className="lg:col-span-3">
          <SectionLabel action={<Link to="/assistant" className="rounded-full px-2 py-1 text-xs text-text-soft hover:text-platinum">All conversations</Link>}>
            <span id="rc">Recent conversations</span>
          </SectionLabel>
          <Panel className="p-2">
            <ul>
              {recent.map((c) => {
                const w = wsName(c.workspaceId);
                const last = c.messages[c.messages.length - 1];
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        update((s) => {
                          s.activeWorkspaceId = c.workspaceId;
                          s.activeConversationId = c.id;
                        });
                        navigate("/assistant");
                      }}
                      className="flex w-full items-start gap-3 rounded-[14px] px-3 py-3 text-left transition-colors hover:bg-surface-raised"
                    >
                      <Icon name="chat" size={17} className="mt-0.5 shrink-0 text-text-soft" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] text-platinum">{c.title}</span>
                        <span className="block truncate text-[13px] text-text-soft">{last?.text.replace(/[*_]/g, "").slice(0, 90)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-text-soft">
                        {timeAgo(c.updatedAt)}
                        {w && (
                          <span className="flex items-center gap-1.5">
                            <WsDot color={w.color} />
                            {w.name}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </section>

        <section aria-labelledby="wo" className="lg:col-span-2">
          <SectionLabel action={<Link to="/workspaces" className="rounded-full px-2 py-1 text-xs text-text-soft hover:text-platinum">Manage</Link>}>
            <span id="wo">Workspaces</span>
          </SectionLabel>
          <div className="space-y-2">
            {state.workspaces.map((w) => {
              const count = state.conversations.filter((c) => c.workspaceId === w.id).length;
              const active = w.id === ws.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update((s) => void (s.activeWorkspaceId = w.id))}
                  className={cx("nf-card flex w-full items-center gap-3 p-3 text-left transition-colors", active ? "border-silver/50" : "hover:border-hairline-strong")}
                >
                  <WsIcon icon={w.icon} color={w.color} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-white">{w.name}</span>
                    <span className="block truncate text-[13px] text-text-soft">
                      {w.personality.name} · {count} conversation{count === 1 ? "" : "s"}
                    </span>
                  </span>
                  {active && <span className="text-[11px] uppercase tracking-[0.14em] text-[color:var(--nf-accent)]">Active</span>}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section aria-labelledby="ra" className="lg:col-span-3">
          <SectionLabel action={<Link to="/activity" className="rounded-full px-2 py-1 text-xs text-text-soft hover:text-platinum">View all</Link>}>
            <span id="ra">Recent activity</span>
          </SectionLabel>
          <Panel>
            <ol className="relative space-y-4 border-l border-hairline pl-5">
              {state.activity.slice(0, 5).map((a) => (
                <li key={a.id} className="relative">
                  <span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2 rounded-full border border-hairline-strong bg-bg" style={{ borderColor: wsName(a.workspaceId)?.color }} />
                  <p className="text-sm text-platinum">{a.title}</p>
                  <p className="text-xs text-text-soft">
                    {wsName(a.workspaceId)?.name ?? "Deleted workspace"} · {timeAgo(a.at)}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
        </section>
        {nextExam && (
          <section aria-labelledby="sp" className="lg:col-span-2">
            <SectionLabel>
              <span id="sp">Study progress</span>
            </SectionLabel>
            <Panel>
              {state.courses.map((c) => {
                const done = c.topics.filter((t) => t.done).length;
                const pct = c.topics.length ? Math.round((done / c.topics.length) * 100) : 0;
                return (
                  <div key={c.id} className="mb-4 last:mb-0">
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate text-platinum">{c.name}</span>
                      <span className="shrink-0 text-xs text-text-soft">{pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-label={`${c.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: c.color }} />
                    </div>
                  </div>
                );
              })}
              <Button variant="ghost" size="sm" className="mt-2 -ml-3" icon="graduation" onClick={() => navigate("/university")}>
                Open University
              </Button>
            </Panel>
          </section>
        )}
      </div>
    </div>
  );
}
