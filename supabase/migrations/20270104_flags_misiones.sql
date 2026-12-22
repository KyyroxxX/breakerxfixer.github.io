-- Flags nuevas para las 11 misiones originales: las anteriores estaban a la vista
-- en un repositorio publico. Las resoluciones y los puntos no se tocan.
-- Las otras 33 misiones antiguas no estan en la web y sus flags tambien eran
-- publicas: se anulan para que nadie sume puntos enviandolas a mano.
-- Ejecutar una vez en el editor SQL.

BEGIN;
UPDATE public.challenge_secrets SET flag_hash = repeat('0', 64)
 WHERE id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';

UPDATE public.challenge_secrets s SET flag_hash = v.h
  FROM (VALUES
    ('M01', '6886508485cf0d70aa0b91f80dbc8451976bbbcd6f1a905218d2e5b8c352441b'),
    ('M02', '02064476ab13d12644ac58a3671c32ac62cff7060c6a27d97c874866b6d46cb8'),
    ('M03', '1ea5068da31929cd7f8320570bd275be21b1f9e546e7b114806ff989cfdbd06e'),
    ('M05', '1cc9627e074db7e8f1532f2a6f4da9b4b701f5a3ba42a3a16e4f3c5f02780227'),
    ('M06', '0a7539a24b69a75199eabf8c2212f383cb1617c9c8c4b6b1340e8fedea668703'),
    ('M07', '80c313ff598a8951b010a2ec59223d7365306df731d9d2359ead35f12e687e6b'),
    ('M08', 'c0ebafd33d568b06147aaa4143fcd56fd33bf6350a6764750150a15cbc0cf68d'),
    ('M09', '48bab7aabb87d8faab9d0bff6e532fb16c5efd23e4d3b4bee7b9c588082a9b3e'),
    ('M10', 'f0c065f902c0c4d6aba6c1572ae8cc081e67046ee2e4ad590182e8c70d56f876'),
    ('M11', 'd68bb9a181a7173877aa3172496f6b5779cb421338ba14f7b983085ead953337'),
    ('M14', 'e0b526cf53c499e580df6f4b9b507af6dd447c0db19d2874784fdca56348539c')
  ) AS v(id, h)
 WHERE s.id = v.id;
COMMIT;

-- Comprobacion: 11 | 33
SELECT count(*) FILTER (WHERE flag_hash <> repeat('0', 64)) AS misiones_con_flag_nueva,
       count(*) FILTER (WHERE flag_hash =  repeat('0', 64)) AS antiguas_anuladas
  FROM public.challenge_secrets
 WHERE id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';
