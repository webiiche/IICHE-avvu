-- Task and event alerts are created by database triggers, so no browser sends the phone push for them.
-- The old webhook read app.* settings that were never set. This one reads a key kept in Supabase Vault,
-- which must match PUSH_WEBHOOK_SECRET in Vercel.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'push_webhook_secret') THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'push_webhook_secret',
      'Same value as PUSH_WEBHOOK_SECRET in Vercel'
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.notify_push_on_notification_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_secret text;
BEGIN
  -- Depth 1 is a row saved by the app, which sends its own push. Deeper rows come from another trigger.
  IF pg_trigger_depth() < 2 THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.user_id = NEW.user_id) THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'push_webhook_secret';
  IF COALESCE(v_secret, '') = '' THEN
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := 'https://www.iicheavvu.in/api/push/dispatch-internal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
    body := jsonb_build_object(
      'userId', NEW.user_id,
      'title', NEW.title,
      'body', NEW.message,
      'url', COALESCE(NEW.link, '/dashboard')
    ),
    timeout_milliseconds := 10000
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- A failed push must never stop the task or event from being saved.
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_push_on_notification_insert() FROM PUBLIC, anon, authenticated;
