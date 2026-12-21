-- Rol de profesor: puede crear y gestionar sus propios concursos a partir de
-- plantillas, sin ser administrador de la plataforma.
-- Ejecutar una vez en el editor SQL de Supabase. Es idempotente.

CREATE TABLE IF NOT EXISTS public.teacher_users (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name TEXT,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.teacher_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS teacher_users_self_read ON public.teacher_users;
CREATE POLICY teacher_users_self_read ON public.teacher_users
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE OR REPLACE FUNCTION public.is_teacher()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.teacher_users t WHERE t.user_id = auth.uid())
      OR public.is_admin();
$$;
GRANT EXECUTE ON FUNCTION public.is_teacher() TO authenticated, anon;

-- Dar el rol a una cuenta ya registrada, por nombre de usuario (solo desde el
-- editor SQL o un admin):  SELECT public.grant_teacher('pgaleote', 'Pedro Galeote');
CREATE OR REPLACE FUNCTION public.grant_teacher(p_username TEXT, p_display_name TEXT DEFAULT NULL)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  -- Desde el editor SQL no hay rol de API (auth.role() es NULL). Por la API solo un admin.
  IF auth.role() IS NOT NULL AND NOT public.is_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT id INTO v_id FROM public.profiles WHERE lower(username) = lower(p_username) LIMIT 1;
  IF v_id IS NULL THEN RETURN 'USER_NOT_FOUND'; END IF;
  INSERT INTO public.teacher_users (user_id, display_name) VALUES (v_id, p_display_name)
  ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name;
  RETURN 'OK';
