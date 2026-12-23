-- Concursos: repeticion de la sesion, avisos a administradores y enunciados
-- ocultos hasta que empieza el concurso. Se puede ejecutar mas de una vez.

BEGIN;

-- 1. Los retos de un concurso no se pueden leer antes de su hora de inicio.
--    Hasta ahora la cuenta atras solo los tapaba en pantalla.
DROP POLICY IF EXISTS "contest_challenges_public_read" ON public.contest_challenges;
CREATE POLICY "contest_challenges_public_read" ON public.contest_challenges
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.contests c
     WHERE c.id = contest_id
       AND (
         public.is_admin(auth.uid())
         OR c.created_by = auth.uid()
         OR public.is_beta_tester(auth.uid())
         OR (
           c.access_scope = 'public'
           AND c.status IN ('scheduled', 'active', 'closed', 'archived')
           AND CASE WHEN c.starts_at IS NULL THEN c.status <> 'scheduled' ELSE c.starts_at <= now() END
         )
       )
  )
);

-- 2. Repeticion: cambios del editor con su hora, por trozos de unos segundos.
CREATE TABLE IF NOT EXISTS public.contest_replays (
  id BIGSERIAL PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  challenge_code TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session UUID NOT NULL,
  seq INTEGER NOT NULL,
  events JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, session, seq)
);
CREATE INDEX IF NOT EXISTS idx_contest_replays_lookup ON public.contest_replays (contest_id, user_id, challenge_code, id);
CREATE INDEX IF NOT EXISTS idx_contest_replays_created ON public.contest_replays (created_at);

ALTER TABLE public.contest_replays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contest_replays FROM anon, authenticated;
GRANT SELECT ON public.contest_replays TO authenticated;
DROP POLICY IF EXISTS contest_replays_staff_read ON public.contest_replays;
CREATE POLICY contest_replays_staff_read ON public.contest_replays
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.contests c WHERE c.id = contest_replays.contest_id AND c.created_by = auth.uid())
  );

-- La llama la sala del reto. Devuelve false si no hay que grabar.
CREATE OR REPLACE FUNCTION public.log_contest_replay(
  p_contest_id UUID, p_challenge_code TEXT, p_session UUID, p_seq INTEGER, p_events JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR p_session IS NULL OR p_seq IS NULL OR p_seq < 0 THEN RETURN FALSE; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.contests WHERE id = p_contest_id AND integrity_mode <> 'off') THEN RETURN FALSE; END IF;
  IF jsonb_typeof(p_events) <> 'array' OR octet_length(p_events::text) > 200000 THEN RETURN TRUE; END IF;
  IF (SELECT count(*) FROM public.contest_replays
       WHERE contest_id = p_contest_id AND user_id = v_uid AND challenge_code = left(p_challenge_code, 32)) >= 3000 THEN
    RETURN TRUE;
  END IF;
  INSERT INTO public.contest_replays (contest_id, challenge_code, user_id, session, seq, events)
  VALUES (p_contest_id, left(p_challenge_code, 32), v_uid, p_session, p_seq, p_events)
  ON CONFLICT (user_id, session, seq) DO NOTHING;
  -- Las grabaciones se borran solas a los 60 dias.
  DELETE FROM public.contest_replays WHERE created_at < now() - INTERVAL '60 days';
  RETURN TRUE;
END $$;
REVOKE ALL ON FUNCTION public.log_contest_replay(UUID, TEXT, UUID, INTEGER, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_contest_replay(UUID, TEXT, UUID, INTEGER, JSONB) TO authenticated;

-- 3. Revisiones: indicios medidos, preguntas para el participante y si se ha avisado.
ALTER TABLE public.contest_integrity_reviews
  ADD COLUMN IF NOT EXISTS signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS alerted_at TIMESTAMPTZ;

--    El participante solo ve los avisos que se le han aplicado. Hasta ahora podia
--    leer tambien las sospechas, con sus motivos.
DROP POLICY IF EXISTS contest_integrity_reviews_read ON public.contest_integrity_reviews;
CREATE POLICY contest_integrity_reviews_read ON public.contest_integrity_reviews
  FOR SELECT USING (public.is_admin() OR (user_id = auth.uid() AND action IN ('strike', 'wiped')));
REVOKE INSERT, UPDATE, DELETE ON public.contest_integrity_reviews, public.contest_activity,
  public.contest_submissions, public.contest_judgements, public.contest_disqualifications FROM anon, authenticated;

COMMIT;

-- Comprobacion: 1 | 3 | 1
SELECT (SELECT count(*) FROM pg_proc WHERE proname = 'log_contest_replay') AS funcion_de_grabacion,
       (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public'
         AND table_name = 'contest_integrity_reviews' AND column_name IN ('signals', 'questions', 'alerted_at')) AS columnas_nuevas,
       (SELECT count(*) FROM pg_policies WHERE tablename = 'contest_challenges' AND policyname = 'contest_challenges_public_read'
         AND qual ILIKE '%starts_at%') AS enunciados_protegidos;
