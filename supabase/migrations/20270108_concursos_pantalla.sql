-- Concursos con grabacion de pantalla. Se puede ejecutar mas de una vez.
-- Los concursos y plantillas que ya existen siguen exactamente igual.

BEGIN;

-- 1. Marca del concurso. teacher_create_contest copia todas las columnas de la
--    plantilla, asi que los concursos creados desde ella la heredan.
ALTER TABLE public.contests ADD COLUMN IF NOT EXISTS screen_required BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Almacen privado de capturas: concurso/usuario/reto/sesion/hora-motivo.webp
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('contest-screens', 'contest-screens', FALSE, 614400, ARRAY['image/webp', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = FALSE, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Solo se sube a la carpeta propia, en un concurso con pantalla y mientras esta abierto.
CREATE OR REPLACE FUNCTION public.can_upload_contest_screen(p_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE v TEXT[] := string_to_array(p_name, '/');
BEGIN
  IF auth.uid() IS NULL OR p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]{1,32}/[0-9a-f-]{36}/[0-9]{13}-[a-z]{2,8}\.(webp|jpg)$' THEN
    RETURN FALSE;
  END IF;
  IF v[2] <> auth.uid()::text THEN RETURN FALSE; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.contests c
     WHERE c.id = v[1]::uuid AND c.screen_required
       AND c.status IN ('active', 'scheduled')
       AND (c.starts_at IS NULL OR c.starts_at <= now())
       AND (c.ends_at IS NULL OR c.ends_at > now())
  ) THEN RETURN FALSE; END IF;
  -- Tope por persona y concurso, para que nadie llene el almacen.
  RETURN (SELECT count(*) FROM storage.objects o
           WHERE o.bucket_id = 'contest-screens' AND starts_with(o.name, v[1] || '/' || v[2] || '/')) < 4000;
END $$;
REVOKE ALL ON FUNCTION public.can_upload_contest_screen(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_contest_screen(TEXT) TO authenticated;

-- Las ven los administradores y el profesor del concurso. Ni quien participa puede releerlas.
CREATE OR REPLACE FUNCTION public.can_read_contest_screens(p_contest TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_admin()
      OR EXISTS (SELECT 1 FROM public.contests c WHERE c.id::text = p_contest AND c.created_by = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.can_read_contest_screens(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_contest_screens(TEXT) TO authenticated;

DROP POLICY IF EXISTS contest_screens_upload ON storage.objects;
CREATE POLICY contest_screens_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'contest-screens' AND public.can_upload_contest_screen(name));
DROP POLICY IF EXISTS contest_screens_staff_read ON storage.objects;
CREATE POLICY contest_screens_staff_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'contest-screens' AND public.can_read_contest_screens(split_part(name, '/', 1)));

-- 3. Capturas de una persona en un reto, de la mas antigua a la mas nueva:
--    [[ruta, hora de llegada al servidor en ms], ...]
CREATE OR REPLACE FUNCTION public.contest_screens(p_contest_id UUID, p_user_id UUID, p_challenge_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.jwt() ->> 'role', '') <> 'service_role'
     AND COALESCE(current_setting('role', TRUE), '') <> 'service_role'
     AND NOT COALESCE(public.can_read_contest_screens(p_contest_id::text), FALSE) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  RETURN (
    SELECT COALESCE(jsonb_agg(jsonb_build_array(o.name, floor(extract(epoch FROM o.created_at) * 1000)) ORDER BY o.created_at), '[]'::jsonb)
      FROM storage.objects o
     WHERE o.bucket_id = 'contest-screens'
       AND starts_with(o.name, p_contest_id::text || '/' || p_user_id::text || '/' || regexp_replace(p_challenge_code, '[^A-Za-z0-9_-]', '_', 'g') || '/'));
END $$;
REVOKE ALL ON FUNCTION public.contest_screens(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contest_screens(UUID, UUID, TEXT) TO authenticated, service_role;

-- 4. Caducidad: 14 dias, o antes si se borra el concurso o la cuenta.
CREATE OR REPLACE FUNCTION public.expired_contest_screens()
RETURNS TEXT[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(array_agg(x.name), '{}') FROM (
    SELECT o.name FROM storage.objects o
     WHERE o.bucket_id = 'contest-screens'
       AND (o.created_at < now() - INTERVAL '14 days'
            OR NOT EXISTS (SELECT 1 FROM public.contests c WHERE c.id::text = split_part(o.name, '/', 1))
            OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id::text = split_part(o.name, '/', 2)))
     LIMIT 500) x;
$$;
REVOKE ALL ON FUNCTION public.expired_contest_screens() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expired_contest_screens() TO service_role;

-- 5. Una copia de cada plantilla actual, con grabacion de pantalla.
DO $$
DECLARE
  v_tpl public.contests%ROWTYPE;
  v_ch public.contest_challenges%ROWTYPE;
  v_new UUID;
  v_new_ch UUID;
  v_label TEXT;
BEGIN
  FOR v_tpl IN SELECT * FROM public.contests WHERE is_template AND NOT screen_required LOOP
    v_label := COALESCE(v_tpl.template_label, v_tpl.title) || ' · con pantalla grabada';
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.contests WHERE is_template AND template_label = v_label);
    v_new := gen_random_uuid();
    INSERT INTO public.contests
    SELECT * FROM jsonb_populate_record(NULL::public.contests,
      to_jsonb(v_tpl) || jsonb_build_object('id', v_new, 'slug', 'plantilla-pantalla-' || substr(v_new::text, 1, 8),
        'title', left(v_tpl.title || ' · con pantalla grabada', 120), 'template_label', v_label, 'screen_required', TRUE,
        'access_scope', 'internal', 'created_at', now(), 'updated_at', now()));
    FOR v_ch IN SELECT * FROM public.contest_challenges WHERE contest_id = v_tpl.id LOOP
      v_new_ch := gen_random_uuid();
      INSERT INTO public.contest_challenges
      SELECT * FROM jsonb_populate_record(NULL::public.contest_challenges,
        to_jsonb(v_ch) || jsonb_build_object('id', v_new_ch, 'contest_id', v_new, 'created_at', now()));
      INSERT INTO public.contest_challenge_secrets
      SELECT (jsonb_populate_record(NULL::public.contest_challenge_secrets,
                to_jsonb(s) || jsonb_build_object('challenge_id', v_new_ch))).*
        FROM public.contest_challenge_secrets s WHERE s.challenge_id = v_ch.id;
    END LOOP;
  END LOOP;
END $$;

COMMIT;

-- 6. Limpieza diaria: los archivos solo se borran bien desde la API de Storage,
--    asi que una tarea llama a contest-integrity?purge=1 (solo borra lo caducado).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net;
  PERFORM cron.schedule('borrar-capturas-caducadas', '17 4 * * *', $job$
    SELECT net.http_post(
      url := 'https://qkeiajxyynvpybctxxuv.supabase.co/functions/v1/contest-integrity?purge=1',
      headers := '{"Content-Type":"application/json","apikey":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrZWlhanh5eW52cHliY3R4eHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjgxODQsImV4cCI6MjA5MTcwNDE4NH0.JTeODgp_ho_XamO-2oR1h0HT-Sv-v9Fe2vpn4KFgOpE","Authorization":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrZWlhanh5eW52cHliY3R4eHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjgxODQsImV4cCI6MjA5MTcwNDE4NH0.JTeODgp_ho_XamO-2oR1h0HT-Sv-v9Fe2vpn4KFgOpE"}'::jsonb,
      body := '{}'::jsonb);
  $job$);
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Sin tarea diaria de limpieza: %', SQLERRM;
END $$;

-- Comprobacion: numero de plantillas con pantalla | 1 | 2 | 1
SELECT (SELECT count(*) FROM public.contests WHERE is_template AND screen_required) AS plantillas_con_pantalla,
       (SELECT count(*) FROM storage.buckets WHERE id = 'contest-screens' AND NOT public) AS almacen_privado,
       (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'contest_screens_%') AS permisos,
       (SELECT count(*) FROM pg_extension WHERE extname = 'pg_cron') AS limpieza_diaria;
