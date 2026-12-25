/**
 * Root layout of calendar.butwalhacks.com, the standalone festival calendar.
 *
 * scripts/build-calendar.mjs copies this folder over src/app in a working
 * copy, next to the two festival pages and globals.css, and exports it as a
 * static site. It is the brand without the app: no sign-in, search, assistant
 * or service worker, and every link out of the calendar is absolute.
 */
import type { Metadata, Viewport } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import "./globals.css";
import { ReportProblemLink } from "@/components/report-problem";
import { ThemeToggle } from "@/components/theme-toggle";
import { CALENDAR_ORIGIN } from "@/lib/festivals";
import SafeJsonLd from "@/lib/json-ld";
import { SITE_OG_IMAGE } from "@/lib/seo";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";

const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--font-dm-sans", preload: true });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], display: "swap", variable: "--font-jetbrains-mono", preload: true });

const WWW = "https://www.butwalhacks.com";
const TITLE = "Nepali Festival Calendar (चाडपर्व) | Butwal Hacks";
const DESCRIPTION =
  "Festivals and public holidays of Nepal with Bikram Sambat and Gregorian dates, tithi and muhurat, kept by Butwal Hacks.";
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${CALENDAR_ORIGIN}/#website`,
  url: CALENDAR_ORIGIN,
  name: "Nepali Festival Calendar",
  description: DESCRIPTION,
  inLanguage: ["en", "ne"],
  publisher: { "@type": "NGO", "@id": `${WWW}/#organization`, name: "Butwal Hacks", url: WWW },
};

export const metadata: Metadata = {
  metadataBase: new URL(CALENDAR_ORIGIN),
  title: { default: TITLE, template: "%s | Butwal Hacks" },
  description: DESCRIPTION,
  applicationName: "Butwal Hacks",
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  ...(GOOGLE_SITE_VERIFICATION ? { verification: { google: GOOGLE_SITE_VERIFICATION } } : {}),
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: CALENDAR_ORIGIN,
    siteName: "Butwal Hacks",
    locale: "en_US",
    type: "website",
    images: [{ ...SITE_OG_IMAGE }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [SITE_OG_IMAGE.url] },
};

export const viewport: Viewport = { themeColor: "#FE0000" };

const FOOTER_LINKS = [
  { href: `${WWW}/events`, label: "Events" },
  { href: `${WWW}/about`, label: "About" },
  { href: `${WWW}/contact`, label: "Contact" },
  { href: `${WWW}/policies/privacy`, label: "Privacy" },
];

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${dmSans.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <SafeJsonLd data={jsonLd} />
      </head>
      <body className="bg-background text-primary antialiased transition-colors duration-300" suppressHydrationWarning>
        <a
          href="#app-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-lg focus:ring-2 focus:ring-primary-red"
        >
          Skip to content
        </a>
        <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
          <header className="fixed top-0 z-50 w-full border-b border-border bg-surface">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
              <Link prefetch={false} href="/" className="flex min-h-[44px] items-center gap-3">
                <Image src="/favicon.svg" alt="" width={40} height={40} className="h-10 w-10" priority />
                <span className="text-lg font-bold tracking-tight text-primary">
                  Butwal Hacks
                  <span className="ml-2 hidden font-mono text-[11px] font-semibold text-muted-foreground min-[420px]:inline">
                    Festival calendar
                  </span>
                </span>
              </Link>
              <div className="flex items-center gap-2">
                <a
                  href={WWW}
                  className="hidden rounded-md px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-primary sm:inline-flex"
                >
                  butwalhacks.com
                </a>
                <ThemeToggle />
              </div>
            </div>
          </header>
          <main id="app-content" tabIndex={-1} className="relative flex-1 outline-none">
            {children}
          </main>
          <footer className="border-t border-border bg-surface px-6 py-8 md:px-20">
            <div className="mx-auto flex max-w-3xl flex-col gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <p>
                Kept by{" "}
                <a href={WWW} className="font-semibold text-primary hover:text-primary-red">
                  Butwal Hacks
                </a>
                , a student-run nonprofit in Butwal, Nepal.
              </p>
              <nav aria-label="Butwal Hacks">
                <ul className="flex flex-wrap gap-x-4 gap-y-2">
                  {FOOTER_LINKS.map((l) => (
                    <li key={l.href}>
                      <a href={l.href} className="inline-flex min-h-[32px] items-center hover:text-primary-red">
                        {l.label}
                      </a>
                    </li>
                  ))}
                  <li>
                    <ReportProblemLink className="!min-h-[32px]" />
                  </li>
                </ul>
              </nav>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
