-- Las plantillas dejan de ser concursos del catalogo: son borradores sin fechas,
-- que solo aparecen al crear uno nuevo. La que ya se uso como concurso se copia
-- a un molde limpio y ella queda como un concurso normal, con sus resultados.
DO $$
DECLARE
  v_c public.contests%ROWTYPE;
  v_ch public.contest_challenges%ROWTYPE;
  v_new UUID;
  v_new_ch UUID;
BEGIN
  FOR v_c IN SELECT * FROM public.contests WHERE is_template AND status <> 'draft' LOOP
    IF NOT EXISTS (SELECT 1 FROM public.contest_solves WHERE contest_id = v_c.id) THEN
      UPDATE public.contests
         SET status = 'draft', starts_at = NULL, ends_at = NULL, title = left(COALESCE(template_label, title), 120)
       WHERE id = v_c.id;
      CONTINUE;
    END IF;
    v_new := gen_random_uuid();
    INSERT INTO public.contests
    SELECT * FROM jsonb_populate_record(NULL::public.contests,
      to_jsonb(v_c) || jsonb_build_object('id', v_new, 'slug', 'plantilla-' || substr(v_new::text, 1, 8),
        'title', left(COALESCE(v_c.template_label, v_c.title), 120), 'template_label', COALESCE(v_c.template_label, v_c.title),
        'status', 'draft', 'starts_at', NULL, 'ends_at', NULL, 'created_at', now(), 'updated_at', now()));
    FOR v_ch IN SELECT * FROM public.contest_challenges WHERE contest_id = v_c.id LOOP
      v_new_ch := gen_random_uuid();
      INSERT INTO public.contest_challenges
      SELECT * FROM jsonb_populate_record(NULL::public.contest_challenges,
        to_jsonb(v_ch) || jsonb_build_object('id', v_new_ch, 'contest_id', v_new, 'created_at', now()));
      INSERT INTO public.contest_challenge_secrets
      SELECT (jsonb_populate_record(NULL::public.contest_challenge_secrets,
                to_jsonb(s) || jsonb_build_object('challenge_id', v_new_ch))).*
        FROM public.contest_challenge_secrets s WHERE s.challenge_id = v_ch.id;
    END LOOP;
    UPDATE public.contests SET is_template = FALSE, template_label = NULL WHERE id = v_c.id;
  END LOOP;
END $$;
