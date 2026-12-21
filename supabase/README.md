# Integridad de concursos (revisión con Claude)

Esta carpeta no se publica en la web. Contiene lo que hay que desplegar en
Supabase para que los concursos registren la actividad de cada participante y
Claude revise los envíos en busca de copias.

**Estado: código escrito y revisado, pero sin desplegar ni probar contra el
proyecto real.** Pruébalo primero en un concurso de prueba.

## Qué hace

1. El editor del concurso (`js/contest-ide.js`) registra eventos con la RPC
   `log_contest_activity`: abrir el reto, pegar texto (solo el tamaño, no el
   contenido), cambiar de pestaña, probar y enviar. Al probar y al enviar
   guarda además una copia del script.
2. Cuando el participante pega un bloque grande (150 caracteres o más) o envía
   una solución, el editor llama a la función `contest-integrity` con su propia
   sesión. La función reúne su script, su actividad y los scripts de los demás
   en ese reto, y le pide a Claude un veredicto: `clean`, `suspicious` o
   `violation`.
3. Según `contests.integrity_mode`:
   - `auto` (por defecto): si el veredicto es `violation` con confianza ≥ 0,9,
     se borra lo escrito y lo puntuado en ese reto, el participante recibe un
     aviso y el editor se vacía. Al tercer aviso en el mismo concurso queda
     descalificado: se anulan todos sus envíos y ya no puede puntuar.
   - `flag`: Claude solo deja la revisión guardada; sanciona un admin.
   - `off`: no registra ni revisa.

## Despliegue

```bash
# 1. Tablas y funciones: pega supabase/migrations/20261221_contest_integrity.sql
#    en el editor SQL de Supabase y ejecútalo.

# 2. Clave de la API de Claude, solo como secreto de la función (nunca en la web)
supabase secrets set ANTHROPIC_API_KEY=...          # tu clave

# 3. Función
supabase functions deploy contest-integrity
```

## Uso

No hay que lanzar nada a mano: el editor llama a la función.

Revisar lo ocurrido y corregir falsos positivos (SQL, o desde un admin con sesión):

```sql
SELECT * FROM contest_integrity_reviews WHERE contest_id = '<uuid>' ORDER BY created_at DESC;
SELECT * FROM contest_disqualifications WHERE contest_id = '<uuid>';
SELECT contest_dismiss_review(<review id>);                        -- quitar un aviso
SELECT contest_lift_disqualification('<contest uuid>', '<user uuid>');
UPDATE contests SET integrity_mode = 'flag' WHERE id = '<uuid>';   -- solo marcar
```

## Límites que conviene conocer

- La validación de los retos sigue ocurriendo en el navegador, así que un
  participante con conocimientos puede saltársela. Esta revisión detecta copias
  entre participantes; no convierte el concurso en un examen vigilado.
- La revisión la dispara el navegador del participante, así que alguien que
  bloquee esa petición no será revisado en directo. Sus pegados y envíos quedan
  registrados igualmente si la RPC llega.
- Un falso positivo borra trabajo de verdad. Las revisiones quedan guardadas
  con su evidencia para que un admin pueda levantarlas.
- Cada revisión envía los scripts de ese reto a la API de Claude y tiene coste;
  hay un límite de una revisión cada 20 segundos por participante y reto.
