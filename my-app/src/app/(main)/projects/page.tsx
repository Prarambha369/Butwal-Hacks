import ProjectGrid from '@/components/projects/project-grid';
import FeaturedProjects from '@/components/projects/featured-projects';
import { buildPageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_MAINTENANCE } from '@/lib/app-maintenance';
import { PROJECT_CATEGORIES } from '@/components/projects/project-categories';

export const metadata: Metadata = buildPageMetadata({
  title: "Student Hackathon Project Showcase",
  description: "See what students in Lumbini built at Butwal Hacks hackathons: web and mobile apps, AI, hardware and games. Open-source work, free to browse and filter.",
  path: "/projects",
});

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

        <section className="mx-auto max-w-3xl space-y-10 text-secondary" aria-labelledby="about-showcase">
          <div>
            <h2 id="about-showcase" className="text-2xl font-bold text-primary">
              About the project showcase
            </h2>
            <p className="mt-3 leading-relaxed">
              These projects are built by students in the Butwal Hacks
              community, many of them during our events: weekend hackathons,
              one-day mini-hackathons and game jams in Lumbini Province. Each card links to the project&apos;s own
              page and, where the team shared one, to its GitHub repository, so
              you can read the code as well as the pitch. Featured projects at
              the top are drawn from the ones marked Verified.
            </p>
          </div>

          <div>
            <h2 className="text-2xl font-bold text-primary">Browse by category</h2>
            <p className="mt-3 leading-relaxed">
              Filter the grid by category or by the technology a team used,
              search by project title, and sort by newest, trending or most
              liked. Projects are grouped into these categories:
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {PROJECT_CATEGORIES.map((c) => (
                <li key={c} className="rounded-full border border-border bg-surface px-3 py-1 text-sm text-primary">
                  {c}
                </li>
              ))}
            </ul>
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
