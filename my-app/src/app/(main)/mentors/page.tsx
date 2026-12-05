import { createServiceClient } from "@/utils/supabase"
import { GraduationCap } from "lucide-react"
import type { Metadata } from "next"
import { MentorDirectoryClient } from "./mentor-directory-client"
import type { MentorProfile } from "@/lib/mentor-types";
import { buildPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { APP_MAINTENANCE } from "@/lib/app-maintenance";

// ISR: public, session-free data. Rebuilt at most every 5 minutes instead of
// rendering on every request, which was burning Fluid Active CPU.
export const revalidate = 300;

// buildPageMetadata sets the canonical; a bare object inherited the root
// layout's canonical, so /mentors told crawlers it was a copy of the homepage.
export const metadata: Metadata = buildPageMetadata({
  title: "Mentor Directory: 1:1 Chats with Developers",
  description: "Find developers and engineers who volunteer as Butwal Hacks mentors. Search by skill and book a short 1:1 chat about code, careers or your project.",
  path: "/mentors",
});

export default async function MentorsPage() {
  const supabase = createServiceClient();

  const { data: mentors } = await supabase
    .from("profiles")
    .select("bh_id, full_name, avatar_url, bio, skills, cal_com_url, socials")
    .eq("open_to_mentor", true)
    .eq("is_listed", true)
    .not("bh_id", "is", null)
    .order("full_name", { ascending: true })
    .limit(50);

  const list = (mentors ?? []) as unknown as MentorProfile[];

  return (
    <main className="min-h-dvh bg-background pt-28 pb-16 px-6 md:px-20">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-red/10 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-primary-red" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary tracking-tight">Mentor Directory</h1>
              <p className="text-sm text-muted-foreground">
                Connect with mentors for 1:1 chats and guidance
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Browse experienced developers and engineers who have volunteered to mentor community members.
            Book a 15-minute chat to ask questions, get career advice, or discuss your project.
          </p>
        </div>

        {/* Interactive directory with search + filters */}
        <MentorDirectoryClient mentors={list} />

        <section className="max-w-3xl space-y-8 text-sm leading-relaxed text-muted-foreground" aria-labelledby="how-mentoring-works">
          <div>
            <h2 id="how-mentoring-works" className="text-lg font-bold text-primary">
              How mentoring works
            </h2>
            <p className="mt-2">
              The directory lists Butwal Hacks members who have chosen to
              mentor and to keep their profile public. Search by name, bio or
              skill, and sort by name or by how many skills a mentor lists. When
              a mentor has added a Cal.com booking link, you can pick a time for
              a short 1:1 chat straight from their card. Every card also links to
              the mentor&apos;s profile and any social accounts they share.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-primary">What to bring to a chat</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>A question about your code, your setup or a bug you are stuck on.</li>
              <li>Career questions: what to learn next, how to get a first internship or job.</li>
              <li>Your hackathon project: the idea, the plan, or the demo you are preparing.</li>
            </ul>
            <p className="mt-2">
              A short chat goes further with a link to your repository or a few
              lines on what you have tried. Mentors are volunteers, so be on
              time and say thanks. The{" "}
              <Link href="/policies/code-of-conduct" className="font-semibold text-primary-red hover:underline">
                Code of Conduct
              </Link>{" "}
              applies to mentoring chats as it does to every Butwal Hacks space.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-primary">Mentors at events</h2>
            <p className="mt-2">
              Mentors are also on site at Butwal Hacks hackathons to help
              first-timers through their first build. If you are new, read{" "}
              <Link href="/guides/how-to-join-a-hackathon-in-nepal" className="font-semibold text-primary-red hover:underline">
                how to join a hackathon in Nepal
              </Link>{" "}
              and check the{" "}
              <Link href="/events" className="font-semibold text-primary-red hover:underline">
                upcoming events
              </Link>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-primary">Become a mentor</h2>
            <p className="mt-2">
              Any member can mentor: switch on &ldquo;Available for
              Mentorship&rdquo; in your profile settings and, if you like, add
              a Cal.com link for 15-minute chats. Your profile then appears in
              this directory.
              {APP_MAINTENANCE
                ? ` Profiles are edited in the Butwal Hacks app, which is under maintenance until ${APP_MAINTENANCE.backBy}; until then, `
                : " Questions? "}
              <Link href="/contact?topic=volunteer" className="font-semibold text-primary-red hover:underline">
                {APP_MAINTENANCE ? "tell us you want to volunteer" : "Get in touch"}
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
