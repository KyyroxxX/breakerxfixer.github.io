-- Corrección de permisos: `grant_teacher` se podía llamar sin sesión, porque
-- Supabase concede EXECUTE al rol `anon` por defecto y la función solo
-- comprobaba a los usuarios con sesión. Ejecutar una vez en el editor SQL.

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

-- Ninguna de estas funciones tiene sentido sin sesión.
REVOKE EXECUTE ON FUNCTION public.grant_teacher(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_contest_activity(UUID, TEXT, TEXT, JSONB, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.contest_wipe_participant(UUID, UUID, BIGINT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.contest_dismiss_review(BIGINT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.contest_apply_strike(UUID, UUID, TEXT, BIGINT) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.contest_lift_disqualification(UUID, UUID) FROM anon;
REVOKE EXECUTE ON FUNCTION public.teacher_list_templates() FROM anon;
REVOKE EXECUTE ON FUNCTION public.teacher_list_my_contests() FROM anon;
REVOKE EXECUTE ON FUNCTION public.teacher_create_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.teacher_update_contest(UUID, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION public.teacher_delete_contest(UUID) FROM anon;

-- Comprobación: aquí solo deben salir las cuentas a las que tú has dado el rol.
SELECT t.user_id, p.username, t.display_name, t.granted_at
  FROM public.teacher_users t JOIN public.profiles p ON p.id = t.user_id;
