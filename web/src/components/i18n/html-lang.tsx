"use client";

import { useEffect } from "react";
import type { Locale } from "@/i18n";

/**
 * Keeps <html lang> in sync with the user's language. The root layout stays static
 * (Cache Components), so the initial value is "en" and content wrappers also carry `lang`.
 */
export function HtmlLang({ locale }: { locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
