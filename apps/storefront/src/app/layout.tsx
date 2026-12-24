import type { Metadata } from "next";
import { Instrument_Sans, Libre_Caslon_Text } from "next/font/google";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { announcement } from "@/content/sample";

import "./globals.css";

const libreCaslon = Libre_Caslon_Text({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-libre-caslon",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
});

export const metadata: Metadata = {
  title: { default: "ZIWI", template: "%s | ZIWI" },
  description: "ZIWI, an online clothes shop.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${libreCaslon.variable} ${instrumentSans.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-accent focus:px-5 focus:py-3 focus:text-on-accent"
        >
          Skip to content
        </a>
        <p className="bg-bar px-gutter py-2 text-center text-small">
          {announcement}
        </p>
        <SiteHeader />
        <main id="content" tabIndex={-1} className="grow outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
