"use client";

import { useState } from "react";
import { MODELS, TONES, WORKSPACE_COLORS, type ModelId, type Tone, type Workspace } from "../data";
import { Icon, WORKSPACE_ICONS } from "../icons";
import { useNavigate } from "../nav";
import { useShell } from "../shell";
import { timeAgo, useStore } from "../store";
import { Button, ConfirmDialog, Field, Menu, Panel, PageTitle, Pill, SimBadge, Switch, Tabs, TextArea, TextInput, WsIcon, cx, IconButton } from "../ui";
import { validateWorkspaceName } from "../workspace-dialog";

type Tab = "general" | "personality" | "model" | "tools" | "privacy";

export function WorkspacesScreen() {
  const { state, update, toast } = useStore();
  const { openCreateWorkspace } = useShell();
  const [selectedId, setSelectedId] = useState(state.activeWorkspaceId);
  const [tab, setTab] = useState<Tab>("general");
  const [deleting, setDeleting] = useState<Workspace | null>(null);
  const selected = state.workspaces.find((w) => w.id === selectedId) ?? state.workspaces.find((w) => w.id === state.activeWorkspaceId) ?? state.workspaces[0];

  const switchTo = (w: Workspace) => {
    update((s) => {
      s.activeWorkspaceId = w.id;
      s.activeConversationId = s.conversations.find((c) => c.workspaceId === w.id)?.id ?? null;
    });
    toast(`Switched to ${w.name}`, "info");
  };

  return (
    <div>
      <PageTitle
        title="Workspaces"
        description="Each workspace has its own conversations, memory, AI personality, model and tools."
        actions={
          <Button variant="primary" icon="plus" onClick={openCreateWorkspace}>
            New workspace
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
        <ul aria-label="Your workspaces" className="space-y-2">
          {state.workspaces.map((w) => {
            const active = w.id === state.activeWorkspaceId;
            const sel = w.id === selected.id;
            return (
              <li key={w.id} className={cx("nf-card flex items-center gap-1 p-1.5 pr-1 transition-colors", sel ? "border-silver/60" : "hover:border-hairline-strong")}>
                <button type="button" aria-pressed={sel} onClick={() => setSelectedId(w.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-[16px] p-2 text-left">
                  <WsIcon icon={w.icon} color={w.color} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] text-white">{w.name}</span>
                      {active && <Pill tone="accent">Active</Pill>}
                    </span>
                    <span className="block truncate text-[13px] text-text-soft">
                      {w.personality.name} · {MODELS[w.model].label}
                    </span>
                  </span>
                </button>
                <Menu
                  label={`Actions for ${w.name}`}
                  items={[
                    { label: active ? "Already active" : "Switch to this workspace", icon: "check", onSelect: () => !active && switchTo(w) },
                    { label: "Rename", icon: "pencil", onSelect: () => { setSelectedId(w.id); setTab("general"); setTimeout(() => document.getElementById("ws-edit-name")?.focus(), 30); } },
                    { label: "Delete", icon: "trash", danger: true, onSelect: () => setDeleting(w) },
                  ]}
                  trigger={({ toggle, ref, props }) => <IconButton ref={ref} icon="more" label={`Actions for ${w.name}`} onClick={toggle} {...props} />}
                />
              </li>
            );
          })}
        </ul>

        <Panel className="min-w-0 p-0">
          <div className="flex flex-wrap items-center gap-3 px-5 pt-5">
            <WsIcon icon={selected.icon} color={selected.color} size="lg" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-light text-white">{selected.name}</h2>
              <p className="text-[13px] text-text-soft">Created {timeAgo(selected.createdAt)}</p>
            </div>
            {selected.id !== state.activeWorkspaceId ? (
              <Button variant="secondary" size="sm" icon="check" onClick={() => switchTo(selected)}>
                Switch to {selected.name}
              </Button>
            ) : (
              <Pill tone="accent">Active workspace</Pill>
            )}
          </div>
          <div className="mt-4 px-5">
            <Tabs<Tab>
              label="Workspace settings"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "general", label: "General" },
                { value: "personality", label: "Personality" },
                { value: "model", label: "Model" },
                { value: "tools", label: "Tools", count: selected.tools.length },
                { value: "privacy", label: "Privacy" },
              ]}
            />
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-5">
            {/* key forces fresh form state when switching workspaces */}
            {tab === "general" && <GeneralTab key={selected.id} ws={selected} onDelete={() => setDeleting(selected)} />}
            {tab === "personality" && <PersonalityTab key={selected.id} ws={selected} />}
            {tab === "model" && <ModelTab ws={selected} />}
            {tab === "tools" && <ToolsTab ws={selected} />}
            {tab === "privacy" && <PrivacyTab ws={selected} />}
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        body={
          state.workspaces.length <= 1 ? (
            <>You need at least one workspace, so this one can&apos;t be deleted. Create another workspace first.</>
          ) : (
            <>Its conversations and memories will be removed from this browser. This can&apos;t be undone.</>
          )
        }
        requireText={state.workspaces.length > 1 ? deleting?.name : undefined}
        confirmLabel="Delete workspace"
        onConfirm={() => {
          const w = deleting;
          if (!w) return;
          if (state.workspaces.length <= 1) {
            setDeleting(null);
            toast("You need at least one workspace", "danger");
            return;
          }
          update((s) => {
            s.workspaces = s.workspaces.filter((x) => x.id !== w.id);
            s.conversations = s.conversations.filter((c) => c.workspaceId !== w.id);
            s.memories = s.memories.filter((m) => m.workspaceId !== w.id);
            if (s.activeWorkspaceId === w.id) {
              s.activeWorkspaceId = s.workspaces[0].id;
              s.activeConversationId = null;
            }
            s.activity.unshift({ id: `a${Date.now()}`, at: Date.now(), workspaceId: s.activeWorkspaceId, kind: "workspace", title: `Deleted workspace ${w.name}`, detail: "Conversations and memories removed" });
          });
          setDeleting(null);
          setSelectedId(state.workspaces.find((x) => x.id !== w.id)!.id);
          toast(`Workspace “${w.name}” deleted`);
        }}
      />
    </div>
  );
}

