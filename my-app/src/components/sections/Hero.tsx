"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import AuthAwareCta from "@/components/auth-aware-cta"
import { Ballu } from "@/components/mascot/ballu"
import { useLanguage } from "@/components/language-provider"
import { t } from "@/lib/i18n"
import { useSiteContent } from "@/components/site-content"
import { externalRegistrationUrl, nextEventOn } from "@/lib/external-registration"

/** `eventOn` is as of the build; after that the browser's clock switches the event off. */
export default function Hero({ eventOn }: { eventOn: boolean }) {
  const { locale } = useLanguage();
  const [showEvent, setShowEvent] = useState(eventOn);
  useEffect(() => {
    const check = () => { if (!nextEventOn()) setShowEvent(false); };
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, []);
  const title = useSiteContent("hero.title", "home.hero.title");
  const subtext = useSiteContent("hero.subtext", "home.hero.subtext");
  return (
    <section className="relative w-full overflow-hidden bg-surface pb-20 pt-12 md:py-32">
      {/* Blueprint grid wash + soft red glow */}
      <div aria-hidden="true" className="bh-bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_80%_at_50%_30%,black,transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-primary-red/8 blur-3xl" />
      <div className="bh-container relative">
        {/* Floating stickers — desktop only, clearly jokes, honestly free */}
        {/* Mr. Ballu — desktop-only floating sticker, bottom-right. Its own
            `hidden lg:block` layer (not the aria-hidden sticker layer above) so
            the alt text reaches assistive tech; mobile renders nothing and the
            fixed-px wrapper keeps CLS at zero. */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block">
          <Ballu
            emotion="arms-up"
            size={128}
            alt={t("mascot.alt.cheering", locale)}
            priority
            float
            className="absolute bottom-[4%] right-[3%]"
          />
        </div>

        <div className="flex flex-col items-center text-center max-w-4xl mx-auto">
          {/* Main headline */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-primary leading-[1.08] animate-bh-pop-in">
            {title}
          </h1>

          {/* Subheading */}
          <p className="mt-6 max-w-2xl text-base sm:text-lg md:text-xl leading-relaxed text-text-secondary animate-bh-pop-in [animation-delay:120ms]">
            {subtext}
          </p>

          {/* CTAs */}
          <div className="mt-10 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3 animate-bh-pop-in [animation-delay:240ms]">
            {showEvent ? (
              <>
                {/* On phones, narrow enough that the floating chat button never covers it. */}
                <a href={externalRegistrationUrl("cyberutsav-lumbini")!} target="_blank" rel="noopener noreferrer" className="bh-btn-primary text-center max-sm:max-w-52">
                  {t('home.hero.event.register', locale)}
                  <ExternalLink aria-hidden="true" className="h-4 w-4 max-sm:hidden" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                {/* Under the main button on phones, under both on wider screens. */}
                <p className="text-sm text-text-secondary max-sm:max-w-52 sm:order-last sm:basis-full">{t('home.hero.event.when', locale)}</p>
                <Link prefetch={false} href="/events/cyberutsav-lumbini" className="bh-btn-secondary">
                  {t('home.hero.event.details', locale)}
                </Link>
              </>
            ) : (
              <>
                <AuthAwareCta
                  actionHref="/dashboard/hacker"
                  actionLabel={t('action.go_to_dashboard', locale)}
                  variant="primary"
                  className="bh-btn-primary bh-wiggle-hover"
                />
                <Link
                  href="/explore"
                  className="bh-btn-secondary inline-flex items-center gap-2 px-8 py-3.5 text-base"
                >
                  <span>{t('action.explore_projects', locale)}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
