import Image from 'next/image';
import { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import { blogPosts, events, getRelatedByTags } from '@/lib/content';
import { getPublishedPost, getPublishedPosts } from '@/lib/public-reads/blog';
import SafeJsonLd from '@/lib/json-ld';
import BreadcrumbJsonLd from '@/components/seo/breadcrumb-json-ld';
import { blogPostingJsonLd } from '@/lib/schema';
import { SITE_URL } from '@/lib/constants';
import { notFound } from 'next/navigation';
import RelatedLinks from '@/components/home/related-links';
import { IS_STATIC_EXPORT, STATIC_PLACEHOLDER } from '@/lib/static-params';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  
  if (!post) {
    return buildPageMetadata({
      title: 'Blog Post Not Found',
      description: 'We could not find that post. Try the blog list.',
      path: `/blog/${slug}`,
    });
  }

  return buildPageMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${slug}`,
  });
}

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  // Static export refuses a dynamic route with zero params; with no posts it
  // renders one placeholder slug, which this page turns into its 404.
  const slugs = posts.length > 0 || !IS_STATIC_EXPORT ? posts.map((post) => post.slug) : [STATIC_PLACEHOLDER];
  return slugs.map((slug) => ({ slug }));
}

export default async function BlogPost({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);

  if (!post) {
    notFound();
  }

  return (
    <div className="min-h-dvh pt-32 pb-24 px-6 md:px-20 bg-background">
      <BreadcrumbJsonLd
        crumbs={[
          { name: 'Blog', path: '/blog' },
          { name: post.title, path: `/blog/${slug}` },
        ]}
      />
      <SafeJsonLd
        data={blogPostingJsonLd({
          title: post.title,
          excerpt: post.excerpt,
          url: `${SITE_URL}/blog/${slug}`,
          datePublished: post.publishedAt,
          // dateModified only when the set_updated_at trigger actually moved
          // the row past its publish date; otherwise the builder falls back to
          // datePublished. Never present the publish date as a modification.
          dateModified:
            post.updatedAt && post.updatedAt.slice(0, 10) > post.publishedAt
              ? post.updatedAt
              : undefined,
          image: post.cover_image,
          keywords: post.tags,
          authorName: post.authorName,
        })}
      />
      <div className="max-w-3xl mx-auto">
        {/* Blog Header */}
        <div className="space-y-6 mb-12">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-primary leading-[1.05]">
            {post.title}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-muted-foreground font-mono text-sm">
            <time dateTime={post.publishedAt}>{post.publishedAt}</time>
            <span aria-hidden="true">•</span>
            {/* Byline only for a real person (author_name); otherwise the organisation. */}
            <span className="text-primary-red">By {post.authorName ?? 'Butwal Hacks'}</span>
          </div>
        </div>

        {post.cover_image && (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl mb-12 border border-border/30 bg-surface">
            <Image
              src={post.cover_image}
              alt=""
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 800px"
              priority
            />
          </div>
        )}

        {/* Article Content */}
        <div className="space-y-8 text-lg leading-relaxed text-text-body">
          <p>{post.excerpt}</p>

          {post.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>

        {/* Related links: other posts + events matched by tags */}
        <RelatedLinks
          title="Continue Reading"
          links={[
            ...getRelatedByTags(blogPosts, post.tags, { excludeSlug: slug }).map((p) => ({
              title: p.title,
              description: p.excerpt,
              href: `/blog/${p.slug}`,
              image: p.cover_image,
              meta: p.publishedAt,
            })),
            ...getRelatedByTags(events, post.tags, { max: 1 }).map((e) => ({
              title: e.title,
              description: e.summary,
              href: `/events/${e.slug}`,
              meta: e.status === 'completed' ? 'Past Event' : 'Upcoming',
            })),
          ]}
        />
      </div>
    </div>
  );
}