function SaveBar({ dirty, onReset }: { dirty: boolean; onReset: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline pt-4">
      {dirty && <span className="mr-auto text-[13px] text-text-soft">You have unsaved changes</span>}
      <Button variant="ghost" disabled={!dirty} onClick={onReset}>
        Discard
      </Button>
      <Button variant="primary" type="submit" disabled={!dirty}>
        Save changes
      </Button>
    </div>
  );
}

function GeneralTab({ ws, onDelete }: { ws: Workspace; onDelete: () => void }) {
  const { state, update, toast, log } = useStore();
  const [name, setName] = useState(ws.name);
  const [description, setDescription] = useState(ws.description);
  const [icon, setIcon] = useState(ws.icon);
  const [color, setColor] = useState(ws.color);
  const [err, setErr] = useState<string>();
  const dirty = name !== ws.name || description !== ws.description || icon !== ws.icon || color !== ws.color;
  const reset = () => {
    setName(ws.name);
    setDescription(ws.description);
    setIcon(ws.icon);
    setColor(ws.color);
    setErr(undefined);
  };
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const e2 = validateWorkspaceName(name, state.workspaces, ws.id);
        setErr(e2);
        if (e2) return;
        const renamed = name.trim() !== ws.name;
        update((s) => {
          const w = s.workspaces.find((x) => x.id === ws.id);
          if (!w) return;
          w.name = name.trim();
          w.description = description.trim();
          w.icon = icon;
          w.color = color;
        });
        if (renamed) log({ kind: "workspace", title: `Renamed workspace to ${name.trim()}`, detail: `Previously “${ws.name}”`, workspaceId: ws.id });
        toast(renamed ? `Renamed to “${name.trim()}”` : "Workspace saved");
      }}
    >
      <Field label="Name" htmlFor="ws-edit-name" error={err}>
        <TextInput id="ws-edit-name" value={name} invalid={!!err} onChange={(e) => { setName(e.target.value); if (err) setErr(validateWorkspaceName(e.target.value, state.workspaces, ws.id)); }} />
      </Field>
      <Field label="Description" htmlFor="ws-edit-desc">
        <TextArea id="ws-edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20" placeholder="What is this workspace for?" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-platinum">Icon and colour</legend>
        <div className="flex flex-wrap gap-2">
          {WORKSPACE_ICONS.map((i) => (
            <button key={i} type="button" aria-label={`Icon ${i}`} aria-pressed={icon === i} title={i} onClick={() => setIcon(i)} className={cx("grid size-11 place-items-center rounded-[12px] border", icon === i ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum")}>
              <Icon name={i} size={18} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {WORKSPACE_COLORS.map((c) => (
            <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className={cx("grid size-11 place-items-center rounded-full border-2", color === c ? "border-white" : "border-transparent")}>
              <span className="size-6 rounded-full" style={{ background: c }} />
            </button>
          ))}
        </div>
      </fieldset>
      <SaveBar dirty={dirty} onReset={reset} />
      <div className="rounded-[var(--radius-sm)] border border-danger/30 p-4">
        <p className="text-sm text-platinum">Delete workspace</p>
        <p className="mt-1 text-[13px] text-text-soft">Removes its conversations and memories from this browser. You&apos;ll be asked to confirm.</p>
        <Button variant="danger" size="sm" icon="trash" className="mt-3" onClick={onDelete}>
          Delete {ws.name}
        </Button>
      </div>
    </form>
  );
}

function PersonalityTab({ ws }: { ws: Workspace }) {
  const { update, toast } = useStore();
  const [pname, setPname] = useState(ws.personality.name);
  const [tone, setTone] = useState<Tone>(ws.personality.tone);
  const [instructions, setInstructions] = useState(ws.instructions);
  const [err, setErr] = useState<string>();
  const max = 1000;
  const dirty = pname !== ws.personality.name || tone !== ws.personality.tone || instructions !== ws.instructions;
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (pname.trim().length < 2) return setErr("The assistant's name needs at least 2 characters.");
        if (instructions.length > max) return;
        setErr(undefined);
        update((s) => {
          const w = s.workspaces.find((x) => x.id === ws.id);
          if (!w) return;
          w.personality = { name: pname.trim(), tone };
          w.instructions = instructions.trim();
        });
        toast("Personality saved");
      }}
    >
      <Field label="Assistant name" htmlFor="p-name" error={err} hint="What you call the assistant in this workspace.">
        <TextInput id="p-name" value={pname} invalid={!!err} onChange={(e) => setPname(e.target.value)} maxLength={24} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-platinum">Tone</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(TONES) as Tone[]).map((t) => (
            <label key={t} className={cx("flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border px-3 py-2.5", tone === t ? "border-silver bg-surface-raised" : "border-hairline-strong hover:border-silver/60")}>
              <input type="radio" name="p-tone" checked={tone === t} onChange={() => setTone(t)} className="mt-1 accent-[#c0c0c0]" />
              <span>
                <span className="block text-sm text-platinum">{TONES[t].label}</span>
                <span className="block text-xs text-text-soft">{TONES[t].blurb}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Custom instructions" htmlFor="p-instr" error={instructions.length > max ? `Please shorten by ${instructions.length - max} characters.` : undefined} hint={`${instructions.length}/${max} · Applied to every conversation in ${ws.name}.`}>
        <TextArea id="p-instr" value={instructions} invalid={instructions.length > max} onChange={(e) => setInstructions(e.target.value)} className="min-h-32" placeholder="e.g. Use simple English. Give an example before the theory." />
      </Field>
      <div className="rounded-[var(--radius-sm)] border border-hairline bg-surface p-4">
        <p className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-text-soft">
          Preview <SimBadge />
        </p>
        <p className="text-sm text-platinum">
          <span className="text-white">{pname || "Assistant"}:</span>{" "}
          {tone === "concise" && "Got it. Three steps: read, practise, review."}
          {tone === "balanced" && "Sure! Let's start with a quick example, then the key idea."}
          {tone === "warm" && "You're doing great — let's take this one small step at a time."}
          {tone === "socratic" && "Before I explain, what do you already know about this?"}
        </p>
      </div>
      <SaveBar dirty={dirty} onReset={() => { setPname(ws.personality.name); setTone(ws.personality.tone); setInstructions(ws.instructions); setErr(undefined); }} />
    </form>
  );
}

