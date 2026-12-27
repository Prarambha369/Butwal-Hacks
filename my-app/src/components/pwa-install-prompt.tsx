"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { Ballu } from "@/components/mascot/ballu"
import { useLanguage } from "@/components/language-provider"
import { useAuthUser } from "@/components/auth-user-provider"
import { t } from "@/lib/i18n"

const DISMISSED_KEY = "pwa-install-dismissed"

/** Chrome's install event. TypeScript's DOM types do not have it. */
type InstallEvent = Event & { prompt: () => Promise<unknown> }

/** Also true when the browser blocks storage: a "no" we cannot save would come back on every page. */
function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) !== null
  } catch {
    return true
  }
}

/**
 * Offers signed-in members to install the app, until they answer once.
 *
 * Mount it inside AuthUserProvider: outside, nobody ever counts as signed in and the box never shows.
 * Only on the dashboard: www and app are two origins, so both would ask, and each would keep its own "no".
 *
 * There is no "new version" notice. sw.js removes itself and caches nothing, and Next.js loads a new
 * release by itself at the next click.
 */
export default function PWAInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null)
  const pathname = usePathname()
  const { locale } = useLanguage()
  const { user } = useAuthUser()

  useEffect(() => {
    if (process.env.NODE_ENV === "development") return
    // The browser says it once per page load, often before we know who is signed in, so listen from the
    // start and keep the event. It can say it again after a "no", so ask the storage every time.
    const keep = (e: Event) => {
      e.preventDefault()
      if (!wasDismissed()) setInstallEvent(e as InstallEvent)
    }
    window.addEventListener("beforeinstallprompt", keep)
    return () => window.removeEventListener("beforeinstallprompt", keep)
  }, [])

  if (!installEvent || !user || !pathname?.startsWith("/dashboard")) return null

  const close = () => {
    setInstallEvent(null)
    try {
      localStorage.setItem(DISMISSED_KEY, "1")
    } catch {
      // Storage is full: it stays closed until the next page load.
    }
  }

  return (
    // On phones above the tab bar (mobile-bottom-nav.tsx). It waits while the cookie bar or the chat is open.
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 w-full max-w-sm -translate-x-1/2 px-4 md:bottom-6 [body:has(#cookie-bar,#chat-backdrop)_&]:hidden">
      <div
        id="install-box"
        role="region"
        aria-label={t("pwa.install_title", locale)}
        className="bh-card flex items-center gap-3 py-2 pl-4 pr-1 shadow-[0_8px_32px_rgba(0,0,0,0.4)] motion-safe:animate-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-300"
      >
        <Ballu emotion="welcome" size={32} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-primary">{t("pwa.install_title", locale)}</p>
          <p className="text-xs text-secondary">{t("pwa.install_desc", locale)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void installEvent.prompt()
            close()
          }}
          className="min-h-[44px] shrink-0 rounded-xl bg-bh-red-action px-4 text-xs font-bold text-white transition-colors hover:bg-deep-red"
        >
          {t("pwa.install_button", locale)}
        </button>
        <button
          type="button"
          onClick={close}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
          aria-label={t("pwa.dismiss", locale)}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
