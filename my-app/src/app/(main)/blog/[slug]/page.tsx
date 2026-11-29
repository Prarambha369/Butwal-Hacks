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
  return posts.map((post) => ({
    slug: post.slug,
  }));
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
          <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-1 text-[10px] font-medium text-muted-foreground">
            Engineering Log
          </span>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-primary leading-[1.05]">
            {post.title}
          </h1>
          <div className="flex items-center gap-4 text-muted-foreground font-mono text-sm">
            <span>{post.publishedAt}</span>
            <span>•</span>
            <span>5 min read</span>
            <span>•</span>
            <span className="text-primary-red">By {post.authorName ?? 'Butwal Hacks Team'}</span>
          </div>
        </div>

        {/* Featured Image */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl mb-12 border border-border/30 bg-surface">
          <Image 
            src={post.cover_image || "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=1200"} 
            alt={post.title} 
            fill
            className="object-cover transition-transform duration-500 hover:scale-[1.02]"
            sizes="(max-width: 768px) 100vw, 800px"
            priority
          />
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

        {/* Article Content */}
        <div className="space-y-8 text-lg leading-relaxed text-text-body">
          <p>{post.excerpt}</p>

          {post.body.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}

          <h2 className="text-2xl font-bold text-primary leading-[1.2]">Build where the problem lives</h2>
          <p>
            Butwal is where rural and urban Nepal meet. The problems here are real — 
            and the people who live with them should be the ones building the solutions. 
            We run hackathons in the communities they serve, not in a Kathmandu co-working space.
          </p>
          
          <div className="p-6 rounded-xl border border-primary-red/30 bg-primary-red/5 my-8">
            <p className="italic text-primary font-medium">
              &quot;Builders who understand the problem because they live it — that&apos;s who we need.&quot;
            </p>
          </div>

          <h2 className="text-2xl font-bold text-primary leading-[1.2]">What we provide</h2>
          <p>
            Internet, mentorship, a venue, and food — everything a student needs to show up and build for 48 hours. 
            No registration fees, no experience required, no fine print.
          </p>

          <div className="bg-surface p-6 rounded-xl border border-border font-mono text-sm leading-loose overflow-x-auto">
            <span className="text-status-blue">function</span> buildProject(student, weekend) {'{'} <br />
            &nbsp;&nbsp;<span className="text-muted-foreground">{"// Internet, mentorship, food — that's it"}</span> <br />
            &nbsp;&nbsp;<span className="text-status-blue">return</span> student.ship(weekend); <br />
            {'}'}
          </div>
        </div>
      </div>
    </div>
  );
}