function ModelTab({ ws }: { ws: Workspace }) {
  const { update, toast } = useStore();
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-platinum">Preferred model</legend>
      <p className="mb-4 text-[13px] text-text-soft">Saved immediately. Model names are placeholders — no AI provider is connected in this prototype.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(Object.keys(MODELS) as ModelId[]).map((id) => (
          <label key={id} className={cx("flex cursor-pointer flex-col gap-2 rounded-[var(--radius-md)] border p-4 transition-colors", ws.model === id ? "border-silver bg-surface-raised" : "border-hairline-strong hover:border-silver/60")}>
            <span className="flex items-center justify-between">
              <span className="text-[15px] text-white">{MODELS[id].label}</span>
              <input
                type="radio"
                name="model"
                checked={ws.model === id}
                onChange={() => {
                  update((s) => {
                    const w = s.workspaces.find((x) => x.id === ws.id);
                    if (w) w.model = id;
                  });
                  toast(`${ws.name} will use ${MODELS[id].label}`);
                }}
                className="accent-[#c0c0c0]"
              />
            </span>
            <span className="text-[13px] text-text-soft">{MODELS[id].blurb}</span>
            <span className="mt-1 flex gap-1" aria-label={`Speed ${id === "swift" ? 3 : id === "core" ? 2 : 1} of 3`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={cx("h-1 flex-1 rounded-full", i < (id === "swift" ? 3 : id === "core" ? 2 : 1) ? "bg-silver" : "bg-hairline-strong")} />
              ))}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ToolsTab({ ws }: { ws: Workspace }) {
  const { state, update, toast } = useStore();
  const navigate = useNavigate();
  return (
    <div>
      <p className="mb-2 text-[13px] text-text-soft">Choose which tools {ws.personality.name} may use here. Tools that aren&apos;t connected yet can be connected on the Tools page.</p>
      <ul className="divide-y divide-hairline">
        {state.integrations.map((i) => {
          const on = ws.tools.includes(i.id);
          return (
            <li key={i.id} className="flex items-center gap-3">
              <span className="grid grid-cols-1 size-9 shrink-0 place-items-center rounded-full border border-hairline-strong text-silver">
                <Icon name={i.icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <Switch
                  label={i.name}
                  description={i.connected ? "Connected" : "Not connected — turning on will remind you to connect it"}
                  checked={on}
                  onChange={(v) => {
                    update((s) => {
                      const w = s.workspaces.find((x) => x.id === ws.id);
                      if (!w) return;
                      w.tools = v ? [...w.tools, i.id] : w.tools.filter((t) => t !== i.id);
                    });
                    if (v && !i.connected) toast(`${i.name} is allowed here, but not connected yet`, "info", { label: "Connect", run: () => navigate("/tools") });
                    else toast(`${i.name} ${v ? "allowed" : "turned off"} in ${ws.name}`);
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PrivacyTab({ ws }: { ws: Workspace }) {
  const { state, update, toast } = useStore();
  const own = state.memories.filter((m) => m.workspaceId === ws.id);
  const shared = own.filter((m) => m.sharing !== "none").length;
  const convs = state.conversations.filter((c) => c.workspaceId === ws.id).length;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { k: "Conversations", v: convs },
          { k: "Memories", v: own.length },
          { k: "Shared memories", v: shared },
        ].map((x) => (
          <div key={x.k} className="rounded-[var(--radius-sm)] border border-hairline p-4">
            <p className="text-2xl font-light text-white">{x.v}</p>
            <p className="text-[13px] text-text-soft">{x.k}</p>
          </div>
        ))}
      </div>
      <Switch
        label="Allow this workspace to read shared memories"
        description="When off, the assistant here only sees memories created in this workspace."
        checked={ws.privacy === "shared-memory"}
        onChange={(v) => {
          update((s) => {
            const w = s.workspaces.find((x) => x.id === ws.id);
            if (w) w.privacy = v ? "shared-memory" : "private";
          });
          toast(v ? "Shared memories allowed" : "This workspace is now private");
        }}
      />
      <ul className="space-y-2.5 rounded-[var(--radius-sm)] border border-hairline bg-surface p-4 text-[13px] leading-relaxed text-text-soft">
        <li className="flex gap-2.5"><Icon name="lock" size={15} className="mt-0.5 shrink-0 text-silver" /> Prototype data is stored only in this browser (local storage). Nothing is uploaded.</li>
        <li className="flex gap-2.5"><Icon name="shield" size={15} className="mt-0.5 shrink-0 text-silver" /> In the real app, workspaces are protected per account by database row-level security.</li>
        <li className="flex gap-2.5"><Icon name="eye" size={15} className="mt-0.5 shrink-0 text-silver" /> Other workspaces can only see a memory if you share it from the Memory page.</li>
      </ul>
    </div>
  );
}
