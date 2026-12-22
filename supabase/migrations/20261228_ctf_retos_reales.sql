-- Retos CTF nuevos: 16 retos con sus archivos (cripto, forense, reversing y
-- programación). Se añaden a los que ya hay; no se borra ni se cambia nada, así
-- que nadie pierde puntos ni retos resueltos.
--
-- De cada flag se guarda solo su hash SHA-256, igual que con los retos
-- anteriores. Ejecutar una vez en el editor SQL.

INSERT INTO public.challenges (id, title, category, difficulty, points, season_id, description_en, description_es) VALUES
('C01', 'Capas de cebolla', 'Crypto', 'Easy', 50, 0, 'Capas de cebolla', 'Capas de cebolla'),
('C02', 'El turno de noche', 'Crypto', 'Easy', 50, 0, 'El turno de noche', 'El turno de noche'),
('C03', 'Un solo byte', 'Crypto', 'Medium', 100, 0, 'Un solo byte', 'Un solo byte'),
('C04', 'La palabra clave', 'Crypto', 'Medium', 100, 0, 'La palabra clave', 'La palabra clave'),
('C05', 'Primos pequeños', 'Crypto', 'Hard', 200, 0, 'Primos pequeños', 'Primos pequeños'),
('C06', 'La contraseña del operador', 'Crypto', 'Medium', 100, 0, 'La contraseña del operador', 'La contraseña del operador'),
('F01', 'Algo legible en el ruido', 'Forensics', 'Easy', 50, 0, 'Algo legible en el ruido', 'Algo legible en el ruido'),
('F02', 'Del volcado al archivo', 'Forensics', 'Easy', 50, 0, 'Del volcado al archivo', 'Del volcado al archivo'),
('F03', 'Muñecas rusas', 'Forensics', 'Medium', 100, 0, 'Muñecas rusas', 'Muñecas rusas'),
('F04', 'Lo que cuentan los registros', 'Forensics', 'Medium', 100, 0, 'Lo que cuentan los registros', 'Lo que cuentan los registros'),
('F05', 'Git no olvida', 'Forensics', 'Medium', 100, 0, 'Git no olvida', 'Git no olvida'),
('R01', 'El verificador', 'Rev', 'Easy', 50, 0, 'El verificador', 'El verificador'),
('R02', 'Leer al revés', 'Rev', 'Medium', 100, 0, 'Leer al revés', 'Leer al revés'),
('R03', 'Máquina de juguete', 'Rev', 'Hard', 200, 0, 'Máquina de juguete', 'Máquina de juguete'),
('P01', 'Sumar con reglas', 'Programming', 'Easy', 50, 0, 'Sumar con reglas', 'Sumar con reglas'),
('P02', 'Cada línea, un formato', 'Programming', 'Medium', 100, 0, 'Cada línea, un formato', 'Cada línea, un formato')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty,
  points = EXCLUDED.points, description_en = EXCLUDED.description_en, description_es = EXCLUDED.description_es;

INSERT INTO public.challenge_secrets (id, flag_hash) VALUES
('C01', '4e76c245278a1a9ad9558e6d5657f6942a10ec0e09ad7249aebb51eb8ecd1abf'),
('C02', 'b273afa3b04ef289802cc13e27b00b7fe07d38642b99376f2572c62bf9634161'),
('C03', '2b125c92ef9cd0bc754b73ab0f05934cd89ba1f6348a36e551e769582b4def5a'),
('C04', '365410399c3005c427f3e0911d0866a8494e077bff42faf05acc5cef8dc57977'),
('C05', 'ce8732cdf44d276db7626b7b1fe266356725cafaa0b7cf1d38e74fb385393181'),
('C06', '80baa1dc40be9d2a91d981aba52abeb4b4b46b2b339c5698115b915c27c9b7e7'),
('F01', '32cfd8bf9730b18f343e15217ac20f947c876ee0e444d954c45db35954407667'),
('F02', '53b0ecc8c4e0e14790b19d6e52713df09738789f72a4504544a5b09dce62be69'),
('F03', '6c76935435946a26fc94f932310156266d9c86b6756a90f52f34bc422ce7b9ee'),
('F04', '1f0fbf927b6333715d9326598281ceb8924ffd607973676bc05c6054f180254d'),
('F05', 'bf695b71f787f26bfad96ae4558011bfaa7f4f73181a9b467fed62fddeb6e24b'),
('R01', '258733f9da18b8fd5663e89d53023262156d1425cca0f7c532c51ef7a5d9a8ba'),
('R02', '6b81721c8808848bc39a9d2f48496b1e0e12bed28ee1f016db77145775319328'),
('R03', 'cd0c7cdb6fc9a4cebb738d736b60a1030c694fd2ab4d68d9670bedd6496209b7'),
('P01', '87796575e7b38d3eec3cb57c4860efdb9d35c39bf17e9f8c77aa6d1b081577e8'),
('P02', '6fe224f91fa2afbae672bc22e92fb14246edd6fe5bd9f33423088389255f414a')
ON CONFLICT (id) DO UPDATE SET flag_hash = EXCLUDED.flag_hash;

-- Comprobación: deben salir 16 filas, cada una con su hash.
SELECT c.id, c.title, c.category, c.difficulty, c.points, (s.flag_hash IS NOT NULL) AS con_flag
  FROM public.challenges c LEFT JOIN public.challenge_secrets s ON s.id = c.id
 WHERE c.id ~ '^[CFRP][0-9]{2}$' ORDER BY c.id;
