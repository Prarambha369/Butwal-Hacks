import TestimonialCarousel, { type CarouselTestimonial } from "@/components/testimonials-carousel"
import { getApprovedTestimonials } from "@/lib/public-reads/testimonials"

/**
 * TestimonialsSection — real community voices only.
 * Reads approved (+featured-first) rows; never invents entries.
 * Empty state stays honest instead of showing placeholder people.
 */
export async function TestimonialsSection() {
  const rows = await getApprovedTestimonials(12)

  const items: CarouselTestimonial[] = rows
    .filter((r) => (r.comment ?? "").trim().length > 0)
    .map((r) => {
      // shortcut: a name built into the static page stays until the next deploy
      // after its owner goes private; load these at run time once members are quoted.
      const member = r.profile?.is_listed ? r.profile : null
      return {
        quote: (r.comment ?? "").trim(),
        name: r.guest_name || member?.full_name || "A Mysterious Hacker",
        sub: r.guest_title || (member?.bh_id ? `BH-ID ${member.bh_id}` : null),
        avatarUrl: member?.avatar_url ?? null,
        rating: r.rating,
        vip: r.author_type === "maintainer",
        source: r.source,
      }
    })

  return (
    <section className="border-b border-border bg-background/30 px-6 py-28" aria-label="Testimonials">
      <div className="mx-auto w-full max-w-4xl text-center">
        <h2 className="text-4xl font-extrabold leading-tight text-primary md:text-5xl">
          What Builders Say
        </h2>

        {items.length === 0 ? (
          <p className="mx-auto mt-10 max-w-xl text-sm leading-relaxed text-muted-foreground">
            No stories published yet — share yours with the form below and it will
            appear here once a maintainer approves it.
          </p>
        ) : (
          <TestimonialCarousel items={items} />
        )}
      </div>
    </section>
  )
}