END;
$$;
REVOKE ALL ON FUNCTION public.grant_teacher(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_teacher(TEXT, TEXT) TO authenticated;

-- Plantillas: un concurso marcado como plantilla se puede clonar.
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS template_label TEXT;

-- La plantilla principal: el concurso de Bash Scripting más reciente.
UPDATE public.contests SET is_template = TRUE, template_label = 'Concurso Bash Scripting'
 WHERE id = (SELECT id FROM public.contests
              WHERE title ILIKE 'Concurso Bash Scripting%' ORDER BY created_at DESC LIMIT 1)
   AND NOT EXISTS (SELECT 1 FROM public.contests WHERE is_template);

CREATE OR REPLACE FUNCTION public.teacher_list_templates()
RETURNS TABLE (id UUID, label TEXT, title TEXT, description TEXT, challenges BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, COALESCE(c.template_label, c.title), c.title, c.description,
         (SELECT count(*) FROM public.contest_challenges ch WHERE ch.contest_id = c.id)
    FROM public.contests c
   WHERE c.is_template AND public.is_teacher()
   ORDER BY c.template_label NULLS LAST, c.created_at DESC;
$$;
GRANT EXECUTE ON FUNCTION public.teacher_list_templates() TO authenticated;

CREATE OR REPLACE FUNCTION public.teacher_list_my_contests()
RETURNS TABLE (id UUID, title TEXT, description TEXT, status TEXT, starts_at TIMESTAMPTZ, ends_at TIMESTAMPTZ,
               access_scope TEXT, integrity_mode TEXT, challenges BIGINT, participants BIGINT)
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.title, c.description, c.status, c.starts_at, c.ends_at, c.access_scope,
         COALESCE(to_jsonb(c) ->> 'integrity_mode', 'off'),
         (SELECT count(*) FROM public.contest_challenges ch WHERE ch.contest_id = c.id),
         (SELECT count(DISTINCT s.user_id) FROM public.contest_solves s WHERE s.contest_id = c.id)
    FROM public.contests c
   WHERE public.is_teacher() AND NOT c.is_template
     AND (c.created_by = auth.uid() OR public.is_admin())
   ORDER BY c.starts_at DESC NULLS LAST, c.created_at DESC;
$$;
GRANT EXECUTE ON FUNCTION public.teacher_list_my_contests() TO authenticated;

-- Crear un concurso clonando una plantilla (retos y validadores incluidos).
CREATE OR REPLACE FUNCTION public.teacher_create_contest(
  p_template_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_access_scope TEXT DEFAULT 'public'
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tpl public.contests%ROWTYPE;
  v_new UUID := gen_random_uuid();
  v_slug TEXT;
  v_ch public.contest_challenges%ROWTYPE;
  v_new_ch UUID;
BEGIN
  IF NOT public.is_teacher() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF char_length(trim(COALESCE(p_title, ''))) < 3 THEN RAISE EXCEPTION 'TITLE_TOO_SHORT'; END IF;
  IF p_starts_at IS NULL OR p_ends_at IS NULL OR p_ends_at <= p_starts_at THEN RAISE EXCEPTION 'INVALID_DATES'; END IF;
  IF p_access_scope NOT IN ('public', 'internal') THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;

  SELECT * INTO v_tpl FROM public.contests WHERE id = p_template_id AND is_template;
  IF NOT FOUND THEN RAISE EXCEPTION 'TEMPLATE_NOT_FOUND'; END IF;

  v_slug := left(trim(both '-' from regexp_replace(lower(p_title), '[^a-z0-9]+', '-', 'g')), 60)
            || '-' || substr(replace(v_new::text, '-', ''), 1, 6);

  -- Copia todas las columnas de la plantilla y sobrescribe las propias del nuevo concurso.
  INSERT INTO public.contests
  SELECT * FROM jsonb_populate_record(NULL::public.contests,
    to_jsonb(v_tpl) || jsonb_build_object(
      'id', v_new, 'slug', v_slug, 'title', left(trim(p_title), 120),
      'description', COALESCE(NULLIF(trim(p_description), ''), v_tpl.description),
      'status', 'active', 'starts_at', p_starts_at, 'ends_at', p_ends_at,
      'access_scope', p_access_scope, 'created_by', auth.uid(),
      'created_at', NOW(), 'updated_at', NOW(),
      'is_template', FALSE, 'template_label', NULL));

  FOR v_ch IN SELECT * FROM public.contest_challenges WHERE contest_id = p_template_id LOOP
    v_new_ch := gen_random_uuid();
    INSERT INTO public.contest_challenges
    SELECT * FROM jsonb_populate_record(NULL::public.contest_challenges,
      to_jsonb(v_ch) || jsonb_build_object('id', v_new_ch, 'contest_id', v_new, 'created_at', NOW()));
    INSERT INTO public.contest_challenge_secrets
    SELECT (jsonb_populate_record(NULL::public.contest_challenge_secrets,
              to_jsonb(s) || jsonb_build_object('challenge_id', v_new_ch))).*
      FROM public.contest_challenge_secrets s WHERE s.challenge_id = v_ch.id;
  END LOOP;

  RETURN v_new;
END;
$$;
REVOKE ALL ON FUNCTION public.teacher_create_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_create_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;

-- Cambiar fechas, título, descripción o cerrar un concurso propio.
CREATE OR REPLACE FUNCTION public.teacher_update_contest(
  p_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_status TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_teacher() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_ends_at <= p_starts_at THEN RAISE EXCEPTION 'INVALID_DATES'; END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('active', 'closed') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
  UPDATE public.contests
     SET title = left(trim(p_title), 120), description = p_description,
         starts_at = p_starts_at, ends_at = p_ends_at,
         status = COALESCE(p_status, status), updated_at = NOW()
   WHERE id = p_id AND NOT is_template AND (created_by = auth.uid() OR public.is_admin());
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTEST_NOT_FOUND'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.teacher_update_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_update_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;

-- Borrar un concurso propio (con sus retos y resultados).
CREATE OR REPLACE FUNCTION public.teacher_delete_contest(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_teacher() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  DELETE FROM public.contests
   WHERE id = p_id AND NOT is_template AND (created_by = auth.uid() OR public.is_admin());
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTEST_NOT_FOUND'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.teacher_delete_contest(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.teacher_delete_contest(UUID) TO authenticated;

-- El profesor ve las revisiones de integridad de sus concursos (si esa migración está aplicada).
DO $$
BEGIN
  IF to_regclass('public.contest_integrity_reviews') IS NOT NULL THEN
    DROP POLICY IF EXISTS contest_integrity_reviews_teacher_read ON public.contest_integrity_reviews;
    CREATE POLICY contest_integrity_reviews_teacher_read ON public.contest_integrity_reviews
      FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.contests c
         WHERE c.id = contest_integrity_reviews.contest_id AND c.created_by = auth.uid()));
  END IF;
END $$;
