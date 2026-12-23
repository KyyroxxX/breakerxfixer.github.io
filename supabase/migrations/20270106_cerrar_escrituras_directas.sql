-- Cierra escrituras directas que la web no usa.
--
-- La web escribe estas tablas a traves de funciones que comprueban cada cosa,
-- pero ademas estaban abiertas a cualquier usuario con sesion que llamara a la
-- API a mano. Podia, por ejemplo, apuntarse retos de concurso con los puntos
-- que quisiera. Las funciones y el juez no se ven afectados. No borra datos.
-- Se puede ejecutar mas de una vez.

BEGIN;
-- Puntos, resoluciones y flags: solo los escribe el servidor.
DROP POLICY IF EXISTS "contest_solves_insert_own" ON public.contest_solves;
REVOKE INSERT, UPDATE, DELETE ON public.contest_solves    FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.solves            FROM anon, authenticated;
REVOKE ALL                    ON public.challenge_secrets FROM anon, authenticated;

-- Perfil: desde la web solo se cambia la foto.
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT  UPDATE (avatar_url)    ON public.profiles TO authenticated;

-- Mensajes: quien los recibe puede marcarlos como leidos, no reescribirlos.
REVOKE UPDATE           ON public.messages FROM anon, authenticated;
GRANT  UPDATE (read_at) ON public.messages TO authenticated;

-- Amistades: una solicitud nace pendiente y se responde con su funcion.
DROP POLICY IF EXISTS "Auth users can send friend requests" ON public.friendships;
CREATE POLICY "Auth users can send friend requests" ON public.friendships
  FOR INSERT WITH CHECK (auth.uid() = requester_id AND requester_id <> addressee_id AND status = 'pending');
REVOKE UPDATE ON public.friendships FROM anon, authenticated;

-- Writeups: se envian con su funcion, que los deja pendientes de moderacion.
REVOKE INSERT, UPDATE ON public.community_writeups FROM anon, authenticated;

-- Tablas internas que la web no lee: nadie entra por la API.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['admin_handle_allowlist', 'submission_logs', 'tracks'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END $$;
COMMIT;

