-- Preferencias por usuario (para que no se pierdan al cambiar de equipo).
-- De momento guarda el fondo de la terminal; es un jsonb general para añadir
-- más preferencias en el futuro sin tocar la tabla. Ejecutar una vez.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS prefs JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Leer tus propias preferencias.
CREATE OR REPLACE FUNCTION public.bxf_get_prefs()
RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$ SELECT COALESCE(prefs, '{}'::jsonb) FROM public.profiles WHERE id = auth.uid(); $$;

-- Guardar una preferencia (una clave dentro del jsonb). Límite de tamaño para
-- no meter imágenes enormes en la fila del perfil.
CREATE OR REPLACE FUNCTION public.bxf_set_pref(p_key TEXT, p_value JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v JSONB;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'UNAUTHENTICATED'); END IF;
  IF p_key IS NULL OR char_length(p_key) > 40 THEN RETURN jsonb_build_object('ok', false, 'error', 'BAD_KEY'); END IF;
  IF pg_column_size(p_value) > 3500000 THEN RETURN jsonb_build_object('ok', false, 'error', 'TOO_BIG'); END IF;
  UPDATE public.profiles SET prefs = COALESCE(prefs, '{}'::jsonb) || jsonb_build_object(p_key, p_value)
   WHERE id = auth.uid()
   RETURNING prefs INTO v;
  RETURN jsonb_build_object('ok', true, 'prefs', v);
END;
$$;

REVOKE ALL ON FUNCTION public.bxf_get_prefs() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bxf_set_pref(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bxf_get_prefs() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bxf_set_pref(TEXT, JSONB) TO authenticated;
