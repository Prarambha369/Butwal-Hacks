import ProjectGrid from '@/components/projects/project-grid';
import FeaturedProjects from '@/components/projects/featured-projects';
import { buildPageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { APP_MAINTENANCE } from '@/lib/app-maintenance';

export const metadata: Metadata = buildPageMetadata({
  title: "Student Hackathon Project Showcase",
  description: "See what students in Lumbini built at Butwal Hacks hackathons: web and mobile apps, AI, hardware and games. Free to browse.",
  path: "/projects",
});

/** From HackDay's Devpost gallery, as hackday.butwalhacks.com names them. */
const HACKDAY_WINNERS = [
  { prize: "1st Prize", project: "Swasthya Sathi – Healthcare Journey Manager", slug: "swasthya-sathi-healthcare-journey-manager" },
  { prize: "2nd Prize", project: "CodeMentor", slug: "codementor-0iqdh8" },
  { prize: "3rd Prize", project: "Sanket", slug: "sanket-vtan45" },
  { prize: "Best Use of Gemini API", project: "Pet Care", slug: "pet-care-uj1xb6" },
  { prize: "Best Project Built with ElevenLabs", project: "civic sewa", slug: "civic-sewa" },
];

export default function ProjectsPage() {
  return (
    <div className="min-h-dvh bg-background text-primary pt-16 pb-20 px-4">
      <div className="max-w-7xl mx-auto space-y-12">
        <div className="text-center space-y-4">
          <h1 className="text-5xl md:text-7xl font-black tracking-tight font-heading">
            Project <span className="text-primary-red">Showcase</span>
          </h1>
          <p className="text-xl text-secondary max-w-2xl mx-auto">
            Explore the innovations built by our community of hackers in Lumbini Province.
          </p>
        </div>
        <FeaturedProjects />
        <ProjectGrid />

        <section className="mx-auto max-w-3xl" aria-labelledby="hackday-winners">
          <h2 id="hackday-winners" className="text-2xl font-bold text-primary">
            Winners of HackDay Butwal
          </h2>
          <p className="mt-3 leading-relaxed text-secondary">
            Built in one day, on 17 January 2026. Every project opens on Devpost.
          </p>
          <dl className="mt-6 divide-y divide-border border-y border-border">
            {HACKDAY_WINNERS.map(({ prize, project, slug }) => (
              <div key={slug} className="py-4 sm:flex sm:items-baseline sm:gap-6">
                <dt className="text-sm text-secondary sm:w-64 sm:shrink-0">{prize}</dt>
                <dd className="text-lg font-semibold">
                  <a
                    href={`https://devpost.com/software/${slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-primary hover:text-primary-red hover:underline sm:min-h-0"
                  >
                    {project}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </dd>
              </div>
            ))}
          </dl>
          <a
            href="https://butwal.devpost.com/project-gallery"
            target="_blank"
            rel="noopener noreferrer"
            className="bh-btn-primary mt-8"
          >
            See every HackDay project
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </section>

        <section className="mx-auto max-w-3xl space-y-10 text-secondary" aria-labelledby="about-showcase">
          <div>
            <h2 id="about-showcase" className="text-2xl font-bold text-primary">
              About the project showcase
            </h2>
            <p className="mt-3 leading-relaxed">
              These projects are built by students in the Butwal Hacks
              community, many of them during our events: weekend hackathons,
              one-day mini-hackathons and game jams in Lumbini Province.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-primary">How a project gets here</h2>
            <p className="mt-3 leading-relaxed">
              At an event, teams submit their project at the end under the{" "}
              <Link href="/policies/hackathon-rules" className="font-semibold text-primary-red hover:underline">
                Hackathon Rules
              </Link>
              . By submitting, a team agrees the project may be published to
              announce winners and promote Butwal Hacks, and keeps all rights in
              its work; the exact wording is in the{" "}
              <Link href="/policies/registration-notices" className="font-semibold text-primary-red hover:underline">
                Registration Notices
              </Link>
              .{APP_MAINTENANCE ? ` Accounts and submissions are paused while the app is under maintenance, until ${APP_MAINTENANCE.backBy}.` : ""}
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-primary">Want to build one?</h2>
            <p className="mt-3 leading-relaxed">
              Butwal Hacks events are free and open to beginners. Read{" "}
              <Link href="/guides/how-to-join-a-hackathon-in-nepal" className="font-semibold text-primary-red hover:underline">
                how to join your first hackathon in Nepal
              </Link>
              , then pick an event from the{" "}
              <Link href="/events" className="font-semibold text-primary-red hover:underline">
                events list
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
