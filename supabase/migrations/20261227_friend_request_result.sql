-- Responder a una solicitud de amistad: decir la verdad sobre el resultado.
--
-- La función anterior devolvía «ok» aunque no hubiera ninguna solicitud con ese
-- identificador (cancelada, borrada o de otra persona), y la web daba la
-- amistad por aceptada sin que lo estuviera. Ahora responde NOT_FOUND.
--
-- Ejecutar una vez en el editor SQL.

CREATE OR REPLACE FUNCTION public.respond_friend_request(p_friendship_id BIGINT, p_action TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'UNAUTHORIZED');
  END IF;

  IF p_action = 'accept' THEN
    UPDATE public.friendships SET status = 'accepted'
     WHERE id = p_friendship_id AND addressee_id = auth.uid();
  ELSIF p_action = 'decline' THEN
    DELETE FROM public.friendships
     WHERE id = p_friendship_id AND (addressee_id = auth.uid() OR requester_id = auth.uid());
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_ACTION');
  END IF;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.respond_friend_request(BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(BIGINT, TEXT) TO authenticated;
