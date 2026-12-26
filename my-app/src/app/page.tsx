import Navbar from '@/components/sections/Navbar';
import Hero from '@/components/sections/Hero';
import ImpactMetrics from '@/components/home/impact-metrics';
import LiveStatsCounter from '@/components/home/live-stats-counter';
import NonProfitFAQ from '@/components/home/non-profit-faq';
import SafeJsonLd from '@/lib/json-ld';
import { faqPageJsonLd } from '@/lib/schema';
import { homeFaqEntries } from '@/lib/home-faq';
import { t } from '@/lib/i18n';
import { SITE_URL } from '@/lib/constants';
import StaggeredFeatures from '@/components/home/staggered-features';
import FeaturedProjects from '@/components/home/featured-projects';
import StepsStrip from '@/components/home/steps-strip';
import EventCalendar from '@/components/home/event-calendar';
import CalendarErrorBoundary from '@/components/home/calendar-error-boundary';
import TrustedBy from '@/components/home/trusted-by';
import ContactCTA from '@/components/sections/ContactCTA';
import Footer from '@/components/sections/Footer';
import { getFeaturedProjects } from '@/lib/public-reads/projects';
import { createServiceClient } from '@/utils/supabase';
import { buildPageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = buildPageMetadata({
  title: "Butwal Hacks: Free Hackathons for Students in Nepal",
  description:
    "Butwal Hacks runs free hackathons, workshops, and mentorship for students across Nepal. No fees, no experience needed. Just show up and build.",
  path: "/",
});

// ISR: public, session-free data. Rebuilt at most every 5 minutes instead of
// rendering on every request, which was burning Fluid Active CPU.
export const revalidate = 300;

/**
 * Landing page — one calm narrative, no filler:
 *   belong (Hero) → proof (live stats) → values → tools →
 *   real work (featured builds) → how it goes (steps) →
 *   answers (FAQ) → one invitation (ContactCTA).
 *
 * Restored with real data: event-calendar (published events plotted,
 * organizer publishing flows through automatically) and trusted-by
 * (maintainer-managed partner wall, hidden until a partner exists).
 */
export default async function LandingPage() {
  // Published events feed the calendar grid. Publishing is the only
  // step an organizer takes — no separate calendar management exists.
  // Independent reads run in parallel so one slow query never stalls the page.
  const supabase = createServiceClient();
  const [projects, { data: publishedEvents }] = await Promise.all([
    getFeaturedProjects(6),
    supabase
      .from("events")
      .select("title, slug, start_date, end_date")
      .eq("is_published", true)
      .order("start_date", { ascending: true })
      .limit(200)
      .abortSignal(AbortSignal.timeout(5000)),
  ]);
  const calendarEvents = ((publishedEvents ?? []) as Array<{
    title: string; slug: string | null; start_date: string; end_date: string | null;
  }>).map((e) => ({ title: e.title, slug: e.slug, start_date: e.start_date, end_date: e.end_date }));

  return (
    <div className="min-h-dvh bg-background text-primary">
      {/* Resolved from the same i18n keys <NonProfitFAQ /> renders, so the
          FAQPage markup and the visible answers are the same six pairs. */}
      <SafeJsonLd
        data={faqPageJsonLd(
          homeFaqEntries.map((f) => ({
            q: t(f.qKey, 'en'),
            a: t(f.aKey, 'en'),
          })),
          SITE_URL,
        )}
      />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="scroll-mt-24 outline-none">
        {/* 1. Belong */}
        <Hero />

        {/* 2. Proof — live from the database */}
        <LiveStatsCounter />

        {/* 3. Values */}
        <ImpactMetrics />

        {/* 4. Tools */}
        <div>
          <StaggeredFeatures />
        </div>

        {/* 5. Real work — community builds, honest empty state */}
        <div>
          <FeaturedProjects projects={projects} />
        </div>

        {/* 5b. When — published events on the calendar, with .ics sync */}
        <CalendarErrorBoundary>
          <EventCalendar events={calendarEvents} />
        </CalendarErrorBoundary>

        {/* 6. How it goes — orientation, no ask */}
        <div>
          <StepsStrip />
        </div>

        {/* 7. Answers */}
        <NonProfitFAQ />

        {/* 7b. Who backs us — maintainer wall, hidden until real */}
        <TrustedBy />

        {/* 8. The single invitation */}
        <ContactCTA />
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
