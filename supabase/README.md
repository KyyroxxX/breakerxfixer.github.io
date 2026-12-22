# Integridad de concursos (revisión con Claude)

Esta carpeta no se publica en la web. Contiene lo que hay que desplegar en
Supabase para que los concursos registren la actividad de cada participante y
Claude revise los envíos en busca de copias.

**Estado: código escrito y revisado, pero sin desplegar ni probar contra el
proyecto real.** Pruébalo primero en un concurso de prueba.

## Qué hace

1. La sala del reto (`js/contest-room.js`) registra eventos con la RPC
   `log_contest_activity`: abrir el reto, pegar texto (solo el tamaño, no el
   contenido), cambiar de pestaña, probar y enviar. Cada 30 segundos con actividad
   manda también un resumen del ritmo de escritura (caracteres tecleados,
   borrados y saltos del cursor; nunca el texto). Al probar y al enviar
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

# Rol de profesor

`migrations/20261222_teacher_role.sql` añade un rol que puede crear y gestionar
sus propios concursos desde `/profesor.html`, sin ser administrador.
**Sin desplegar ni probar contra el proyecto real.**

1. Pega la migración en el editor SQL de Supabase y ejecútala. Marca como
   plantilla el concurso «Concurso Bash Scripting» más reciente.
2. El profesor se registra en la web como cualquier usuario (alias y contraseña
   que elija él).
3. Dale el rol por su alias:

```sql
SELECT public.grant_teacher('pgaleote', 'Pedro Galeote');
```

Añadir más plantillas: `UPDATE contests SET is_template = TRUE, template_label = 'Nombre' WHERE id = '<uuid>';`

Crear un concurso clona la plantilla con sus retos y sus validadores. Comprueba
el primer concurso clonado con una cuenta de prueba antes de usarlo en clase:
la terminal decide qué validador local aplicar mirando el título y los códigos
de reto (Q01, Q02…), así que conviene mantener «Bash Scripting» en el título.

# Juez de concursos (Claude evalúa cada envío)

`migrations/20261225_contest_judge.sql` y `functions/contest-judge/`.
**Escrito, sin desplegar ni probar contra el proyecto real.**

Cada vez que un participante pulsa «Enviar» en `/reto.html`, la función
`contest-judge` le pasa a Claude el enunciado y el script. Claude lo ejecuta de
verdad en su entorno de ejecución de código, con casos de prueba que deduce del
enunciado, y entrega un veredicto. Si aprueba, la función apunta los puntos en
`contest_solves`; el veredicto y el script quedan en `contest_judgements`.

Despliegue: pega la migración en el editor SQL y crea la función
`contest-judge` (Edge Functions → Deploy a new function → Via Editor) con el
contenido de `functions/contest-judge/index.ts`. Usa el mismo secreto
`ANTHROPIC_API_KEY` que `contest-integrity`.

A tener en cuenta:
- **Hasta que esté desplegada, nadie puede enviar soluciones**: la sala nueva ya
  no usa el validador antiguo.
- Cada envío consume tu clave de la API y tarda en torno a un minuto. Hay un
  límite de un envío cada 20 segundos por participante y reto.
- El criterio sale del enunciado: cuanto más preciso sea (entradas, formato de
  salida, casos límite), más justo es el veredicto.

## Ritmo de escritura

`migrations/20261226_typing_rhythm.sql` añade el evento `typing`. La revisión
lo usa como contexto en los dos sentidos: escribir con correcciones, saltos y
pruebas intercaladas juega a favor del participante (por ejemplo, ante un
pegado de su propio código), y teclear un script largo de un tirón sin borrar
ni probar es un indicio de transcripción.

El ritmo por sí solo **nunca pone un aviso**: la función solo sanciona cuando
Claude basa la infracción en un pegado grande o en una coincidencia con otro
participante (`STRIKE_BASES`). Un caso apoyado solo en el ritmo queda guardado
como revisión para que lo mire un administrador.

## Gestión desde la página de Concursos

`js/contest-manage.js` añade a `contests.html`, solo para profesores y
administradores, «+ Nuevo» en el catálogo y «Editar» / «Borrar» en el concurso
abierto. Usa las mismas funciones que el panel del profesor
(`teacher_create_contest`, `teacher_update_contest`, `teacher_delete_contest`):
un profesor gestiona los concursos que ha creado y un administrador, todos.
Las plantillas no se pueden editar ni borrar.
