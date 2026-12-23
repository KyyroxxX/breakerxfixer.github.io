-- Un mismo pegado se revisa dos veces (al pegar y al enviar) y ponia dos avisos.
-- Ahora, si ya hay un aviso puesto en ese reto despues de empezar esta revision,
-- es la misma copia: se borra el trabajo igual, pero no suma otro aviso.
DROP FUNCTION IF EXISTS public.contest_apply_strike(UUID, UUID, TEXT, BIGINT);
CREATE OR REPLACE FUNCTION public.contest_apply_strike(p_contest_id UUID, p_user_id UUID, p_challenge_code TEXT, p_review_id BIGINT, p_started TIMESTAMPTZ DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_strikes INTEGER;
  v_disqualified BOOLEAN := FALSE;
  v_duplicate BOOLEAN;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('contest_strike:' || p_contest_id::text || p_user_id::text));

  SELECT EXISTS (SELECT 1 FROM public.contest_integrity_reviews
                  WHERE contest_id = p_contest_id AND user_id = p_user_id AND challenge_code = p_challenge_code
                    AND action = 'strike' AND id <> p_review_id AND created_at > p_started) INTO v_duplicate;
  UPDATE public.contest_integrity_reviews SET action = CASE WHEN v_duplicate THEN 'none' ELSE 'strike' END WHERE id = p_review_id;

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

  RETURN jsonb_build_object('strikes', v_strikes, 'disqualified', v_disqualified, 'duplicate', v_duplicate);
END $$;
REVOKE ALL ON FUNCTION public.contest_apply_strike(UUID, UUID, TEXT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contest_apply_strike(UUID, UUID, TEXT, BIGINT, TIMESTAMPTZ) TO service_role;
