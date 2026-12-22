-- Opening the dashboard took about 45 separate requests per member, so many members signing in
-- together had to queue. These two functions return the same data in one request each.
-- SECURITY INVOKER: row level security applies exactly as it did to the separate queries.

-- Everything the dashboard page needs.
CREATE OR REPLACE FUNCTION public.portal_home()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH my_wings AS (
    SELECT cm.committee_id, cm.position::text AS position, c.name
    FROM committee_members cm
    LEFT JOIN committees c ON c.id = cm.committee_id
    WHERE cm.user_id = auth.uid()
  )
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object(
    'profile', (SELECT to_jsonb(p) FROM profiles p WHERE p.id = auth.uid()),
    'memberships', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('committee_id', w.committee_id, 'position', w.position, 'committees', jsonb_build_object('name', w.name)))
      FROM my_wings w), '[]'::jsonb),
    'committees', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.name) FROM committees c WHERE c.type::text = 'regular' AND c.active), '[]'::jsonb),
    'unread_messages', (
      SELECT count(*) FROM direct_messages d WHERE d.receiver_id = auth.uid() AND d.read IS NOT TRUE),
    'election', (
      SELECT jsonb_build_object('tab_visible', e.tab_visible, 'status', e.status, 'results_visible', e.results_visible, 'contestants_finalized', e.contestants_finalized)
      FROM ec_elections e LIMIT 1),
    'is_referee', EXISTS (SELECT 1 FROM kickoff_referees r WHERE r.user_id = auth.uid()),
    'open_proposals', (
      SELECT count(*) FROM events e
      WHERE e.status::text IN ('review_by_cohead', 'pending_head_approval', 'pending_ec_approval', 'pending_faculty_approval')),
    'pending_tasks', (
      SELECT count(*) FROM task_assignments t
      WHERE t.assigned_to_committee IN (SELECT committee_id FROM my_wings) AND t.status::text IN ('approved', 'in_progress')),
    'head_approvals', (
      SELECT count(*) FROM events e
      WHERE e.status::text = 'pending_head_approval'
        AND e.committee_id IN (SELECT committee_id FROM my_wings WHERE position IN ('head', 'co_head'))),
    'office_approvals', (
      SELECT count(*) FROM events e
      WHERE e.status::text = 'pending_ec_approval'
        AND NOT EXISTS (SELECT 1 FROM ec_approvals a WHERE a.event_id = e.id AND a.user_id = auth.uid() AND a.approved)),
    'faculty_approvals', (SELECT count(*) FROM events e WHERE e.status::text = 'pending_faculty_approval'),
    'calendar_events', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'date', e.date, 'event_date', e.event_date, 'end_date', e.end_date,
        'location', e.location, 'status', e.status, 'committees', jsonb_build_object('name', c.name)) ORDER BY e.date)
      FROM events e LEFT JOIN committees c ON c.id = e.committee_id), '[]'::jsonb),
    'calendar_meetings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'meeting_date', m.meeting_date, 'location', m.location,
        'status', m.status, 'committee', jsonb_build_object('name', c.name)) ORDER BY m.meeting_date)
      FROM meetings m LEFT JOIN committees c ON c.id = m.committee_id), '[]'::jsonb),
    'notices', COALESCE((
      SELECT jsonb_agg(to_jsonb(n) || jsonb_build_object('author', jsonb_build_object('name', p.name)) ORDER BY n.created_at DESC)
      FROM chapter_notices n LEFT JOIN profiles p ON p.id = n.author_id), '[]'::jsonb)
  ) END;
$$;

-- Everything the sidebar, header, pop-ups and notification bell need on every dashboard screen.
CREATE OR REPLACE FUNCTION public.portal_shell()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object(
    'profile', (SELECT to_jsonb(p) FROM profiles p WHERE p.id = auth.uid()),
    'memberships', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('committee_id', cm.committee_id, 'position', cm.position))
      FROM committee_members cm WHERE cm.user_id = auth.uid()), '[]'::jsonb),
    'can_access_hiring', can_access_hiring(auth.uid()),
    'can_post_notice', can_post_chapter_notice(auth.uid()),
    'logo_url', (SELECT l.logo_url FROM logo_settings l WHERE l.is_active ORDER BY l.uploaded_at DESC LIMIT 1),
    'notifications', COALESCE((
      SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC)
      FROM (SELECT * FROM notifications WHERE user_id = auth.uid() ORDER BY created_at DESC LIMIT 20) n), '[]'::jsonb),
    'live_events', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'event_date', e.event_date, 'end_date', e.end_date,
        'location', e.location, 'status', e.status) ORDER BY e.event_date)
      FROM (SELECT * FROM events WHERE status::text IN ('active', 'in_progress', 'faculty_approved') ORDER BY event_date LIMIT 80) e), '[]'::jsonb)
  ) END;
$$;

REVOKE ALL ON FUNCTION public.portal_home() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.portal_shell() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portal_home() TO authenticated;
GRANT EXECUTE ON FUNCTION public.portal_shell() TO authenticated;
