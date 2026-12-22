-- Juez de concursos: cada envío lo evalúa la Edge Function `contest-judge`
-- (Claude ejecuta el script contra el enunciado) y aquí queda el veredicto.
-- Ejecutar una vez en el editor SQL de Supabase. Es idempotente.

CREATE TABLE IF NOT EXISTS public.contest_judgements (
  id BIGSERIAL PRIMARY KEY,
  contest_id UUID NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE,
  challenge_code TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  passed BOOLEAN NOT NULL,
  feedback TEXT NOT NULL DEFAULT '',
  tests JSONB NOT NULL DEFAULT '[]'::jsonb,
  script TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contest_judgements_lookup
  ON public.contest_judgements (contest_id, challenge_code, user_id, created_at DESC);

ALTER TABLE public.contest_judgements ENABLE ROW LEVEL SECURITY;

-- Cada participante ve sus veredictos; admins y el profesor del concurso, todos.
DROP POLICY IF EXISTS contest_judgements_read ON public.contest_judgements;
CREATE POLICY contest_judgements_read ON public.contest_judgements
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.contests c
                WHERE c.id = contest_judgements.contest_id AND c.created_by = auth.uid())
  );
-- Nadie escribe por la API: solo la Edge Function, con la clave de servicio.
