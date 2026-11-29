"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Ballu } from '@/components/mascot/ballu';
import { useLanguage } from '@/components/language-provider';
import { t } from '@/lib/i18n';

// Five groups, each link listed once. App paths (portal, transparency) are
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
      { nameKey: 'footer.chapters', href: '/chapters' },
      { nameKey: 'footer.mentors', href: '/mentors' },
      { nameKey: 'footer.partners', href: '/partners' },
      { nameKey: 'footer.donors', href: '/partners#donors' },
      { nameKey: 'footer.opportunities', href: '/support#opportunities' },
    ],
  },
  {
    id: 'resources',
    labelKey: 'footer.resources',
    links: [
      { nameKey: 'footer.blog_insights', href: '/blog' },
      { nameKey: 'footer.resources_page', href: '/learn#resources' },
      { nameKey: 'footer.documentation', href: '/learn#guides' },
      { nameKey: 'footer.guides', href: '/guides' },
      { nameKey: 'footer.sitemap', href: '/sitemap' },
    ],
  },
  {
    id: 'about',
    labelKey: 'footer.about_section',
    links: [
      { nameKey: 'footer.about_us', href: '/about' },
      { nameKey: 'footer.philosophy', href: '/about#philosophy' },
      { nameKey: 'footer.governance', href: '/governance' },
      { nameKey: 'footer.sponsor_prospectus', href: '/support' },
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
      <div className="mx-auto max-w-7xl px-6 py-16 md:py-20 md:px-20">
        {/* Brand Statement */}
        <div className="mb-16 text-center space-y-4">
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
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-10 mb-16"
        >
          {sitemapGroups.map((group) => (
            <div key={group.id} className="space-y-5">
              <h2
                id={`footer-${group.id}`}
                className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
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

        {/* Brand Mark — mascot sits above the wordmark so the two marks are
            never fighting for the same optical baseline. */}
        <div className="flex flex-col items-center gap-2 border-t border-border py-12 text-center">
          <Ballu emotion="flag" size={96} className="mb-1" alt={t("mascot.alt.flag", locale)} />
          <span className="font-black text-4xl md:text-6xl tracking-tighter text-primary">
            Butwal<span className="text-primary-red">Hacks</span>
          </span>
          <p className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.3em] text-primary-red">
            {t('footer.ignite_unite_lead', locale)}
          </p>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-border flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="flex flex-col items-center md:items-start gap-3">
            <p className="text-xs font-mono text-muted-foreground text-center md:text-left">
              {t('footer.copyright', locale).replace('{year}', String(currentYear))}
            </p>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <LanguageToggle />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
