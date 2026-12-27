"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Ballu } from '@/components/mascot/ballu';
import { useLanguage } from '@/components/language-provider';
import { ReportProblemLink } from '@/components/report-problem';
import { t } from '@/lib/i18n';

// Five groups, each link listed once. scripts/build-static.mjs sets
// NEXT_PUBLIC_BLOG_EMPTY while no post is published; the app always shows Blog. App paths (portal, transparency) are
// left out while the app is under maintenance: on www they only show the
// maintenance page. Legal names match the page titles and the sitemap.
const sitemapGroups = [
  {
    id: 'events',
    labelKey: 'footer.events',
    links: [
      { nameKey: 'footer.all_events', href: '/events' },
      { nameKey: 'footer.initiatives', href: '/events#initiatives' },
      { nameKey: 'footer.event_gallery', href: '/gallery' },
      { nameKey: 'footer.featured_projects', href: '/projects' },
    ],
  },
  {
    id: 'community',
    labelKey: 'footer.community',
    links: [
      { nameKey: 'footer.explore_members', href: '/explore' },
      { nameKey: 'footer.mentors', href: '/mentors' },
      { nameKey: 'footer.partners', href: '/partners' },
      { nameKey: 'footer.sponsor_prospectus', href: '/support' },
      { nameKey: 'footer.discord', href: 'https://discord.butwalhacks.com' },
    ],
  },
  {
    id: 'resources',
    labelKey: 'footer.resources',
    links: [
      { nameKey: 'footer.learn', href: '/learn' },
      { nameKey: 'footer.first_hackathon_guide', href: '/guides/how-to-join-a-hackathon-in-nepal' },
      ...(process.env.NEXT_PUBLIC_BLOG_EMPTY ? [] : [{ nameKey: 'footer.blog', href: '/blog' }]),
      { nameKey: 'footer.sitemap', href: '/sitemap' },
    ],
  },
  {
    id: 'about',
    labelKey: 'footer.about_section',
    links: [
      { nameKey: 'footer.about_us', href: '/about' },
      { nameKey: 'footer.governance', href: '/governance' },
      { nameKey: 'footer.contact_us', href: '/contact' },
    ],
  },
  {
    id: 'legal',
    labelKey: 'footer.legal',
    links: [
      { nameKey: 'footer.privacy_policy', href: '/policies/privacy' },
      { nameKey: 'footer.terms_of_use', href: '/legal/terms' },
      { nameKey: 'footer.cookie_notice', href: '/cookie-policy' },
      { nameKey: 'footer.code_of_conduct', href: '/policies/code-of-conduct' },
      { nameKey: 'footer.hackathon_rules', href: '/policies/hackathon-rules' },
      { nameKey: 'footer.all_policies', href: '/policies' },
    ],
  },
];

function LanguageToggle() {
  const { locale, setLocale } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="min-w-[44px] min-h-[44px]" />;
  }

  return (
    <button
      onClick={() => setLocale(locale === 'en' ? 'ne' : 'en')}
      className="flex min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-[11px] font-bold tracking-tight text-muted-foreground hover:text-primary hover:bg-surface-hover transition-all duration-300 active:scale-95"
      aria-label={locale === 'en' ? 'Switch to Nepali' : 'Switch to English'}
    >
      {locale === 'en' ? 'EN' : 'ने'}
    </button>
  );
}

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { locale } = useLanguage();

  return (
    <footer className="w-full border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-6 pt-12 pb-6 md:px-20">
        {/* Brand Statement */}
        <div className="mb-10 text-center space-y-3">
          <p className="text-2xl md:text-4xl font-bold text-primary">
            {t('footer.brand_statement', locale)}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-xl mx-auto">
            {t('footer.brand_description', locale)}
          </p>
        </div>

        {/* Sitemap Grid */}
        <nav
          aria-label={t('footer.nav_label', locale)}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-8 mb-10"
        >
          {sitemapGroups.map((group) => (
            <div key={group.id} className="space-y-2">
              <h2
                id={`footer-${group.id}`}
                className="text-sm font-bold text-primary"
              >
                {t(group.labelKey, locale)}
              </h2>
              <ul className="space-y-1" aria-labelledby={`footer-${group.id}`}>
                {group.links.map((link) => (
                  <li key={link.nameKey}>
                    <Link
                      prefetch={false}
                      href={link.href}
                      className="inline-flex min-h-[44px] items-center text-sm text-muted-foreground hover:text-primary-red transition-colors"
                    >
                      {t(link.nameKey, locale)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex flex-col items-center gap-3 border-t border-border pt-5 text-center md:flex-row md:justify-between md:text-left">
          <div className="flex items-center gap-3 text-left">
            <Ballu emotion="flag" size={48} alt={t("mascot.alt.flag", locale)} />
            <div>
              <p className="text-xl font-black leading-tight tracking-tight text-primary">
                Butwal<span className="text-primary-red">Hacks</span>
              </p>
              <p className="text-xs text-muted-foreground">{t('footer.ignite_unite_lead', locale)}</p>
            </div>
          </div>
          {/* A page built in December is read in January: keep its year, do not re-render the page. */}
          <p suppressHydrationWarning className="text-xs text-muted-foreground">
            {t('footer.copyright', locale).replace('{year}', String(currentYear))}
          </p>
          <div className="flex items-center gap-3">
            <ReportProblemLink label={t('footer.report_problem', locale)} className="text-muted-foreground" />
            <ThemeToggle />
            <LanguageToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
