-- Tercera tanda de retos CTF (24): cripto, forense, reversing, programacion,
-- OSINT, hardware y SOC. Se anaden a los que ya hay; no se borra nada.
-- De cada flag se guarda solo su hash SHA-256. Ejecutar una vez en el editor SQL.

INSERT INTO public.challenges (id, title, category, difficulty, points, season_id, description_en, description_es) VALUES
('C14', 'Del reves', 'Crypto', 'Easy', 50, 0, 'Del reves', 'Del reves'),
('C15', 'Multiplica y suma', 'Crypto', 'Medium', 100, 0, 'Multiplica y suma', 'Multiplica y suma'),
('C16', 'La clave de un solo uso, usada dos veces', 'Crypto', 'Hard', 200, 0, 'La clave de un solo uso, usada dos veces', 'La clave de un solo uso, usada dos veces'),
('C17', 'Tres no son suficientes', 'Crypto', 'Hard', 200, 0, 'Tres no son suficientes', 'Tres no son suficientes'),
('C18', 'Fila y columna', 'Crypto', 'Easy', 50, 0, 'Fila y columna', 'Fila y columna'),
('C19', 'Con una pizca de sal', 'Crypto', 'Medium', 100, 0, 'Con una pizca de sal', 'Con una pizca de sal'),
('F12', 'La cabecera rota', 'Forensics', 'Easy', 50, 0, 'La cabecera rota', 'La cabecera rota'),
('F13', 'Migas en el arbol', 'Forensics', 'Easy', 50, 0, 'Migas en el arbol', 'Migas en el arbol'),
('F14', 'Borrado no es destruido', 'Forensics', 'Hard', 200, 0, 'Borrado no es destruido', 'Borrado no es destruido'),
('F15', 'El historial que delata', 'Forensics', 'Medium', 100, 0, 'El historial que delata', 'El historial que delata'),
('F16', 'Cada segmento en su sitio', 'Forensics', 'Hard', 200, 0, 'Cada segmento en su sitio', 'Cada segmento en su sitio'),
('R05', 'Cuentas con la clave', 'Rev', 'Medium', 100, 0, 'Cuentas con la clave', 'Cuentas con la clave'),
('R06', 'Leer ensamblador', 'Rev', 'Hard', 200, 0, 'Leer ensamblador', 'Leer ensamblador'),
('P07', 'La palabra que mas suena', 'Programming', 'Easy', 50, 0, 'La palabra que mas suena', 'La palabra que mas suena'),
('P08', 'Separar los primos', 'Programming', 'Medium', 100, 0, 'Separar los primos', 'Separar los primos'),
('P09', 'Turnos que se pisan', 'Programming', 'Medium', 100, 0, 'Turnos que se pisan', 'Turnos que se pisan'),
('P10', 'El camino mas barato', 'Programming', 'Hard', 200, 0, 'El camino mas barato', 'El camino mas barato'),
('O02', 'El subdominio olvidado', 'OSINT', 'Medium', 100, 0, 'El subdominio olvidado', 'El subdominio olvidado'),
('H02', 'En el flanco de subida', 'Hardware', 'Medium', 100, 0, 'En el flanco de subida', 'En el flanco de subida'),
('H03', 'Siete segmentos', 'Hardware', 'Easy', 50, 0, 'Siete segmentos', 'Siete segmentos'),
('S09', 'Quien lo envio de verdad?', 'SOC', 'Medium', 100, 0, 'Quien lo envio de verdad?', 'Quien lo envio de verdad?'),
('S10', 'El latido', 'SOC', 'Hard', 200, 0, 'El latido', 'El latido'),
('S11', 'Quien leyo las contrasenas?', 'SOC', 'Easy', 50, 0, 'Quien leyo las contrasenas?', 'Quien leyo las contrasenas?'),
('S12', 'Todo acaba en .locked', 'SOC', 'Medium', 100, 0, 'Todo acaba en .locked', 'Todo acaba en .locked')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty,
  points = EXCLUDED.points, description_en = EXCLUDED.description_en, description_es = EXCLUDED.description_es;

INSERT INTO public.challenge_secrets (id, flag_hash) VALUES
('C14', 'caa31c8069a8295ae0d74c14631f0e25bc96b7d97c6ecf3748ed8466976c296e'),
('C15', '9bb29fdfc0ea43d50dd12dc949a803adcd1c97d0c29b23cb0bbf26c5a40d8e43'),
('C16', 'a7797423b76048914cddd602d622bb8c6194cad0a1b7da80572a6281b04977e7'),
('C17', '5d53581d28812ce378c04c29dadd1f10cd16a3b7c39983e9ba7ed9f9dd70077e'),
('C18', '2dd71e4d41297ca8b11dac253c10370fb1f6155bcefb3981e0a809a215ab6ac4'),
('C19', '0155f2a5c3eee612279892c63c592a04ff6d3275d0ac83310324b770fd93d990'),
('F12', 'bc66c3055ea00bdf60c695c3479d9e64672209f4bb621b6a3ec94aa4e3002313'),
('F13', '97f0d1c585aba9a4668fc430e29c927a41dc9e6c6c40b8aabf623e4bd5b35c5c'),
('F14', 'b7e09f99467d743c92672062752ac61800fdb14a3c28cba844e1eb7eade3ee08'),
('F15', 'd0e0d0d8dc901dd8ba274bf7f461375677c5372a34af491fff832c4b5b4c9a76'),
('F16', '95196d5eda172cd74ab12302edb372c0462ae6d53e9a79c050336eaaf5ec9ebc'),
('R05', '073072b9c886fa788a20ddd800d0186f3b605141d77a06c57643e2040ebdd126'),
('R06', '29c5b3bea50ac447cf842177e8f85d053735084332f18c77f1a70716e7685186'),
('P07', '7c1bbf0d8d8dc7bc88789a0ad3636b2723a639f04439581e522e4e5956c1f0f9'),
('P08', 'dc874cb78ccd5fd0d680e0b5f3e2695cbceefe7cc8b1fcf1cb951ce8a0c3a632'),
('P09', '7fb2de2f059ad7cf1f883e996af230d422dbbfc6614b78137fbd865d935f388b'),
('P10', '38a72013d833188a6c86a8e4b0bd5ae015b3ab6cc4b5b722fa76a647de30e720'),
('O02', '09e407e503579881712bce55b72f277f60aba3cceeb5283f41b1253b771f0a88'),
('H02', '19f50f9bde44e2925e4d6c558f6f6efa49cf21689472b81b83cd155b8efb6bd8'),
('H03', 'f95f3dfab7ac602e27b76ad7da438f4748b6fefada9d7a87a63a8ced32576016'),
('S09', '36a4d71e880bbe05d7da9e138a7898b733c0d6bd4094a4cfe829df7af3cc7306'),
('S10', 'e14de6bf4d1d1b58d1540d2531a5da2b2f30518c2b7b4fc7fed769a4beda97d1'),
('S11', 'e6326ee5b179a001be57cff3a5639b2b060dc0a7773c25490fc40d88af7dc0aa'),
('S12', '2faa255fe4020aa9bd787904c04e58e4e848fb4e0ad6963c1c89fe6c79210938')
ON CONFLICT (id) DO UPDATE SET flag_hash = EXCLUDED.flag_hash;

-- Comprobacion: debe salir 86 (62 de antes + 24 nuevos).
SELECT count(*) AS retos_con_flag
  FROM public.challenges c JOIN public.challenge_secrets s ON s.id = c.id;
