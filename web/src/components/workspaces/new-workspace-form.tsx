"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { idleState } from "@/lib/form-state";
import { WORKSPACE_COLORS, type Starter, type WorkspaceColor } from "@/lib/starters";
import { createWorkspaceAction } from "@/server/actions/workspaces";
import { WorkspaceIconBox } from "./workspace-badge";

/**
 * Review step of guided workspace creation (D-017). The proposal (name, lists, colour) is
 * shown as an editable form; nothing exists until the user presses "Create workspace".
 */
export function NewWorkspaceForm({
  t,
  starter,
  proposedName,
  proposedLists,
}: {
  t: Pick<Dictionary, "create" | "errors" | "colors">;
  starter: Starter;
  proposedName: string;
  proposedLists: string[];
}) {
  const [state, action] = useActionState(createWorkspaceAction, idleState);
  const [lists, setLists] = useState(() => proposedLists.map((name, i) => ({ key: i, name })));
  const [nextKey, setNextKey] = useState(proposedLists.length);
  const [color, setColor] = useState<WorkspaceColor>(starter.color);
  const fe = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  const listError = state.status === "error" ? state.fields?.lists : undefined; // any list-name problem (path ["lists", i])

  return (
    <form action={action} className="grid gap-8" noValidate>
      {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
      <input type="hidden" name="starter" value={starter.key} />
      <input type="hidden" name="icon" value={starter.icon} />
      <input type="hidden" name="color" value={color} />

      <div className="flex items-start gap-4">
        <WorkspaceIconBox icon={starter.icon} color={color} size="lg" />
        <div className="min-w-0 flex-1">
          <TextField
            label={t.create.name}
            name="name"
            required
            maxLength={60}
            defaultValue={state.status !== "idle" ? (state.values?.name ?? proposedName) : proposedName}
            error={fe("name")}
          />
        </div>
      </div>

      <label className="grid gap-2 text-sm">
        <span className="text-platinum">{t.create.describe}</span>
        <textarea
          name="description"
          maxLength={500}
          rows={3}
          placeholder={t.create.describePlaceholder}
          defaultValue={state.status !== "idle" ? (state.values?.description ?? "") : ""}
          className="w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-4 py-3 text-[15px] text-platinum placeholder:text-text-soft/70 focus:border-silver focus:outline-none"
        />
        {fe("description") && <span className="text-xs text-danger">{fe("description")}</span>}
      </label>

      <fieldset className="grid gap-3">
        <legend className="text-sm text-platinum">{t.create.lists}</legend>
        <p className="-mt-1 text-xs text-text-soft">{t.create.listsHint}</p>
        <ul className="grid gap-2">
          {lists.map((l, i) => (
            <li key={l.key} className="flex items-center gap-2">
              <label className="sr-only" htmlFor={`list-${l.key}`}>
                {t.create.listName} {i + 1}
              </label>
              <input
                id={`list-${l.key}`}
                name="lists"
                value={l.name}
                maxLength={40}
                onChange={(e) => setLists((ls) => ls.map((x) => (x.key === l.key ? { ...x, name: e.target.value } : x)))}
                className="h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-[15px] text-platinum focus:border-silver focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setLists((ls) => ls.filter((x) => x.key !== l.key))}
                aria-label={format(t.create.removeList, { name: l.name || String(i + 1) })}
                className="grid size-11 shrink-0 place-items-center rounded-full text-text-soft hover:bg-surface hover:text-danger"
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
        {lists.length < 12 && (
          <button
            type="button"
            onClick={() => {
              setLists((ls) => [...ls, { key: nextKey, name: "" }]);
              setNextKey((k) => k + 1);
            }}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-3 text-sm text-text-soft hover:bg-surface hover:text-white"
          >
            <Icon name="plus" size={16} />
            {t.create.addList}
          </button>
        )}
        {listError && <p className="text-xs text-danger">{t.errors[listError]}</p>}
      </fieldset>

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
                "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                color === c ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
              )}
            >
              <span aria-hidden="true" className="size-3 rounded-full" style={{ background: WORKSPACE_COLORS[c] }} />
              {t.colors[c]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
        <SubmitButton label={t.create.create} pendingLabel={t.create.creating} />
        <Link href="/workspaces/new" className="inline-flex h-11 items-center rounded-full px-5 text-sm text-text-soft hover:text-white">
          {t.create.back}
        </Link>
      </div>
    </form>
  );
}
