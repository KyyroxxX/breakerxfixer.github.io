-- Arregla el error al enviar flags: "function digest(text, unknown) does not exist".
--
-- digest() y crypt() son de la extension pgcrypto, que en Supabase vive en el
-- esquema "extensions", y submit_flag solo buscaba en "public". Se anade ese
-- esquema a la ruta de busqueda de las funciones que lo necesitan; su codigo
-- no cambia. Se puede ejecutar mas de una vez.

DO $$
DECLARE
  esquema TEXT;
  f RECORD;
  ruta TEXT;
BEGIN
  SELECT n.nspname INTO esquema
    FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pgcrypto';
  IF esquema IS NULL THEN
    RAISE EXCEPTION 'La extension pgcrypto no esta instalada';
  END IF;

  FOR f IN
    SELECT p.oid::regprocedure AS firma,
           (SELECT substr(c, 13) FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%') AS ruta
      FROM pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace
       AND p.prokind = 'f'
       AND p.prosrc ~* '(^|[^.\w])(digest|crypt|gen_salt|hmac|gen_random_bytes)\s*\('
       AND NOT EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    ruta := COALESCE(NULLIF(f.ruta, '""'), 'public');
    IF position(esquema IN ruta) = 0 THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = %s, %I', f.firma, ruta, esquema);
    END IF;
  END LOOP;
END $$;

