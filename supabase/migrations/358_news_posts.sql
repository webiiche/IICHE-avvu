-- News page: posts by faculty, the HOD, office bearers and admins, beside the automatic news.
-- Until this is applied the page works, but posts cannot be added.
-- Safe to run again. Deletes nothing. Needs 300.

CREATE TABLE IF NOT EXISTS public.news_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL CHECK (topic IN ('industry', 'innovations', 'incidents', 'internships', 'department')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 3000),
  link text CHECK (link ~* '^https?://' AND length(link) <= 2000),
  closes_on date,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_news_posts_topic ON public.news_posts(topic, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_posts_author ON public.news_posts(author_id);

ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.news_posts FROM anon, authenticated;
GRANT SELECT, DELETE ON public.news_posts TO authenticated;
-- The date of a post is always set by the database.
GRANT INSERT (topic, title, body, link, closes_on, author_id) ON public.news_posts TO authenticated;

DROP POLICY IF EXISTS news_posts_read ON public.news_posts;
CREATE POLICY news_posts_read ON public.news_posts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS news_posts_add ON public.news_posts;
CREATE POLICY news_posts_add ON public.news_posts FOR INSERT TO authenticated
  WITH CHECK (author_id = (SELECT auth.uid()) AND (SELECT public.can_post_chapter_notice(auth.uid())));

DROP POLICY IF EXISTS news_posts_remove ON public.news_posts;
CREATE POLICY news_posts_remove ON public.news_posts FOR DELETE TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND (p.is_admin IS TRUE OR p.is_faculty IS TRUE))
  );

NOTIFY pgrst, 'reload schema';

-- Report only: should say "on".
SELECT 'news posts' AS item,
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.news_posts'::regclass)
             AND (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'news_posts') = 3
             AND NOT has_table_privilege('anon', 'public.news_posts', 'SELECT') THEN 'on' ELSE 'CHECK' END AS result;
