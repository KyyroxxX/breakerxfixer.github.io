-- Archiva los 44 retos antiguos (M01-M22 y S1M01-S1M22), que ya no estan en la
-- web, y recalcula los puntos del ranking solo con los retos que quedan.
--
-- - Antes de quitar nada, copia retos, hashes de flags, resoluciones y puntos
--   al esquema "archivo", que la API de la web no expone.
-- - Los concursos (contest_*), Learn y el resto de datos no se tocan.
-- - Va en una sola transaccion: si algo no cuadra, se para y no cambia nada.
-- - Se puede ejecutar mas de una vez: la copia del primer dia no se pisa.
-- - Para deshacerlo: 21-SOLO-PARA-DESHACER-el-20.sql

BEGIN;

CREATE SCHEMA IF NOT EXISTS archivo;
REVOKE ALL ON SCHEMA archivo FROM PUBLIC, anon, authenticated;

-- 1. Copias
CREATE TABLE IF NOT EXISTS archivo.challenges_2026 AS
  SELECT * FROM public.challenges WHERE id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';

CREATE TABLE IF NOT EXISTS archivo.challenge_secrets_2026 AS
  SELECT * FROM public.challenge_secrets WHERE id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';

CREATE TABLE IF NOT EXISTS archivo.solves_2026 AS
  SELECT * FROM public.solves WHERE challenge_id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';

CREATE TABLE IF NOT EXISTS archivo.puntos_2026 AS
  SELECT id AS user_id, username, points, now() AS copiado_en
    FROM public.profiles WHERE COALESCE(points, 0) <> 0;

-- 2. Comprobaciones: si falta algo en la copia, o alguna otra tabla depende de
--    estos retos, se cancela todo.
DO $$
DECLARE
  patron CONSTANT TEXT := '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';
  r RECORD;
  n BIGINT;
BEGIN
  SELECT count(*) INTO n FROM archivo.challenges_2026;
  IF n <> 44 THEN RAISE EXCEPTION 'Se esperaban 44 retos en la copia y hay %', n; END IF;

  SELECT count(*) INTO n FROM public.solves s
   WHERE s.challenge_id ~ patron
     AND NOT EXISTS (SELECT 1 FROM archivo.solves_2026 a
                      WHERE a.user_id = s.user_id AND a.challenge_id = s.challenge_id);
  IF n > 0 THEN RAISE EXCEPTION 'Hay % resoluciones que no estan en la copia', n; END IF;

  FOR r IN
    SELECT c.conrelid::regclass AS tabla, a.attname AS columna
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
     WHERE c.contype = 'f'
       AND c.confrelid = 'public.challenges'::regclass
       AND c.conrelid NOT IN ('public.solves'::regclass, 'public.challenge_secrets'::regclass)
  LOOP
    EXECUTE format('SELECT count(*) FROM %s WHERE %I::text ~ $1', r.tabla, r.columna) INTO n USING patron;
    IF n > 0 THEN
      RAISE EXCEPTION 'La tabla % tiene % filas que usan retos antiguos; no se ha cambiado nada', r.tabla, n;
    END IF;
  END LOOP;
END $$;

-- 3. Fuera de las tablas activas
DELETE FROM public.solves            WHERE challenge_id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';
DELETE FROM public.challenge_secrets WHERE id           ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';
DELETE FROM public.challenges        WHERE id           ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$';

-- 4. Puntos = suma de los retos actuales resueltos. Quien ya haya resuelto
--    alguno de los nuevos conserva esos puntos.
UPDATE public.profiles p
   SET points = t.total
  FROM (SELECT pr.id, COALESCE(sum(c.points), 0)::int AS total
          FROM public.profiles pr
          LEFT JOIN public.solves s     ON s.user_id = pr.id
          LEFT JOIN public.challenges c ON c.id = s.challenge_id
         GROUP BY pr.id) t
 WHERE t.id = p.id AND COALESCE(p.points, 0) <> t.total;

COMMIT;

-- Comprobacion: 86 | 0 | 0 | 44 | 13
SELECT (SELECT count(*) FROM public.challenges) AS retos_activos,
       (SELECT count(*) FROM public.challenges
         WHERE id ~ '^(M|S1M)(0[1-9]|1[0-9]|2[0-2])$') AS antiguos_activos,
       (SELECT count(*) FROM public.profiles p
         WHERE COALESCE(p.points, 0) <> (SELECT COALESCE(sum(c.points), 0)
                 FROM public.solves s JOIN public.challenges c ON c.id = s.challenge_id
                WHERE s.user_id = p.id)) AS perfiles_descuadrados,
       (SELECT count(*) FROM archivo.challenges_2026) AS retos_archivados,
       (SELECT count(*) FROM archivo.solves_2026)     AS resoluciones_archivadas;
