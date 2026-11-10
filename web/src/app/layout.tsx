import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { defaultLocale } from "@/i18n";
import "./globals.css";

/** Lato — same files as the Android app (SIL OFL, see fonts/LATO-OFL.txt). Self-hosted: no external font requests. */
const lato = localFont({
  variable: "--font-lato",
  display: "swap",
  src: [
    { path: "./fonts/Lato-hairline.ttf", weight: "100", style: "normal" },
    { path: "./fonts/Lato-thin.ttf", weight: "200", style: "normal" },
    { path: "./fonts/Lato-light.ttf", weight: "300", style: "normal" },
    { path: "./fonts/Lato-regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/Lato-medium.ttf", weight: "500", style: "normal" },
    { path: "./fonts/Lato-semibold.ttf", weight: "600", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: { default: "NIGHTFALL", template: "%s · NIGHTFALL" },
  description: "One intelligence. Multiple workspaces.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={defaultLocale} className={`${lato.variable} h-full`}>
      <body className="min-h-full">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-platinum focus:px-4 focus:py-2 focus:text-bg"
        >
          Skip to content / Ruka hadi maudhui
        </a>
        {children}
      </body>
    </html>
  );
}
