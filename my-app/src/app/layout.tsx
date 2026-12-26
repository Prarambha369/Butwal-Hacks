import { Auth0Provider } from "@auth0/nextjs-auth0/client";
import type { Metadata, Viewport } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-dm-sans",
  preload: true,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
  preload: true,
});
import { LanguageProvider } from "@/components/language-provider";
import { AuthUserProvider } from "@/components/auth-user-provider";
import { Analytics } from "@vercel/analytics/react"
import { SITE_URL } from "@/lib/constants";
import { SITE_OG_IMAGE } from "@/lib/seo";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { PostHogProvider } from "@/components/posthog-provider";
import PWARegister from "@/components/pwa-register";
import { Toaster } from "sonner";
import AssistantPanel from "@/components/assistant-panel";
import SafeJsonLd from "@/lib/json-ld";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";
import CommandSearch from "@/components/command-search";
import PWAInstallPrompt from "@/components/pwa-install-prompt";
import NetworkStatus from "@/components/network-status";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import SwipeNavigator from "@/components/swipe-navigator";
import CookieConsentBanner from "@/components/cookie-consent-banner";
import AppMaintenanceBanner from "@/components/app-maintenance-banner";
import PolicyNotice from "@/components/policy-notice";
import { isPolicyNoticeOn } from "@/lib/policy-notice";
import PromoPopup from "@/components/promo-popup";

const baseUrl = SITE_URL;

