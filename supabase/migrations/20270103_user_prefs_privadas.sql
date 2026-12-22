-- Preferencias de cuenta PRIVADAS.
--
-- La primera version (20270101) guardaba las preferencias en profiles.prefs,
-- pero la tabla profiles es de lectura publica: cualquiera podia leer las
-- notas, los borradores y los ajustes de cualquier usuario.
--
-- Aqui pasan a una tabla propia sin ninguna politica de acceso: solo se llega
-- a ella por las funciones bxf_get_prefs / bxf_set_pref, que usan auth.uid()
-- y por tanto solo devuelven o cambian las del propio usuario.
-- Los nombres de las funciones no cambian: la web no necesita tocarse.
-- Se puede ejecutar mas de una vez.

CREATE TABLE IF NOT EXISTS public.user_prefs (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  prefs      JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_prefs FROM PUBLIC, anon, authenticated;

-- Lo que ya hubiera en profiles.prefs se conserva.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'prefs') THEN
    EXECUTE $q$
      INSERT INTO public.user_prefs (user_id, prefs)
      SELECT id, prefs FROM public.profiles
       WHERE prefs IS NOT NULL AND prefs <> '{}'::jsonb
      ON CONFLICT (user_id) DO UPDATE SET prefs = EXCLUDED.prefs || public.user_prefs.prefs
    $q$;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.bxf_get_prefs()
RETURNS JSONB LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT prefs FROM public.user_prefs WHERE user_id = auth.uid()), '{}'::jsonb);
$$;

CREATE OR REPLACE FUNCTION public.bxf_set_pref(p_key TEXT, p_value JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'UNAUTHENTICATED'); END IF;
  IF p_key IS NULL OR char_length(p_key) > 40 THEN RETURN jsonb_build_object('ok', false, 'error', 'BAD_KEY'); END IF;
  IF pg_column_size(p_value) > 3500000 THEN RETURN jsonb_build_object('ok', false, 'error', 'TOO_BIG'); END IF;
  INSERT INTO public.user_prefs (user_id, prefs) VALUES (auth.uid(), jsonb_build_object(p_key, p_value))
  ON CONFLICT (user_id) DO UPDATE
     SET prefs = public.user_prefs.prefs || jsonb_build_object(p_key, p_value), updated_at = now()
  RETURNING prefs INTO v;
  RETURN jsonb_build_object('ok', true, 'prefs', v);
END $$;

REVOKE ALL ON FUNCTION public.bxf_get_prefs() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bxf_set_pref(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bxf_get_prefs() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bxf_set_pref(TEXT, JSONB) TO authenticated;

-- La columna publica deja de existir.
ALTER TABLE public.profiles DROP COLUMN IF EXISTS prefs;

-- Comprobacion: debe salir 0 (la columna ya no esta en profiles).
SELECT count(*) AS columna_prefs_en_profiles
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'prefs';
