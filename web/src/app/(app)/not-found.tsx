import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { getRequestI18n } from "@/server/auth";

/**
 * Shown inside the app frame for unknown, deleted or someone else's workspace/task ids.
 * The same message for all cases — it never reveals whether something exists.
 */
export default async function AppNotFound() {
  const { t } = await getRequestI18n();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="mb-6 grid size-14 place-items-center rounded-full border border-hairline-strong text-silver">
        <Icon name="layers" size={22} />
      </span>
      <h1 className="text-3xl font-light text-white">{t.notFound.title}</h1>
      <p className="mt-3 text-text-soft">{t.errors.notFound}</p>
      <Link href="/" className="mt-8 inline-flex h-11 items-center rounded-full border border-hairline-strong px-5 text-sm text-platinum hover:border-silver">
        {t.notFound.back}
      </Link>
    </div>
  );
}
