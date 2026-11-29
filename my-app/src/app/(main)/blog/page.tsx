export const dynamic = "force-static";
export const revalidate = 3600;

import type { Metadata } from "next"
import Link from "next/link"
import { PenLine } from "lucide-react"
import { BlogContent } from "@/components/blog/blog-content"
import { EmptyState } from "@/components/ui/empty-state"
import { getPublishedPosts } from "@/lib/public-reads/blog"
import { buildPageMetadata } from "@/lib/seo"

const DESCRIPTION = "Stories from Butwal Hacks: events, student builds, and learning to code in Nepal."

/**
 * Indexable only while there is at least one published post. An empty blog is
 * a thin page, so it is noindex (and left out of sitemap.ts) until a real post
 * exists. The static site re-evaluates this on its next build.
 */
export async function generateMetadata(): Promise<Metadata> {
  const posts = await getPublishedPosts()
  return buildPageMetadata({
    title: "Blog",
    description: DESCRIPTION,
    path: "/blog",
    robots: posts.length === 0 ? { index: false, follow: true } : undefined,
  })
}

export default async function BlogPage() {
  // Published DB rows; content.ts is the (empty) fallback inside the read.
  const posts = await getPublishedPosts();
  return (
    <main className="min-h-dvh bg-background text-primary">

      <section className="px-4 py-10">
        <div className="mx-auto mb-8 flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground">
            Stories from the community
          </p>
          <Link
            href="/dashboard/blog"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-xs font-bold text-primary transition-colors hover:border-primary-red/40"
          >
            <PenLine className="h-3.5 w-3.5 text-primary-red" aria-hidden="true" />
            Write a post
          </Link>
        </div>
        {posts.length > 0 ? (
          <BlogContent posts={posts} />
        ) : (
          <div className="mx-auto max-w-3xl">
            <h1 className="mb-8 text-5xl font-black tracking-tight text-primary sm:text-6xl">Blog</h1>
            <EmptyState
              icon={<PenLine className="h-10 w-10" aria-hidden="true" />}
              title="No posts yet"
              description="Write-ups from our events and from members will appear here once they are published."
              actions={[
                { label: "See past events", href: "/events", variant: "primary" },
                { label: "Write a post", href: "/dashboard/blog", variant: "secondary" },
              ]}
            />
          </div>
        )}
      </section>

    </main>
  )
}
