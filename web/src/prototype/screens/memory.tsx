"use client";

import { useEffect, useMemo, useState } from "react";
import { uid, type Memory, type State } from "../data";
import { Icon } from "../icons";
import { consumeParam, Link } from "../nav";
import { timeAgo, useStore } from "../store";
import { Button, ConfirmDialog, Dialog, Empty, Field, IconButton, Menu, PageTitle, Panel, Pill, SearchInput, SectionLabel, Select, Tabs, TextArea, WsDot, cx } from "../ui";

const CATS: { value: Memory["category"] | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "preference", label: "Preferences" },
  { value: "fact", label: "Facts" },
  { value: "goal", label: "Goals" },
  { value: "context", label: "Context" },
];

export function canSee(m: Memory, viewerWsId: string, s: State) {
  if (m.workspaceId === viewerWsId) return true;
  if (!s.settings.permissions.crossWorkspaceMemory) return false;
  const viewer = s.workspaces.find((w) => w.id === viewerWsId);
  if (viewer?.privacy !== "shared-memory") return false;
  return m.sharing === "all" || (Array.isArray(m.sharing) && m.sharing.includes(viewerWsId));
}

export function MemoryScreen() {
  const { state, update, toast, log } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Memory["category"] | "all">("all");
  const [wsFilter, setWsFilter] = useState("all");
  const [editing, setEditing] = useState<Memory | "new" | null>(null);
  const [deleting, setDeleting] = useState<Memory | null>(null);
  const [viewer, setViewer] = useState(state.activeWorkspaceId);
  const wsById = (id: string) => state.workspaces.find((w) => w.id === id);

  useEffect(() => {
    if (consumeParam("add")) {
      const t = setTimeout(() => setEditing("new"), 0);
      return () => clearTimeout(t);
    }
  }, []);

  const list = useMemo(
    () =>
      state.memories.filter(
        (m) => (cat === "all" || m.category === cat) && (wsFilter === "all" || m.workspaceId === wsFilter) && (!q.trim() || m.text.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [state.memories, cat, wsFilter, q],
  );

  const sharingLabel = (m: Memory) =>
    m.sharing === "none" ? "Only this workspace" : m.sharing === "all" ? "All workspaces" : `Shared with ${m.sharing.map((id) => wsById(id)?.name).filter(Boolean).join(", ") || "no one"}`;

  return (
    <div>
      <PageTitle
        title="Memory"
        description="Things NIGHTFALL remembers about you. Each memory belongs to one workspace, and you decide which other workspaces may use it."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setEditing("new")}>
            Add memory
          </Button>
        }
      />

      {!state.settings.privacy.memoryEnabled && (
        <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-sm)] border border-[#d6b98c]/40 px-4 py-3 text-sm text-[#d6b98c]">
          <Icon name="info" size={16} />
          <span className="flex-1">Memory is turned off. The assistant won&apos;t use these memories until you turn it back on.</span>
          <Link to="/settings#privacy" className="underline underline-offset-4">Privacy settings</Link>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <SearchInput value={q} onChange={setQ} placeholder="Search memories" label="Search memories" className="flex-1" />
            <div className="sm:w-52">
              <label htmlFor="mem-ws" className="sr-only">Filter by workspace</label>
              <Select id="mem-ws" value={wsFilter} onChange={(e) => setWsFilter(e.target.value)}>
                <option value="all">All workspaces</option>
                {state.workspaces.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <Tabs label="Memory category" value={cat} onChange={setCat} tabs={CATS.map((c) => ({ ...c, count: c.value === "all" ? state.memories.length : state.memories.filter((m) => m.category === c.value).length }))} />
          <div role="tabpanel" id={`panel-${cat}`} aria-labelledby={`tab-${cat}`}>
            {list.length === 0 ? (
              state.memories.length === 0 ? (
                <Empty icon="memory" title="No memories yet" body="Add facts and preferences — e.g. “I'm vegetarian” — so answers fit you." action={<Button variant="primary" icon="plus" onClick={() => setEditing("new")}>Add your first memory</Button>} />
              ) : (
                <Empty icon="search" title="No memories match" body="Try another word, category or workspace." action={<Button variant="secondary" onClick={() => { setQ(""); setCat("all"); setWsFilter("all"); }}>Clear filters</Button>} />
              )
            ) : (
              <ul className="space-y-2">
                {list.map((m) => {
                  const owner = wsById(m.workspaceId);
                  return (
                    <li key={m.id} className="nf-card flex items-start gap-3 p-4">
                      <Icon name="memory" size={18} className="mt-0.5 shrink-0 text-text-soft" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] leading-relaxed text-platinum">{m.text}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-soft">
                          <Pill>{m.category}</Pill>
                          {owner && (
                            <span className="flex items-center gap-1.5" title="Owner workspace">
                              <WsDot color={owner.color} /> {owner.name}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Icon name={m.sharing === "none" ? "lock" : "share"} size={12} />
                            {sharingLabel(m)}
                          </span>
                          <span>· {timeAgo(m.createdAt)}</span>
                        </div>
                      </div>
                      <Menu
                        label="Memory actions"
                        items={[
                          { label: "Edit", icon: "pencil", onSelect: () => setEditing(m) },
                          { label: m.sharing === "all" ? "Stop sharing" : "Share with all workspaces", icon: "share", onSelect: () => { update((s) => { const x = s.memories.find((y) => y.id === m.id); if (x) x.sharing = m.sharing === "all" ? "none" : "all"; }); toast(m.sharing === "all" ? "Now private to its workspace" : "Shared with all workspaces"); } },
                          "divider",
                          { label: "Delete", icon: "trash", danger: true, onSelect: () => setDeleting(m) },
                        ]}
                        trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" label="Memory actions" onClick={toggle} {...props} className="-mr-2 -mt-2" />}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <aside aria-labelledby="perm-h" className="space-y-4">
          <SectionLabel><span id="perm-h">Who can see what</span></SectionLabel>
          <Panel>
            <label htmlFor="viewer" className="text-sm text-platinum">View as workspace</label>
            <div className="mt-2">
              <Select id="viewer" value={viewer} onChange={(e) => setViewer(e.target.value)}>
                {state.workspaces.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </Select>
            </div>
            <p className="mt-3 text-[13px] text-text-soft">
              The assistant in <span className="text-platinum">{wsById(viewer)?.name}</span> can use{" "}
              <span className="text-white">{state.memories.filter((m) => canSee(m, viewer, state)).length}</span> of {state.memories.length} memories.
            </p>
            <ul className="mt-3 space-y-1.5">
              {state.memories.map((m) => {
                const ok = canSee(m, viewer, state);
                return (
                  <li key={m.id} className={cx("flex items-start gap-2 text-[13px]", ok ? "text-platinum" : "text-text-muted line-through decoration-hairline-strong")}>
                    <Icon name={ok ? "check" : "lock"} size={14} className={cx("mt-0.5 shrink-0", ok ? "text-success" : "")} />
                    <span className="min-w-0 truncate" title={m.text}>{m.text}</span>
                  </li>
                );
              })}
            </ul>
            {!state.settings.permissions.crossWorkspaceMemory && <p className="mt-3 text-xs text-[#d6b98c]">Cross-workspace sharing is off in Settings → Workspace permissions.</p>}
          </Panel>
        </aside>
      </div>

      <MemoryDialog
        memory={editing}
        onClose={() => setEditing(null)}
        onSave={(data) => {
          if (editing === "new") {
            update((s) => void s.memories.unshift({ id: uid("mem"), createdAt: Date.now(), ...data }));
            log({ kind: "memory", title: "Saved a memory", detail: `“${data.text}”`, workspaceId: data.workspaceId });
            toast("Memory saved");
          } else if (editing) {
            update((s) => {
              const x = s.memories.find((y) => y.id === editing.id);
              if (x) Object.assign(x, data);
            });
            toast("Memory updated");
          }
          setEditing(null);
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this memory?"
        body={<>“{deleting?.text}” won&apos;t be used by the assistant any more.</>}
        confirmLabel="Delete memory"
        onConfirm={() => {
          const m = deleting;
          if (!m) return;
          update((s) => void (s.memories = s.memories.filter((x) => x.id !== m.id)));
          setDeleting(null);
          toast("Memory deleted", "success", { label: "Undo", run: () => update((s) => void s.memories.unshift(m)) });
        }}
      />
    </div>
  );
}

function MemoryDialog({ memory, onClose, onSave }: { memory: Memory | "new" | null; onClose: () => void; onSave: (m: Omit<Memory, "id" | "createdAt">) => void }) {
  const { state } = useStore();
  const [text, setText] = useState("");
  const [category, setCategory] = useState<Memory["category"]>("preference");
  const [workspaceId, setWorkspaceId] = useState(state.activeWorkspaceId);
  const [mode, setMode] = useState<"none" | "all" | "some">("none");
  const [some, setSome] = useState<string[]>([]);
  const [err, setErr] = useState<string>();
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const key = memory === "new" ? "new" : memory?.id ?? null;
  if (key !== loadedFor) {
    setLoadedFor(key);
    if (memory && memory !== "new") {
      setText(memory.text);
      setCategory(memory.category);
      setWorkspaceId(memory.workspaceId);
      setMode(memory.sharing === "none" ? "none" : memory.sharing === "all" ? "all" : "some");
      setSome(Array.isArray(memory.sharing) ? memory.sharing : []);
    } else if (memory === "new") {
      setText("");
      setCategory("preference");
      setWorkspaceId(state.activeWorkspaceId);
      setMode("none");
      setSome([]);
    }
    setErr(undefined);
  }

  const max = 280;
  return (
    <Dialog
      open={!!memory}
      onClose={onClose}
      title={memory === "new" ? "Add memory" : "Edit memory"}
      description="Short, specific facts work best."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="memory-form">{memory === "new" ? "Save memory" : "Save changes"}</Button>
        </>
      }
    >
      <form
        id="memory-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const t = text.trim();
          if (t.length < 3) return setErr("Write at least a few words.");
          if (t.length > max) return setErr(`Please shorten by ${t.length - max} characters.`);
          if (mode === "some" && some.length === 0) return setErr("Choose at least one workspace to share with, or pick another option.");
          onSave({ text: t, category, workspaceId, sharing: mode === "some" ? some : mode });
        }}
      >
        <Field label="Memory" htmlFor="mem-text" error={err} hint={`${text.length}/${max} · e.g. “My exams are in December.”`}>
          <TextArea id="mem-text" data-autofocus value={text} invalid={!!err} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="mem-cat">
            <Select id="mem-cat" value={category} onChange={(e) => setCategory(e.target.value as Memory["category"])}>
              <option value="preference">Preference</option>
              <option value="fact">Fact</option>
              <option value="goal">Goal</option>
              <option value="context">Context</option>
            </Select>
          </Field>
          <Field label="Belongs to" htmlFor="mem-owner">
            <Select id="mem-owner" value={workspaceId} onChange={(e) => { setWorkspaceId(e.target.value); setSome((x) => x.filter((id) => id !== e.target.value)); }}>
              {state.workspaces.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-platinum">Who can use it</legend>
          <div className="space-y-2">
            {([
              ["none", "Only the workspace it belongs to"],
              ["all", "All my workspaces"],
              ["some", "Choose workspaces"],
            ] as const).map(([v, l]) => (
              <label key={v} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border border-hairline-strong px-3">
                <input type="radio" name="mem-share" checked={mode === v} onChange={() => setMode(v)} className="accent-[#c0c0c0]" />
                <span className="text-sm text-platinum">{l}</span>
              </label>
            ))}
          </div>
          {mode === "some" && (
            <div className="mt-3 space-y-1 pl-2">
              {state.workspaces.filter((w) => w.id !== workspaceId).map((w) => (
                <label key={w.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-platinum">
                  <input type="checkbox" checked={some.includes(w.id)} onChange={(e) => setSome((x) => (e.target.checked ? [...x, w.id] : x.filter((y) => y !== w.id)))} className="size-4 accent-[#c0c0c0]" />
                  <WsDot color={w.color} /> {w.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
