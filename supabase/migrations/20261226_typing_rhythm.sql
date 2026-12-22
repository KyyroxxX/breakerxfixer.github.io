-- Ritmo de escritura en los concursos.
--
-- La sala del reto manda cada 30 segundos, si ha habido actividad en el editor,
-- un resumen de cómo se ha escrito: caracteres tecleados, borrados y saltos del
-- cursor. No se guarda qué teclas ni qué texto, solo los recuentos.
--
-- Sirve de contexto a la revisión de integridad (y a un administrador que mire
-- el caso). El ritmo por sí solo nunca pone un aviso: eso lo impone el código
-- de la función contest-integrity.
--
-- Ejecutar una vez en el editor SQL.

ALTER TABLE public.contest_activity DROP CONSTRAINT IF EXISTS contest_activity_event_check;
ALTER TABLE public.contest_activity ADD CONSTRAINT contest_activity_event_check
  CHECK (event IN ('open', 'paste', 'blur', 'focus', 'run', 'submit', 'typing'));

CREATE OR REPLACE FUNCTION public.log_contest_activity(
  p_contest_id UUID,
  p_challenge_code TEXT,
  p_event TEXT,
  p_detail JSONB DEFAULT '{}'::jsonb,
  p_script TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_mode TEXT;
  v_recent INTEGER;
BEGIN
  IF v_uid IS NULL THEN RETURN; END IF;
  SELECT integrity_mode INTO v_mode FROM public.contests WHERE id = p_contest_id;
  IF v_mode IS NULL OR v_mode = 'off' THEN RETURN; END IF;
  IF p_event NOT IN ('open', 'paste', 'blur', 'focus', 'run', 'submit', 'typing') THEN RETURN; END IF;

  -- Límite sencillo: 120 eventos por usuario y minuto.
  SELECT count(*) INTO v_recent FROM public.contest_activity
   WHERE user_id = v_uid AND created_at > NOW() - INTERVAL '1 minute';
  IF v_recent >= 120 THEN RETURN; END IF;

  INSERT INTO public.contest_activity (contest_id, challenge_code, user_id, event, detail)
  VALUES (p_contest_id, left(p_challenge_code, 32), v_uid, p_event,
          CASE WHEN pg_column_size(p_detail) > 4000 THEN '{}'::jsonb ELSE COALESCE(p_detail, '{}'::jsonb) END);

  IF p_event IN ('run', 'submit') AND p_script IS NOT NULL AND char_length(p_script) BETWEEN 1 AND 20000 THEN
    INSERT INTO public.contest_submissions (contest_id, challenge_code, user_id, script)
    VALUES (p_contest_id, left(p_challenge_code, 32), v_uid, p_script);
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.log_contest_activity(UUID, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_contest_activity(UUID, TEXT, TEXT, JSONB, TEXT) TO authenticated;

-- Comprobación: debe salir 'typing' en la lista de eventos permitidos.
SELECT pg_get_constraintdef(oid) AS eventos_permitidos
  FROM pg_constraint WHERE conname = 'contest_activity_event_check';
