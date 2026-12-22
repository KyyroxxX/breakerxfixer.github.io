-- Roles de la plataforma: quita el admin a 0xwinter y areman-05, se lo da a
-- joizri y crea el rol de creador para k1r0x.
-- Ejecutar una vez en el editor SQL de Supabase. Es idempotente.

-- 1) Rol de creador: por encima de admin. Es el único que puede dar o quitar
--    el rol de admin desde la API, y su propio admin no se puede retirar.
CREATE TABLE IF NOT EXISTS public.creator_users (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.creator_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS creator_users_read ON public.creator_users;
CREATE POLICY creator_users_read ON public.creator_users FOR SELECT USING (TRUE);

CREATE OR REPLACE FUNCTION public.is_creator()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.creator_users c WHERE c.user_id = auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.is_creator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_creator() TO authenticated;

-- Dar o quitar el admin a una cuenta por su alias. Solo el creador.
CREATE OR REPLACE FUNCTION public.creator_set_admin(p_username TEXT, p_is_admin BOOLEAN)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.is_creator() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT id INTO v_id FROM public.profiles WHERE lower(username) = lower(p_username) LIMIT 1;
  IF v_id IS NULL THEN RETURN 'USER_NOT_FOUND'; END IF;
  IF p_is_admin THEN
    INSERT INTO public.admin_users (user_id, granted_by) VALUES (v_id, auth.uid())
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    IF EXISTS (SELECT 1 FROM public.creator_users WHERE user_id = v_id) THEN
      RAISE EXCEPTION 'CANNOT_DEMOTE_CREATOR';
    END IF;
    DELETE FROM public.admin_users WHERE user_id = v_id;
  END IF;
  RETURN 'OK';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.creator_set_admin(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.creator_set_admin(TEXT, BOOLEAN) TO authenticated;

-- El admin del creador no se puede borrar, ni siquiera desde otra función.
CREATE OR REPLACE FUNCTION public.trg_admin_users_protect_creator()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.creator_users c WHERE c.user_id = OLD.user_id) THEN
    RAISE EXCEPTION 'CANNOT_DEMOTE_CREATOR';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS admin_users_protect_creator ON public.admin_users;
CREATE TRIGGER admin_users_protect_creator
  BEFORE DELETE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.trg_admin_users_protect_creator();

-- 2) k1r0x: creador (y admin, por si no lo fuera ya)
INSERT INTO public.creator_users (user_id)
SELECT id FROM public.profiles WHERE lower(username) = 'k1r0x'
ON CONFLICT (user_id) DO NOTHING;
INSERT INTO public.admin_users (user_id)
SELECT id FROM public.profiles WHERE lower(username) = 'k1r0x'
ON CONFLICT (user_id) DO NOTHING;

-- 3) Quitar el admin a 0xwinter y areman-05
DELETE FROM public.admin_users
 WHERE user_id IN (SELECT id FROM public.profiles WHERE lower(username) IN ('0xwinter', 'areman-05'));

-- 4) Dar el admin a joizri
INSERT INTO public.admin_users (user_id)
SELECT id FROM public.profiles WHERE lower(username) = 'joizri'
ON CONFLICT (user_id) DO NOTHING;

-- 5) Si existe la lista de alias permitidos, dejarla coherente
DO $$
BEGIN
  IF to_regclass('public.admin_handle_allowlist') IS NOT NULL THEN
    EXECUTE $q$UPDATE public.admin_handle_allowlist SET is_enabled = FALSE
               WHERE lower(username) IN ('0xwinter', 'areman-05')$q$;
    EXECUTE $q$INSERT INTO public.admin_handle_allowlist (username, is_enabled)
               SELECT 'joizri', TRUE
               WHERE NOT EXISTS (SELECT 1 FROM public.admin_handle_allowlist WHERE lower(username) = 'joizri')$q$;
    EXECUTE $q$UPDATE public.admin_handle_allowlist SET is_enabled = TRUE WHERE lower(username) = 'joizri'$q$;
  END IF;
END $$;

-- Comprobación: así queda el staff.
SELECT p.username,
       (c.user_id IS NOT NULL) AS creador,
       (a.user_id IS NOT NULL) AS admin
  FROM public.profiles p
  LEFT JOIN public.admin_users a ON a.user_id = p.id
  LEFT JOIN public.creator_users c ON c.user_id = p.id
 WHERE a.user_id IS NOT NULL OR c.user_id IS NOT NULL
    OR lower(p.username) IN ('0xwinter', 'areman-05', 'joizri')
 ORDER BY creador DESC, admin DESC, p.username;
