-- 151: Unpublish the two placeholder blog posts seeded by migrations 122/143.
--
-- They were template content (stock Unsplash covers, two generic sentences
-- each) and the site no longer serves them: their URLs 308 to /blog
-- (my-app/src/lib/site-redirects.ts). Rows are hidden, not deleted, so an
-- editor can still read or rewrite them from the maintainer dashboard.
--
-- Production had no blog_posts rows when this was written, so this is a
-- no-op there; it matters for any database built from the migrations, where
-- 122/143 seed both posts as published. Idempotent.

UPDATE public.blog_posts
SET is_published = false
WHERE slug IN ('why-butwal-needs-community-tech', 'building-open-mentorship-culture')
  AND is_published = true;
