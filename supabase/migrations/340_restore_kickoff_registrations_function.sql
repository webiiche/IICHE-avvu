-- This function from 319 never reached the live database, so Events heads could not see Kickoff registrations.
-- Unlike 319, it only reads the linked Kickoff form, takes the questions from forms.fields
-- (form_fields is empty) and never returns a password answer.
CREATE OR REPLACE FUNCTION public.get_kickoff_form_registrations(p_form_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_form_id uuid;
  v_fields jsonb := '[]'::jsonb;
  v_responses jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.can_manage_kickoff(auth.uid()) THEN
    RAISE EXCEPTION 'Only Kick Off managers can view registration responses.';
  END IF;

  SELECT registration_form_id INTO v_form_id
  FROM public.tournament_settings
  ORDER BY updated_at DESC NULLS LAST
  LIMIT 1;

  -- Managing Kickoff must not open the answers to other forms, such as hiring.
  IF p_form_id IS NOT NULL AND p_form_id IS DISTINCT FROM v_form_id THEN
    IF NOT public.is_super_admin_user() THEN
      RAISE EXCEPTION 'Only the linked Kick Off registration form can be read here.';
    END IF;
    v_form_id := p_form_id;
  END IF;

  IF v_form_id IS NULL THEN
    RETURN jsonb_build_object('form_id', NULL, 'fields', '[]'::jsonb, 'responses', '[]'::jsonb);
  END IF;

  SELECT COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id', q.f->>'id', 'label', q.f->>'label', 'field_type', q.f->>'field_type') ORDER BY q.ord)
    FROM public.forms fm, jsonb_array_elements(fm.fields) WITH ORDINALITY AS q(f, ord)
    WHERE fm.id = v_form_id AND q.f->>'field_type' IS DISTINCT FROM 'password'
  ), '[]'::jsonb) INTO v_fields;

  SELECT COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', fr.id,
      'responses', fr.responses - 'Password' - 'f_account_password',
      'created_at', fr.created_at
    ) ORDER BY fr.created_at ASC)
    FROM public.form_responses fr
    WHERE fr.form_id = v_form_id
      AND NOT COALESCE(fr.is_test, false)
  ), '[]'::jsonb) INTO v_responses;

  RETURN jsonb_build_object(
    'form_id', v_form_id,
    'fields', v_fields,
    'responses', v_responses
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_kickoff_form_registrations(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_kickoff_form_registrations(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
