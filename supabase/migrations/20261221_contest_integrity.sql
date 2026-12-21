-- Integridad de concursos: registro de actividad, copia de cada envío y
-- revisiones (hechas por la Edge Function `contest-integrity` con Claude).
-- Ejecutar una vez en el editor SQL de Supabase. Es idempotente.

-- 1) Modo por concurso:
--    'off'  no se registra ni se revisa
--    'auto' cuando Claude está seguro de la copia: borra lo escrito, pone un aviso
--           y al tercer aviso descalifica (por defecto)
--    'flag' Claude solo marca; sanciona un admin
ALTER TABLE public.contests
  ADD COLUMN IF NOT EXISTS integrity_mode TEXT NOT NULL DEFAULT 'auto'
  CHECK (integrity_mode IN ('off', 'flag', 'auto'));

-- 2) Actividad del participante dentro del editor del concurso
CREATE TABLE IF NOT EXISTS public.contest_activity (
  id BIGSERIAL PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  challenge_code TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event TEXT NOT NULL CHECK (event IN ('open', 'paste', 'blur', 'focus', 'run', 'submit')),
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contest_activity_lookup
  ON public.contest_activity (contest_id, user_id, created_at);

-- 3) Copia del script en cada envío (el validador solo recibía la salida)
CREATE TABLE IF NOT EXISTS public.contest_submissions (
  id BIGSERIAL PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  challenge_code TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  script TEXT NOT NULL CHECK (char_length(script) <= 20000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contest_submissions_lookup
  ON public.contest_submissions (contest_id, challenge_code, user_id, created_at);

-- 4) Resultado de cada revisión
CREATE TABLE IF NOT EXISTS public.contest_integrity_reviews (
  id BIGSERIAL PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_code TEXT,
  verdict TEXT NOT NULL CHECK (verdict IN ('clean', 'suspicious', 'violation')),
  confidence NUMERIC(3, 2) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  summary TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  action TEXT NOT NULL DEFAULT 'none' CHECK (action IN ('none', 'warned', 'pending_admin', 'strike', 'wiped', 'dismissed')),
  reviewed_by TEXT NOT NULL DEFAULT 'claude',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_contest_integrity_reviews_contest
  ON public.contest_integrity_reviews (contest_id, created_at DESC);

ALTER TABLE public.contest_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contest_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contest_integrity_reviews ENABLE ROW LEVEL SECURITY;

-- Solo los admins leen; nadie escribe directamente (se escribe por RPC o con service role).
DROP POLICY IF EXISTS contest_activity_admin_read ON public.contest_activity;
CREATE POLICY contest_activity_admin_read ON public.contest_activity
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS contest_submissions_admin_read ON public.contest_submissions;
CREATE POLICY contest_submissions_admin_read ON public.contest_submissions
  FOR SELECT USING (public.is_admin());
DROP POLICY IF EXISTS contest_integrity_reviews_read ON public.contest_integrity_reviews;
CREATE POLICY contest_integrity_reviews_read ON public.contest_integrity_reviews
  FOR SELECT USING (public.is_admin() OR (user_id = auth.uid() AND action IN ('warned', 'strike', 'wiped')));

-- 5) RPC que usa el editor para registrar actividad (y el script al probar o enviar)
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
  IF p_event NOT IN ('open', 'paste', 'blur', 'focus', 'run', 'submit') THEN RETURN; END IF;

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
REVOKE ALL ON FUNCTION public.log_contest_activity(UUID, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_contest_activity(UUID, TEXT, TEXT, JSONB, TEXT) TO authenticated;

-- 6) Borrar la participación de un usuario en un concurso y dejar constancia.
--    La llama un admin desde la web o la Edge Function (service role) en modo 'auto'.
CREATE OR REPLACE FUNCTION public.contest_wipe_participant(
  p_contest_id UUID,
  p_user_id UUID,
  p_review_id BIGINT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  DELETE FROM public.contest_solves WHERE contest_id = p_contest_id AND user_id = p_user_id;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF p_review_id IS NOT NULL THEN
    UPDATE public.contest_integrity_reviews
       SET action = 'wiped', resolved_at = NOW(), resolved_by = auth.uid()
     WHERE id = p_review_id;
  END IF;
  RETURN v_deleted;
END;
$$;
REVOKE ALL ON FUNCTION public.contest_wipe_participant(UUID, UUID, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contest_wipe_participant(UUID, UUID, BIGINT) TO authenticated, service_role;

-- 7) Descartar una revisión (falso positivo)
CREATE OR REPLACE FUNCTION public.contest_dismiss_review(p_review_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  UPDATE public.contest_integrity_reviews
     SET action = 'dismissed', resolved_at = NOW(), resolved_by = auth.uid()
   WHERE id = p_review_id;
END;
$$;
REVOKE ALL ON FUNCTION public.contest_dismiss_review(BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contest_dismiss_review(BIGINT) TO authenticated;

-- 8) Descalificaciones: tres avisos en un mismo concurso
CREATE TABLE IF NOT EXISTS public.contest_disqualifications (
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT 'three_strikes',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (contest_id, user_id)
);
ALTER TABLE public.contest_disqualifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS contest_disqualifications_read ON public.contest_disqualifications;
CREATE POLICY contest_disqualifications_read ON public.contest_disqualifications
  FOR SELECT USING (public.is_admin() OR user_id = auth.uid());

-- Un descalificado no puede volver a puntuar en ese concurso.
CREATE OR REPLACE FUNCTION public.trg_contest_solves_block_disqualified()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.contest_disqualifications d
              WHERE d.contest_id = NEW.contest_id AND d.user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'CONTEST_DISQUALIFIED';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS contest_solves_block_disqualified ON public.contest_solves;
CREATE TRIGGER contest_solves_block_disqualified
  BEFORE INSERT ON public.contest_solves
  FOR EACH ROW EXECUTE FUNCTION public.trg_contest_solves_block_disqualified();

-- 9) Aplicar un aviso: borra lo escrito y lo puntuado en ese reto, cuenta los
--    avisos del concurso y descalifica al tercero. Solo la Edge Function.
CREATE OR REPLACE FUNCTION public.contest_apply_strike(
  p_contest_id UUID,
  p_user_id UUID,
  p_challenge_code TEXT,
  p_review_id BIGINT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_strikes INTEGER;
  v_disqualified BOOLEAN := FALSE;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

  UPDATE public.contest_integrity_reviews SET action = 'strike' WHERE id = p_review_id;

  DELETE FROM public.contest_submissions
   WHERE contest_id = p_contest_id AND user_id = p_user_id AND challenge_code = p_challenge_code;
  DELETE FROM public.contest_solves s
   USING public.contest_challenges c
   WHERE s.challenge_id = c.id AND c.contest_id = p_contest_id AND c.code = p_challenge_code
     AND s.contest_id = p_contest_id AND s.user_id = p_user_id;

  SELECT count(*) INTO v_strikes FROM public.contest_integrity_reviews
   WHERE contest_id = p_contest_id AND user_id = p_user_id AND action = 'strike';

  IF v_strikes >= 3 THEN
    INSERT INTO public.contest_disqualifications (contest_id, user_id)
    VALUES (p_contest_id, p_user_id) ON CONFLICT DO NOTHING;
    DELETE FROM public.contest_solves WHERE contest_id = p_contest_id AND user_id = p_user_id;
    v_disqualified := TRUE;
  END IF;

  RETURN jsonb_build_object('strikes', v_strikes, 'disqualified', v_disqualified);
END;
$$;
REVOKE ALL ON FUNCTION public.contest_apply_strike(UUID, UUID, TEXT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contest_apply_strike(UUID, UUID, TEXT, BIGINT) TO service_role;

-- 10) Un admin puede levantar un aviso (falso positivo) o una descalificación.
CREATE OR REPLACE FUNCTION public.contest_lift_disqualification(p_contest_id UUID, p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  DELETE FROM public.contest_disqualifications WHERE contest_id = p_contest_id AND user_id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION public.contest_lift_disqualification(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contest_lift_disqualification(UUID, UUID) TO authenticated;
