"use client";

import { useActionState, useState } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { idleState } from "@/lib/form-state";
import { WORKSPACE_COLORS, type WorkspaceColor } from "@/lib/starters";
import {
  addListAction,
  deleteWorkspaceForeverAction,
  removeListAction,
  renameListAction,
  updateWorkspaceAction,
} from "@/server/actions/workspaces";

type T = Pick<Dictionary, "wsSettings" | "errors" | "colors" | "create" | "workspaces">;

/* ------------------------------------------------------- name/description/colour -- */
export function WorkspaceDetailsForm({
  t,
  ws,
}: {
  t: T;
  ws: { id: string; name: string; description: string | null; color: WorkspaceColor };
}) {
  const [state, action] = useActionState(updateWorkspaceAction, idleState);
  const [color, setColor] = useState<WorkspaceColor>(ws.color);
  const fe = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  return (
    <form action={action} className="grid gap-6" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      {state.status === "success" && <FormAlert tone="success">{t.wsSettings.saved}</FormAlert>}
      <input type="hidden" name="id" value={ws.id} />
      <input type="hidden" name="color" value={color} />
      <TextField label={t.wsSettings.name} name="name" required maxLength={60} defaultValue={ws.name} error={fe("name")} />
      <label className="grid gap-2 text-sm">
        <span className="text-platinum">{t.wsSettings.description}</span>
        <textarea
          name="description"
          rows={3}
          maxLength={500}
          defaultValue={ws.description ?? ""}
          className="w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-4 py-3 text-[15px] text-platinum focus:border-silver focus:outline-none"
        />
        {fe("description") && <span className="text-xs text-danger">{fe("description")}</span>}
      </label>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm text-platinum">{t.create.look}</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(WORKSPACE_COLORS) as WorkspaceColor[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={cx(
                "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm",
                color === c ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
              )}
            >
              <span aria-hidden="true" className="size-3 rounded-full" style={{ background: WORKSPACE_COLORS[c] }} />
              {t.colors[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <SubmitButton label={t.wsSettings.save} pendingLabel={t.wsSettings.saving} />
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ lists -- */
export function ListsManager({ t, workspaceId, lists }: { t: T; workspaceId: string; lists: Array<{ id: string; name: string }> }) {
  const [state, add] = useActionState(addListAction, idleState);
  const [formKey, setFormKey] = useState(0);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.status === "success") setFormKey((k) => k + 1);
  }
  return (
    <div className="grid gap-4">
      <ul className="grid gap-2">
        {lists.map((l) => (
          <ListRow key={l.id} t={t} list={l} />
        ))}
      </ul>
      <form action={add} key={formKey} className="flex flex-wrap items-start gap-2" noValidate>
        <input type="hidden" name="workspaceId" value={workspaceId} />
        <div className="min-w-0 flex-1">
          <TextField
            label={t.wsSettings.addList}
            name="name"
            maxLength={40}
            placeholder={t.create.listName}
            defaultValue={state.status === "error" ? (state.values?.name ?? "") : ""}
            error={state.status === "error" ? (state.fields?.name ? t.errors[state.fields.name] : state.error ? t.errors[state.error] : undefined) : undefined}
          />
        </div>
        <div className="pt-7">
          <SubmitButton label={t.wsSettings.addList} pendingLabel={t.wsSettings.saving} variant="secondary" />
        </div>
      </form>
    </div>
  );
}

function ListRow({ t, list }: { t: T; list: { id: string; name: string } }) {
  const [state, rename] = useActionState(renameListAction, idleState);
  const err = state.status === "error" ? (state.fields?.name ? t.errors[state.fields.name] : state.error ? t.errors[state.error] : undefined) : undefined;
  return (
    <li className="rounded-[var(--radius-sm)] border border-hairline p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="list" size={16} className="ml-1 shrink-0 text-text-soft" />
        <form action={rename} className="flex min-w-0 flex-1 items-center gap-2">
          <input type="hidden" name="id" value={list.id} />
          <label className="sr-only" htmlFor={`ln-${list.id}`}>
            {t.create.listName}
          </label>
          <input
            id={`ln-${list.id}`}
            name="name"
            defaultValue={list.name}
            maxLength={40}
            className="h-11 min-w-0 flex-1 rounded-[10px] border border-transparent bg-transparent px-2 text-[15px] text-platinum hover:border-hairline-strong focus:border-silver focus:outline-none"
          />
          <SubmitButton label={t.wsSettings.rename} pendingLabel={t.wsSettings.saving} variant="secondary" className="h-9 px-4" />
        </form>
        <form action={removeListAction}>
          <input type="hidden" name="id" value={list.id} />
          <button
            type="submit"
            className="grid size-11 place-items-center rounded-full text-text-soft hover:bg-surface hover:text-danger"
            aria-label={format(t.create.removeList, { name: list.name })}
            title={t.wsSettings.removeList}
          >
            <Icon name="trash" size={16} />
          </button>
        </form>
      </div>
      {err && <p className="mt-1 px-2 text-xs text-danger">{err}</p>}
      {state.status === "success" && <p className="mt-1 px-2 text-xs text-success">{t.wsSettings.saved}</p>}
    </li>
  );
}

/* ------------------------------------------------------- delete forever -- */
export function DeleteForeverForm({ t, id, name }: { t: Pick<Dictionary, "wsSettings" | "errors">; id: string; name: string }) {
  const [state, action] = useActionState(deleteWorkspaceForeverAction, idleState);
  return (
    <form action={action} className="grid gap-3" noValidate>
      <p className="text-sm text-platinum">{format(t.wsSettings.deleteForeverHint, { name })}</p>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <input type="hidden" name="id" value={id} />
      <TextField
        label={t.wsSettings.typeName}
        name="confirmName"
        autoComplete="off"
        placeholder={name}
        error={state.status === "error" && state.fields?.confirmName ? t.errors.confirmName : undefined}
      />
      <div>
        <SubmitButton label={t.wsSettings.deleteForever} pendingLabel={t.wsSettings.saving} variant="danger" />
      </div>
    </form>
  );
}
