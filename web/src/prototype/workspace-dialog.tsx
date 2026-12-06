"use client";

import { useState, type FormEvent } from "react";
import { TONES, WORKSPACE_COLORS, uid, type Tone, type Workspace } from "./data";
import { Icon, WORKSPACE_ICONS, type IconName } from "./icons";
import { useStore } from "./store";
import { Button, Dialog, Field, TextArea, TextInput, cx } from "./ui";

export function validateWorkspaceName(name: string, all: Workspace[], selfId?: string): string | undefined {
  const n = name.trim();
  if (n.length < 2) return "Give your workspace a name of at least 2 characters.";
  if (n.length > 40) return "Keep the name under 40 characters.";
  if (all.some((w) => w.id !== selfId && w.name.toLowerCase() === n.toLowerCase())) return "You already have a workspace with this name.";
  return undefined;
}

export function CreateWorkspaceDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (id: string) => void }) {
  const { state, update, toast, log } = useStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<IconName>("layers");
  const [color, setColor] = useState(WORKSPACE_COLORS[1]);
  const [tone, setTone] = useState<Tone>("balanced");
  const [error, setError] = useState<string>();
  const [touched, setTouched] = useState(false);

  const reset = () => {
    setName("");
    setDescription("");
    setIcon("layers");
    setColor(WORKSPACE_COLORS[1]);
    setTone("balanced");
    setError(undefined);
    setTouched(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const err = validateWorkspaceName(name, state.workspaces);
    setError(err);
    if (err) return;
    const id = uid("ws");
    const n = name.trim();
    update((s) => {
      s.workspaces.push({
        id,
        name: n,
        icon,
        color,
        description: description.trim(),
        personality: { name: "Nyx", tone },
        instructions: "",
        model: s.settings.ai.defaultModel,
        tools: ["tasks"],
        privacy: "private",
        createdAt: Date.now(),
      });
      s.activeWorkspaceId = id;
      s.activeConversationId = null;
    });
    log({ kind: "workspace", title: `Created workspace ${n}`, detail: `${TONES[tone].label} personality`, workspaceId: id });
    toast(`Workspace “${n}” created and opened`);
    reset();
    onClose();
    onCreated?.(id);
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="New workspace"
      description="A workspace keeps its own conversations, memory and AI settings."
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="create-ws-form">
            Create workspace
          </Button>
        </>
      }
    >
      <form id="create-ws-form" onSubmit={submit} noValidate className="space-y-5">
        <Field label="Name" htmlFor="ws-name" error={touched ? error : undefined} hint="For example: Thesis, Side project, Health">
          <TextInput
            id="ws-name"
            data-autofocus
            value={name}
            invalid={touched && !!error}
            maxLength={60}
            onChange={(e) => {
              setName(e.target.value);
              if (touched) setError(validateWorkspaceName(e.target.value, state.workspaces));
            }}
            placeholder="Workspace name"
          />
        </Field>
        <Field label="What is it for? (optional)" htmlFor="ws-desc">
          <TextArea id="ws-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Writing my final-year project" className="min-h-20" />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-platinum">Icon</legend>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_ICONS.map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Icon ${i}`}
                aria-pressed={icon === i}
                title={i}
                onClick={() => setIcon(i)}
                className={cx("grid size-11 place-items-center rounded-[12px] border transition-colors", icon === i ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum")}
              >
                <Icon name={i} size={18} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-platinum">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cx("grid size-11 place-items-center rounded-full border-2 transition", color === c ? "border-white" : "border-transparent")}
              >
                <span className="size-6 rounded-full" style={{ background: c }} />
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-platinum">AI personality</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(Object.keys(TONES) as Tone[]).map((t) => (
              <label key={t} className={cx("flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border px-3 py-2.5 transition-colors", tone === t ? "border-silver bg-surface-raised" : "border-hairline-strong hover:border-silver/60")}>
                <input type="radio" name="tone" value={t} checked={tone === t} onChange={() => setTone(t)} className="mt-1 accent-[#c0c0c0]" />
                <span>
                  <span className="block text-sm text-platinum">{TONES[t].label}</span>
                  <span className="block text-xs text-text-soft">{TONES[t].blurb}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
