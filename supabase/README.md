# Integridad de concursos (revisión con Claude)

Esta carpeta no se publica en la web. Contiene lo que hay que desplegar en
Supabase.

## Qué hace

1. La sala del reto (`js/contest-room.js`) graba la sesión del editor: cada
   cambio con su hora, pegados, salidas de ventana, ancho de la ventana, copia
   del enunciado, pruebas y envíos. Va a `contest_replays` con la RPC
   `log_contest_replay`. Fuera de la página no graba nada, salvo en los concursos con
   `screen_required` (ver «Pantalla grabada»); el
   participante lo ve anunciado en la sala y en las normas. Se borra a los 60 días.
2. La función `contest-integrity` se ejecuta al pegar un bloque grande y, desde
   el servidor, con cada envío (la llama `contest-judge`, así que no se puede
   evitar bloqueando la petición en el navegador). Mide indicios, compara con los
   demás y sabe quién tuvo antes una versión parecida, y le pide a Claude un
   veredicto: `clean`, `suspicious` o `violation`.
3. Qué pasa según el veredicto y `contests.integrity_mode`:
   - `auto`: una copia clara (pegado grande, o coincidencia con alguien que lo
     tuvo antes) con confianza ≥ 0,9 borra el trabajo del reto y pone un aviso;
     al tercero, descalifica.
   - Sospecha, o `flag`: no se sanciona. Lo decide una persona.
   - `off`: ni se graba ni se revisa.
4. Con sospecha, copia, o tres indicios o más, avisa a los administradores por la
   web y por correo: alias, motivos, indicios, preguntas para hacerle y enlace a
   `/repeticion.html?r=ID`. Como mucho uno cada 15 minutos por persona y reto.
   Al participante no se le dice que hay una sospecha.

## Secretos (Supabase → Edge Functions → Secrets)

| Nombre | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` | Claude (juez y revisión) |
| `ALERT_EMAIL` | a quién se avisa; varios, separados por comas |
| `RESEND_API_KEY` | enviar el correo con resend.com |
| `ALERT_FROM` | opcional: remitente, si se verifica un dominio en Resend |

Sin dominio verificado, Resend solo entrega al correo con el que se creó la
cuenta. Sin estos secretos no hay correo, pero el aviso llega igual a la web.

## Orden de despliegue

1. `migrations/20270107_concursos_repeticion.sql` en el editor SQL.
2. Función `contest-integrity`, y después `contest-judge`.
3. Los secretos.

## Corregir un falso positivo

```sql
SELECT contest_dismiss_review(<review id>);
SELECT contest_lift_disqualification('<contest uuid>', '<user uuid>');
UPDATE contests SET integrity_mode = 'flag' WHERE id = '<uuid>';   -- solo marcar
```

## Límites que conviene conocer

- Los indicios se miden en el navegador del participante: alguien con
  conocimientos puede falsear su grabación. Lo que no puede evitar es que se
  revise su script ni que se compare con el de los demás.
- Salir de la ventana o escribir de corrido no demuestra nada: hay quien trae el
  ejercicio pensado. Por eso solo avisan, y la decisión es de una persona.
- Un aviso automático borra trabajo de verdad. Queda guardado con su evidencia.
- Cada envío cuesta dos llamadas a Claude: juez y revisión.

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

## Pantalla grabada (`contests.screen_required`)

`migrations/20270108_concursos_pantalla.sql` añade la marca, el almacén privado
`contest-screens` y una copia «· con pantalla grabada» de cada plantilla. En esos
concursos:

- `js/contest-screen.js` pide compartir la pantalla entera y sube una imagen cada
  5 s fuera de la ventana y cada 15 s dentro si ha cambiado algo (al menos una por
  minuto). Sin permiso no se ve el reto; si se deja de compartir, la sala se tapa.
- `contest-judge` responde `SCREEN_REQUIRED` si no ha llegado ninguna captura en
  los dos últimos minutos.
- `contest-integrity` marca lo escrito sin captura cercana y le enseña a Claude
  hasta 8 imágenes. Lo que se ve en ellas solo avisa: nunca sanciona.
- Las ven administradores y el profesor en `repeticion.html`. Se borran a los 14
  días con una tarea diaria de `pg_cron` que llama a `contest-integrity?purge=1`.

Orden: primero la migración y después las dos funciones.

## Cuándo se avisa y cuándo se sanciona

- Aviso al alumno (1 de 3): solo un pegado grande de fuera o un script igual al de
  otro que lo tuvo antes, con confianza de 0.9 o más. Una misma copia cuenta una
  vez, y después de un aviso solo se juzga lo que se hace a partir de ahí.
- Correo al profesor: infracción, sospecha de 0.6 o más, un indicio fuerte (pegado
  a trozos, texto que la grabación no explica, escribir sin capturas) o tres
  indicios independientes. Media pantalla, otro monitor y copiar el enunciado no suman.
- No cuenta como copia pegar el enunciado, código que ya estaba en su editor o una
  solución propia aprobada en otro reto del mismo concurso.
