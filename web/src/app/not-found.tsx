import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { getDictionary } from "@/i18n";

export default function NotFound() {
  const t = getDictionary();
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <Logo />
        <h1 className="mt-10 text-4xl font-light text-white">{t.notFound.title}</h1>
        <p className="mt-3 text-text-soft">{t.notFound.body}</p>
        <Link
          href="/"
          className="mt-8 inline-flex h-10 items-center rounded-full border border-hairline-strong px-5 text-sm text-platinum hover:border-silver"
        >
          {t.notFound.back}
        </Link>
      </div>
    </main>
  );
}
