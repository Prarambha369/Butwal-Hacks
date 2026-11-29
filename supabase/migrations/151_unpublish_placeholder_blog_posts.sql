-- 151: Unpublish the two placeholder blog posts seeded by migrations 122/143.
--
-- They were template content (stock Unsplash covers, two generic sentences
-- each) and the site no longer serves them: their URLs 308 to /blog
-- (my-app/src/lib/site-redirects.ts). Rows are hidden, not deleted. Both
-- slugs are now reserved redirects: a rewritten post needs a new slug.
--
-- When this was written the live site served the content.ts fallback
-- wording, not this seed, so no seeded row was published there. It matters
-- for any database built from the migrations, where 122/143 seed both posts
-- as published. Idempotent.

UPDATE public.blog_posts
SET is_published = false
WHERE slug IN ('why-butwal-needs-community-tech', 'building-open-mentorship-culture')
  AND is_published = true;
