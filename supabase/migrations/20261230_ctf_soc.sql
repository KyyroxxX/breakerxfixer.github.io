-- Retos SOC / defensa (analisis de logs y red): fuerza bruta, escaneo de
-- puertos, exfiltracion por DNS, captura de red, correlacion SIEM, web shell,
-- IOCs y eventos de Windows. Se anaden a los que ya hay; no se borra nada.
-- De cada flag se guarda solo su hash SHA-256. Ejecutar una vez en el editor SQL.

INSERT INTO public.challenges (id, title, category, difficulty, points, season_id, description_en, description_es) VALUES
('S01', 'El que insistio demasiado', 'SOC', 'Easy', 50, 0, 'El que insistio demasiado', 'El que insistio demasiado'),
('S02', 'Llamando a todas las puertas', 'SOC', 'Medium', 100, 0, 'Llamando a todas las puertas', 'Llamando a todas las puertas'),
('S03', 'Datos que salen por el DNS', 'SOC', 'Hard', 200, 0, 'Datos que salen por el DNS', 'Datos que salen por el DNS'),
('S04', 'Contrasenas en claro', 'SOC', 'Medium', 100, 0, 'Contrasenas en claro', 'Contrasenas en claro'),
('S05', 'Unir los puntos', 'SOC', 'Hard', 200, 0, 'Unir los puntos', 'Unir los puntos'),
('S06', 'La puerta trasera', 'SOC', 'Medium', 100, 0, 'La puerta trasera', 'La puerta trasera'),
('S07', 'La lista negra', 'SOC', 'Easy', 50, 0, 'La lista negra', 'La lista negra'),
('S08', 'Eventos de Windows', 'SOC', 'Medium', 100, 0, 'Eventos de Windows', 'Eventos de Windows')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty,
  points = EXCLUDED.points, description_en = EXCLUDED.description_en, description_es = EXCLUDED.description_es;

INSERT INTO public.challenge_secrets (id, flag_hash) VALUES
('S01', 'a8e161961a142a1b5aac881d5d3f183297c3625346b305536b70dd2fa8f89d66'),
('S02', '6731c579a2b0b0d1d773d12360e9b317aaf50ccfd45ac44b7eb31eb0488c0998'),
('S03', 'd66d88e21126b9797b624ffcec23921c6327d5bc1e554e3a528f393b2bcb6fe6'),
('S04', '1849219ffcf5dd4fc9e7a6107a552f7653f351b31b769913500c9fb2b46594df'),
('S05', '19f49aa8a24794bff666f27b862ee13aba9e234bdba314bddad4b2cc247d2cd8'),
('S06', '007f0386960fbfb02b505cb196c70c4a0c64de4e5b2ed7eeeea2a56cc5bcc4e6'),
('S07', 'f3084063dcf17a216c6da42f06af22ec1c07322a339e36869cf663fa9ef836a3'),
('S08', 'd021c50ad27fc67d831c2af19ddb4e5d786b2d403f9eacf496a8e71feb2b7571')
ON CONFLICT (id) DO UPDATE SET flag_hash = EXCLUDED.flag_hash;

-- Comprobacion: 8 filas SOC, cada una con su flag.
SELECT c.id, c.category, c.difficulty, c.points, (s.flag_hash IS NOT NULL) AS con_flag
  FROM public.challenges c LEFT JOIN public.challenge_secrets s ON s.id = c.id
 WHERE c.id ~ '^S0[1-8]$' ORDER BY c.id;
