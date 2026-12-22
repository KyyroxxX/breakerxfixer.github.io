# Breaker x Fixer

Laboratorio técnico de seguridad ofensiva y defensiva: CTF, aprendizaje guiado, terminal en el navegador y progreso medible en rankings.

**Breaker x Fixer** es la plataforma web de [Kyrox](https://breakerxfixer.online/aboutus.html) para quienes quieren practicar de verdad: resolver retos, automatizar en Bash, usar una terminal integrada sin instalar herramientas locales y ver cómo suben puntos y rango. No es solo un catálogo de enlaces: une **track Breaker** (ofensivo), **track Fixer** (defensivo), writeups, concursos y clasificación en un mismo flujo, con interfaz oscura tipo “OS de laboratorio” y soporte bilingüe (ES / EN).

**Sitio en producción:** [**https://breakerxfixer.online/**](https://breakerxfixer.online/)

---

## La idea en una frase

Llevar el pulso de tu práctica en seguridad en un solo sitio: **romper** retos CTF, **arreglar** y endurecer con Learn, **validar** en la terminal BXF y **medir** el progreso en el leaderboard—sin saltar entre notas, VMs sueltas y hojas de cálculo de puntos.

---

## Para quién es

- **Quien entrena CTF:** grid unificado, temporadas, flags `bxf{...}`, concursos con envío desde la terminal.
- **Quien quiere base sólida en Linux y Bash:** rutas Learn con lecciones, objetivos claros y comprobación automática sobre un Linux real.
- **Quien documenta y comparte:** writeups técnicos (a menudo desbloqueados tras completar el solve en la plataforma).
- **Quien compite o enseña en clase:** rankings globales, separación Red/Blue, eventos tipo repaso y paneles de concurso.
- **Quien cuida la privacidad:** cuentas seudónimas, sin PII obligatorio; política explícita en [Privacidad](https://breakerxfixer.online/privacy.html).

---

## Qué hace la plataforma (en lenguaje humano)

### Inicio — [Portada](https://breakerxfixer.online/)

Dos tracks visibles de un vistazo: **Breaker** (CTF, terminal) y **Fixer** (Learn, leaderboard). HUD con rango, puntos y acceso a cuenta. Cambio de idioma desde la barra superior.

### CTF — Track Breaker

Tablero de misiones con búsqueda y filtros por categoría y dificultad. Retos conectados a APIs/objetivos reales del lab. Flags validadas contra el backend; puntos y progreso sincronizados con tu perfil.

### Learn OS — Track Fixer

Catálogo de lecciones **Linux** y **Bash** por niveles. Cada módulo abre un entorno integrado: instrucciones, terminal embebida y editor de scripts. Al enviar, la máquina ejecuta tu solución y aplica el mismo validador que en la terminal completa.

### BXF Terminal

Un Linux real dentro del navegador (emulador v86 + BusyBox + Bash 5.2): arranca en unos segundos, no necesita servidor y todo lo que escribes se ejecuta de verdad. Es la misma máquina que usan las lecciones de Learn (con comprobación automática del objetivo y de lo que el ejercicio exige usar) y la sala de retos de los concursos (donde un juez con Claude valida cada envío).

### Leaderboard

Clasificación global y por temporadas, vistas Red Team / Blue Team / amigos, podio y tabla con búsqueda. Progreso Learn y solves CTF reflejados en puntos y tiers de rango.

### Writeups

Archivo de walkthroughs y notas de máquinas. Búsqueda por nombre, tags y dificultad; contenido bilingüe donde aplica.

### Concursos

Eventos con retos Q01–Q05 (incl. sesiones de **repaso**), envío de scripts, validación local estricta en cliente y confirmación en servidor (Supabase). Leaderboard dedicado por concurso.

### Cuenta y comunidad

Registro/login (Supabase Auth), avatar, amigos, chat ligero, tutoriales guiados por página y panel de cuenta. Todo enlazado al mismo progreso en el grid.

---

## Por qué Breaker x Fixer y no “otro sitio CTF”

- **Un solo viaje:** de “abro un reto” a “pruebo en terminal”, “valido flag” y “subo en ranking” sin cambiar de herramienta.
- **Breaker y Fixer juntos, pero ordenados:** ofensivo y defensivo comparten plataforma, no se mezclan en una lista caótica.
- **Terminal de verdad (en el navegador):** no es un PDF de ejercicios; es un VFS, scripts y validadores que responden a lo que escribes.
- **Progreso con sentido:** writeups, Learn y CTF alimentan el mismo perfil; el leaderboard no es decorativo.
- **Experiencia cuidada:** diseño responsive, tokens visuales BXF, tutoriales contextuales y textos ES/EN en la navegación.

---

## Cómo probarlo

### En la web

Entra en [breakerxfixer.online](https://breakerxfixer.online/), crea una cuenta con un alias (no hace falta email) y abre CTF, Learn o la terminal desde el menú.

### En local

No hace falta Node ni Python. En Windows:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\serve.ps1
```

y abre `http://localhost:8090`. El servidor reenvía `/__supabase/` al proyecto de Supabase, porque este solo admite peticiones desde el dominio real; `main.js` usa esa pasarela únicamente en `localhost`. Las páginas de `_writeups/` las genera Jekyll en GitHub Pages y no se ven renderizadas en local.

---

## Estructura

| Ruta | Contenido |
|------|-----------|
| `*.html` | Una página por sección: portada, CTF, Learn, writeups, concursos, ranking, terminal, privacidad, administración |
| `_partials/` | `<head>` común, cabecera y pie. Se copian en cada página con `perl scripts/sync-partials.pl` |
| `css/tokens.css`, `base.css`, `shell.css`, `widgets.css` | Sistema de diseño: variables, piezas reutilizables, cabecera/pie/diálogos y widgets flotantes |
| `css/pages/` | Una hoja por página |
| `main.js` | Idioma, sesión, panel de cuenta, ranking y perfiles |
| `js/` | CTF, concursos, writeups de la comunidad, administración, terminal animada de la portada y editor del modo concurso |
| `terminal.html`, `assets/v86/` | La terminal: un Linux real en el navegador con el emulador v86 (`js/terminal-vm.js`) |
| `js/learn-linux.js`, `js/learn-bash.js` | Las misiones de Learn: 40 de Linux (se resuelven en la terminal) y 45 de Bash (se escribe un script y se prueba con varios casos). Textos, pistas y comprobaciones |
| `learn-terminal.html`, `js/learn-terminal.js`, `js/learn-lessons.js` | La terminal de cada misión y el motor que la comprueba |
| `assets/v86/learn-seed.sh` | El escenario sobre el que preguntan las misiones |
| `reto.html`, `js/contest-room.js` | Sala de un reto de concurso: editor, Linux real para probar y envío al juez |
| `assets/v86/profile.sh` | Perfil de la shell: órdenes que la imagen mínima no trae (`file`, `tar -z`, `ss`, `timeout`…) |
| `_writeups/`, `_layouts/` | Writeups en Markdown y su plantilla (Jekyll) |
| `supabase/` | Migración y Edge Function de la revisión de integridad de concursos. No se publica |

Para cambiar la cabecera o el pie, edita `_partials/` y ejecuta el script de sincronización: nunca se editan a mano dentro de cada página.

## Tecnología

HTML, CSS y JavaScript sin framework ni paso de compilación; xterm.js para la terminal; [Supabase](https://supabase.com) para cuentas y datos; una API FastAPI en Render para los retos web; GitHub Pages para el alojamiento.

*breaking things just to fix it*

## Retos CTF

El catálogo está en `js/bxf-ctf-all-challenges.js` (54 retos: cripto, forense,
estego, reversing, programación, OSINT, hardware y web). Los retos con archivos
los traen en `ctf-files/<ID>/` y los web se resuelven contra la API de prácticas
(un laboratorio emulado). Cada reto se ha resuelto antes de publicarlo. Las flags
se validan en Supabase, que guarda solo su hash
(`supabase/migrations/20261228_*.sql` y `20261229_*.sql`). Los scripts que generan
los archivos no están en el repo, porque contienen las flags en claro.

## Fondo de la terminal

`js/terminal-bg.js` pone un fondo detrás del texto de todas las terminales
(portada, terminal, Learn y sala de reto): un degradado de la galería o la
imagen que suba cada usuario. La elección se guarda en el navegador
(localStorage, clave `bxf_term_bg`) y un velo oscuro (`--term-bg-dim`) mantiene
el texto legible. La terminal de Learn va en un iframe, que lleva su propia
copia de la regla de fondo en `learn-terminal.html`.
