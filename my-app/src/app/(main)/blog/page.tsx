export const dynamic = "force-static";
export const revalidate = 3600;

import type { Metadata } from "next"
import Link from "next/link"
import { BlogContent } from "@/components/blog/blog-content"
import { getPublishedPosts } from "@/lib/public-reads/blog"
import { buildPageMetadata } from "@/lib/seo"
import { cn } from "@/lib/utils"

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
      <section className="px-4 py-8 sm:py-16">
        <div className={cn("mx-auto", posts.length > 0 ? "max-w-7xl" : "max-w-4xl")}>
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">Blog</h1>
            <Link href="/dashboard/blog" prefetch={false} className="bh-btn-secondary text-sm">
              Write a post
            </Link>
          </div>
          {posts.length > 0 ? (
            <BlogContent posts={posts} />
          ) : (
            <div className="bh-card p-8 sm:p-12">
              <h2 className="text-lg font-bold text-primary">No posts yet</h2>
              <p className="mt-2 text-secondary">
                Write-ups from our events and from members will appear here once they are published.
              </p>
              <Link href="/events#past-heading" prefetch={false} className="bh-btn-primary mt-5 text-sm">
                See past events
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
