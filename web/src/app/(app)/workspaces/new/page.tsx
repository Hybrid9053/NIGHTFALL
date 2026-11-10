import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { NewWorkspaceForm } from "@/components/workspaces/new-workspace-form";
import { StarterPicker } from "@/components/workspaces/starter-picker";
import { getStarter, starterLists, type StarterKey } from "@/lib/starters";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "New workspace" };

/**
 * Step 1 — "What do you want to organise?" (choose a starting point).
 * Step 2 — review and edit the proposal, then create (nothing is created before that).
 */
export default async function NewWorkspacePage({ searchParams }: PageProps<"/workspaces/new">) {
  await requireOnboardedViewer();
  const { t } = await getRequestI18n();
  const sp = await searchParams;
  const starter = typeof sp.starter === "string" ? getStarter(sp.starter) : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={starter ? "/workspaces/new" : "/workspaces"} className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-text-soft hover:text-white">
        <Icon name="arrowLeft" size={16} />
        {t.create.back}
      </Link>

      {!starter ? (
        <>
          <h1 className="text-3xl font-light tracking-tight text-white sm:text-4xl">{t.create.question}</h1>
          <p className="mb-8 mt-3 text-text-soft">{t.create.hint}</p>
          <StarterPicker t={t} />
        </>
      ) : (
        <>
          <h1 className="text-3xl font-light tracking-tight text-white sm:text-4xl">{t.create.reviewTitle}</h1>
          <p className="mb-8 mt-3 text-text-soft">{t.create.reviewHint}</p>
          <div className="nf-card p-6 sm:p-8">
            <NewWorkspaceForm
              t={t}
              starter={starter}
              proposedName={t.starters[starter.key as StarterKey].defaultName}
              proposedLists={starterLists(t, starter.key)}
            />
          </div>
        </>
      )}
    </div>
  );
}
