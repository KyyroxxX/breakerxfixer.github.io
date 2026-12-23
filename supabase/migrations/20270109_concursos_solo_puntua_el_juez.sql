-- submit_contest_output daba los puntos de un reto de Bash con cualquier texto,
-- sin pasar por el juez. La web ya no la usa: solo queda para el servidor.
REVOKE ALL ON FUNCTION public.submit_contest_output(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_contest_output(UUID, TEXT, TEXT) TO service_role;
