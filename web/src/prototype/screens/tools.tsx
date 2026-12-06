"use client";

import { useMemo, useRef, useState } from "react";
import type { Integration } from "../data";
import { Icon } from "../icons";
import { useStore } from "../store";
import { Button, ConfirmDialog, Dialog, Empty, PageTitle, Pill, SearchInput, Select, SimBadge, Switch, Tabs, cx } from "../ui";

type Filter = "all" | "connected" | "available";

export function ToolsScreen() {
  const { state, update, toast, log } = useStore();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState<Integration | null>(null);
  const failedOnce = useRef(new Set<string>());
  const open = state.integrations.find((i) => i.id === openId) ?? null;
  const categories = Array.from(new Set(state.integrations.map((i) => i.category)));

  const list = useMemo(
    () =>
      state.integrations.filter(
        (i) =>
          (filter === "all" || (filter === "connected" ? i.connected : !i.connected)) &&
          (category === "all" || i.category === category) &&
          (!q.trim() || `${i.name} ${i.description} ${i.category}`.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [state.integrations, filter, category, q],
  );

  const connect = (i: Integration) => {
    setErrorId(null);
    setConnecting(i.id);
    setTimeout(() => {
      setConnecting(null);
      // The code host fails on the first attempt to demonstrate the error state.
      if (i.id === "github" && !failedOnce.current.has(i.id)) {
        failedOnce.current.add(i.id);
        setErrorId(i.id);
        toast(`Couldn't connect ${i.name}. Nothing was changed — try again.`, "danger");
        return;
      }
      update((s) => {
        const x = s.integrations.find((y) => y.id === i.id);
        if (x) x.connected = true;
      });
      log({ kind: "tool", title: `Connected ${i.name}`, detail: i.availability === "simulated" ? "Simulated connection" : "Shown as connected (live in the main app)" });
      toast(`${i.name} connected (simulated)`);
    }, 1200);
  };
  const disconnect = (i: Integration) => {
    update((s) => {
      const x = s.integrations.find((y) => y.id === i.id);
      if (x) x.connected = false;
    });
    log({ kind: "tool", title: `Disconnected ${i.name}`, detail: "Simulated" });
    toast(`${i.name} disconnected`);
    setDisconnecting(null);
  };

  const action = (i: Integration, full = false) =>
    connecting === i.id ? (
      <Button size="sm" variant="secondary" disabled aria-busy="true" className={full ? "w-full" : ""}>
        <span className="nf-spin size-3.5 rounded-full border-2 border-text-soft border-t-transparent" aria-hidden="true" /> Connecting…
      </Button>
    ) : i.connected ? (
      <Button size="sm" variant="ghost" onClick={() => setDisconnecting(i)} className={full ? "w-full" : ""}>
        Disconnect
      </Button>
    ) : (
      <Button size="sm" variant={errorId === i.id ? "danger" : "primary"} icon={errorId === i.id ? "refresh" : "plug"} onClick={() => connect(i)} className={full ? "w-full" : ""}>
        {errorId === i.id ? "Try again" : "Connect"}
      </Button>
    );

  return (
    <div>
      <PageTitle title="Tools & integrations" description="Give the assistant access to apps you choose. You can disconnect at any time." />

      <div className="mb-6 grid grid-cols-1 gap-3 rounded-[var(--radius-md)] border border-hairline bg-surface p-4 text-[13px] leading-relaxed text-text-soft sm:grid-cols-2">
        <p className="flex gap-2.5">
          <SimBadge />
          <span>Connecting only changes a setting in this browser. No account is linked and no data is read.</span>
        </p>
        <p className="flex gap-2.5">
          <Pill tone="success">Live in app</Pill>
          <span>Exists in the real NIGHTFALL app today (tasks &amp; reminders), but isn&apos;t wired into this prototype.</span>
        </p>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder="Search tools" label="Search tools" className="flex-1" />
        <div className="sm:w-52">
          <label htmlFor="tool-cat" className="sr-only">Category</label>
          <Select id="tool-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </div>
      </div>
      <Tabs<Filter>
        label="Connection status"
        value={filter}
        onChange={setFilter}
        tabs={[
          { value: "all", label: "All", count: state.integrations.length },
          { value: "connected", label: "Connected", count: state.integrations.filter((i) => i.connected).length },
          { value: "available", label: "Not connected", count: state.integrations.filter((i) => !i.connected).length },
        ]}
      />
      <div role="tabpanel" id={`panel-${filter}`} aria-labelledby={`tab-${filter}`} className="mt-5">
        {list.length === 0 ? (
          <Empty icon="plug" title="No tools match" body="Try a different search or category." action={<Button onClick={() => { setQ(""); setFilter("all"); setCategory("all"); }}>Clear filters</Button>} />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((i) => (
              <li key={i.id} className={cx("nf-card flex flex-col p-4", errorId === i.id && "border-danger/40")}>
                <div className="flex items-start gap-3">
                  <span className="grid grid-cols-1 size-11 shrink-0 place-items-center rounded-[14px] border border-hairline-strong text-silver">
                    <Icon name={i.icon} size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[15px] text-white">{i.name}</h2>
                    <p className="text-xs text-text-soft">{i.category}</p>
                  </div>
                  {i.availability === "live-in-app" ? <Pill tone="success">Live in app</Pill> : <SimBadge />}
                </div>
                <p className="mt-3 flex-1 text-[13px] leading-relaxed text-text-soft">{i.description}</p>
                {errorId === i.id && (
                  <p role="alert" className="mt-2 flex items-center gap-1.5 text-[13px] text-danger">
                    <Icon name="alert" size={14} /> Connection failed (simulated).
                  </p>
                )}
                <div className="mt-4 flex items-center gap-2">
                  <span className={cx("flex items-center gap-1.5 text-xs", i.connected ? "text-success" : "text-text-soft")}>
                    <span aria-hidden="true" className={cx("size-1.5 rounded-full", i.connected ? "bg-success" : "bg-text-muted")} />
                    {i.connected ? "Connected" : "Not connected"}
                  </span>
                  <span className="flex-1" />
                  <Button size="sm" variant="ghost" onClick={() => setOpenId(i.id)} aria-label={`Details for ${i.name}`}>
                    Details
                  </Button>
                  {action(i)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={!!open} onClose={() => setOpenId(null)} title={open?.name ?? ""} description={open?.category} side>
        {open && (
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="grid grid-cols-1 size-14 place-items-center rounded-[16px] border border-hairline-strong text-silver">
                <Icon name={open.icon} size={24} />
              </span>
              <div className="flex flex-wrap gap-2">
                {open.availability === "live-in-app" ? <Pill tone="success">Live in app</Pill> : <SimBadge />}
                <Pill tone={open.connected ? "success" : "neutral"}>{open.connected ? "Connected" : "Not connected"}</Pill>
              </div>
            </div>
            <p className="text-[15px] leading-relaxed text-platinum">{open.description}</p>
            <section>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">What it can do</h3>
              <ul className="space-y-2">
                {open.permissions.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 text-sm text-platinum">
                    <Icon name="check" size={15} className="text-success" /> {p}
                  </li>
                ))}
              </ul>
              {state.settings.permissions.toolsNeedConfirm && <p className="mt-3 text-[13px] text-text-soft">The assistant asks before taking any action with this tool (Settings → Workspace permissions).</p>}
            </section>
            <section>
              <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-soft">Allowed in workspaces</h3>
              <ul className="divide-y divide-hairline">
                {state.workspaces.map((w) => (
                  <li key={w.id}>
                    <Switch
                      label={w.name}
                      checked={w.tools.includes(open.id)}
                      onChange={(v) => {
                        update((s) => {
                          const x = s.workspaces.find((y) => y.id === w.id);
                          if (x) x.tools = v ? [...x.tools, open.id] : x.tools.filter((t) => t !== open.id);
                        });
                        toast(`${open.name} ${v ? "allowed in" : "removed from"} ${w.name}`);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-[var(--radius-sm)] border border-hairline bg-surface p-4 text-[13px] leading-relaxed text-text-soft">
              {open.availability === "live-in-app"
                ? "NIGHTFALL Tasks is a real feature of the main app (Supabase-backed). This prototype shows the connection state only and does not read your real tasks."
                : "This integration is a simulation. A real version would ask you to sign in with the provider and approve these permissions."}
            </section>
            {action(open, true)}
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={!!disconnecting}
        onClose={() => setDisconnecting(null)}
        title={`Disconnect ${disconnecting?.name}?`}
        body="The assistant will stop using it in every workspace. You can connect again later."
        confirmLabel="Disconnect"
        onConfirm={() => disconnecting && disconnect(disconnecting)}
      />
    </div>
  );
}
