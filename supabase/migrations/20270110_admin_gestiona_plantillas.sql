-- Un administrador puede editar y borrar cualquier concurso, tambien las plantillas.
-- Un profesor sigue gestionando solo los suyos, y nunca una plantilla.
CREATE OR REPLACE FUNCTION public.teacher_update_contest(p_id uuid, p_title text, p_description text, p_starts_at timestamptz, p_ends_at timestamptz, p_status text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_teacher() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF p_ends_at <= p_starts_at THEN RAISE EXCEPTION 'INVALID_DATES'; END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('active', 'closed') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
  UPDATE public.contests
     SET title = left(trim(p_title), 120), description = p_description,
         starts_at = p_starts_at, ends_at = p_ends_at,
         status = COALESCE(p_status, status), updated_at = NOW()
   WHERE id = p_id AND (public.is_admin() OR (NOT is_template AND created_by = auth.uid()));
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTEST_NOT_FOUND'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.teacher_delete_contest(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_teacher() THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  DELETE FROM public.contests
   WHERE id = p_id AND (public.is_admin() OR (NOT is_template AND created_by = auth.uid()));
  IF NOT FOUND THEN RAISE EXCEPTION 'CONTEST_NOT_FOUND'; END IF;
END $$;