// Google Search Console HTML-tag verification. Set in the build env (the static
// site is built in CI); the meta tag is rendered only when a value is present.
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() || undefined;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NGO",
      "@id": `${baseUrl}/#organization`,
      "name": "Butwal Hacks",
      "alternateName": "ButwalHacks",
      "url": baseUrl,
      "logo": {
        "@type": "ImageObject",
        "url": `${baseUrl}/icon-512.png`,
        "width": 512,
        "height": 512,
      },
      "image": `${baseUrl}/icon-512.png`,
      "description": "A student-run nonprofit organizing free hackathons, hands-on workshops, and project-based learning for young builders in Nepal.",
      "foundingDate": "2025",
      "foundingLocation": {
        "@type": "Place",
        "name": "Butwal, Nepal",
      },
      "founder": [
        { "@type": "Person", "name": "Prarambha Bashyal", "jobTitle": "Founder" },
        { "@type": "Person", "name": "Rabin Chudali", "jobTitle": "Co-founder" },
        { "@type": "Person", "name": "Hardik Chapagain", "jobTitle": "Co-founder" },
      ],
      "areaServed": [
        { "@type": "AdministrativeArea", "name": "Lumbini Province" },
        { "@type": "Country", "name": "Nepal" },
      ],
      "location": {
        "@type": "Place",
        "name": "Butwal, Nepal",
        "address": {
          "@type": "PostalAddress",
          "addressLocality": "Butwal",
          "addressRegion": "Lumbini Province",
          "addressCountry": "NP",
        },
      },
      "knowsAbout": [
        "Technology Education",
        "Hackathons",
        "Youth Mentorship",
        "Game Jams",
        "Coding Workshops",
        "Student Developer Community",
        "Free Hackathons Nepal",
      ],
      "sameAs": [
        "https://github.com/Prarambha369/Butwal-Hacks",
        "https://www.instagram.com/butwalhacks/",
        "https://www.linkedin.com/company/butwalhacks/",
      ],
      "contactPoint": {
        "@type": "ContactPoint",
        "contactType": "General Inquiries",
        "url": `${baseUrl}/contact`,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${baseUrl}/#website`,
      "url": baseUrl,
      "name": "Butwal Hacks",
      "description": "Free hackathons, workshops, and project-based learning for students in Nepal.",
      "publisher": {
        "@id": `${baseUrl}/#organization`,
      },
      "inLanguage": ["en", "ne"],
      "potentialAction": {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": `${baseUrl}/explore?search={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  // Child pages set their own name; the template brands it. Pages built with
  // buildPageMetadata whose title already says "Butwal Hacks" opt out with
  // title.absolute (lib/seo.ts).
  title: {
    default: "Butwal Hacks — Build, Ship, and Earn Verified Credentials in Nepal",
    template: "%s | Butwal Hacks",
  },
  description:
    "A student-run nonprofit organizing free hackathons, hands-on workshops, and project-based learning for young builders in Nepal.",
  applicationName: "Butwal Hacks",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Butwal Hacks",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // No site-wide canonical. A child that does not set its own would inherit
  // this one and point every page at the home page. Pages set a
  // self-referencing canonical through buildPageMetadata (lib/seo.ts).
  ...(GOOGLE_SITE_VERIFICATION
    ? { verification: { google: GOOGLE_SITE_VERIFICATION } }
    : {}),
  openGraph: {
    title: "Butwal Hacks — Build, Ship, and Earn Verified Credentials in Nepal",
    description:
      "A student-run nonprofit organizing free hackathons and hands-on workshops for young builders in Nepal.",
    url: baseUrl,
    siteName: "Butwal Hacks",
    locale: "en_US",
    type: "website",
    images: [{ ...SITE_OG_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Butwal Hacks — Build, Ship, and Earn Verified Credentials in Nepal",
    description:
      "A student-run nonprofit organizing free hackathons and hands-on workshops for young builders in Nepal.",
    images: [SITE_OG_IMAGE.url],
  },
};

export const viewport: Viewport = {
  themeColor: "#FE0000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (        <html lang="en" suppressHydrationWarning className={`${dmSans.variable} ${jetbrainsMono.variable}`}>
        <head>
          {/* ══ Viewport: viewport-fit=cover enables env(safe-area-inset-*) for notched iPhones ══ */}
          <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
          {/* ══ FOUC prevention: set .dark class before React hydrates ══
             Reads localStorage (user override) or prefers-color-scheme (system),
             defaults to dark. Must run synchronously before first paint. */}
          <script
            dangerouslySetInnerHTML={{
              __html: THEME_INIT_SCRIPT
            }}
          />
          <SafeJsonLd data={jsonLd} />
          {/* hreflang — en + x-default only; no /ne route exists to point at */}
          <link rel="alternate" hrefLang="en" href={baseUrl} />
          <link rel="alternate" hrefLang="x-default" href={baseUrl} />
          {/* Favicons, Apple touch icon, theme-color + manifest link are
              generated by Next.js from `metadata`/`viewport` above — no manual
              <link rel="icon"> tags (avoids stale 404s to deleted assets). */}
          </head>
      <body className="bg-background text-primary transition-colors duration-300 antialiased" suppressHydrationWarning>
        <div className="scroll-progress-bar" aria-hidden="true" />
        {/* ══ Skip-to-content link — visible on keyboard focus, hidden otherwise ══ */}
        <a
          href="#app-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:flex focus:items-center focus:gap-2 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary focus:ring-2 focus:ring-primary-red focus:ring-offset-2 focus:ring-offset-background focus:shadow-lg"
        >
          Skip to content
        </a>
        <Auth0Provider>
          <AuthUserProvider>
            <PostHogProvider>
            <div id="app-content" tabIndex={-1} className="relative flex min-h-dvh flex-col overflow-x-hidden outline-none">
              <AppMaintenanceBanner />
              {isPolicyNoticeOn() && <PolicyNotice />}
              <LanguageProvider>{children}</LanguageProvider>
            </div>
            </PostHogProvider>
          <AssistantPanel />
          <CommandSearch />
          </AuthUserProvider>
        </Auth0Provider>
        {/* ponytail: pb-16 on mobile offsets the fixed bottom nav — md:pb-0 restores on desktop */}
        <div className="pb-16 md:pb-0" />
        {/* ══ Deferred (non-critical): mount after first paint ══
             DeferredMount wrapper deleted (ponytail audit cut — the rAF deferral
             was premature for MVP scale. Components render directly instead.) */}
        <MobileBottomNav />
        <SwipeNavigator />
        {/* Vercel Analytics/Speed Insights load from /_vercel/*, which only
             exists on Vercel. VERCEL is set at build time there and nowhere
             else, so Cloudflare builds drop both (PostHog stays). */}
        {process.env.VERCEL === "1" && <Analytics />}
        {process.env.VERCEL === "1" && <SpeedInsights />}
        <PWARegister />
        <PWAInstallPrompt />
        <NetworkStatus />
        <CookieConsentBanner />
        <PromoPopup />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#FFFFFF",
              border: "1px solid #E5E5E5",
              color: "#1F1F1F",
              borderRadius: "12px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            },
          }}
        />
      </body>
    </html>
  );
}
