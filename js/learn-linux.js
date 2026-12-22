/*
 * Ruta de Linux de Learn: 60 misiones en 12 niveles.
 *
 * Las misiones se identifican por su posición (linM01, linM02…): las nuevas
 * se añaden SIEMPRE al final, en niveles nuevos, para no descolocar el
 * progreso ya guardado.
 *
 * Cada misión se resuelve sobre el escenario que monta
 * assets/v86/learn-seed.sh en ~/ctf y casi todas piden una respuesta
 * concreta, no solo crear un archivo. Para cada una se define:
 *
 *   t      título [es, en]
 *   tag    orden o idea principal
 *   why    por qué importa [es, en]
 *   goal   qué hay que conseguir [es, en]
 *   hints  pistas, de menos a más explícitas [[es, en], …]
 *   need   lo que hay que haber usado: nombres de orden o [nombre, patrón]
 *   probe  (opcional) orden que se ejecuta al comprobar; su salida llega a
 *          check como v['@probe']
 *   check  recibe la foto de ~ ({ ruta: [líneas] }, más v['@perm'] con modo y
 *          dueño por ruta) y devuelve si la misión está cumplida
 *
 * Este archivo publica la ruta en window.BXF_LINUX_TRACK (la lee learn.html)
 * y registra las comprobaciones en window.BXF_LESSONS (las usa la terminal).
 */
(function () {
    const C = '/home/entity/ctf/';
    const lines = (v, f) => v[C + f] || [];
    const text = (v, f) => lines(v, f).join('\n').trim();
    const has = (v, f) => Object.prototype.hasOwnProperty.call(v, C + f);
    const ans = (v) => text(v, 'respuesta');
    const probe = (v) => String(v['@probe'] || '').trim();
    const perm = (v, f) => (v['@perm'] || {})[C + f] || { mode: '', owner: '' };
    const same = (a, b) => a.length === b.length && a.every((x, i) => String(x).trim() === String(b[i]).trim());

    // Datos derivados del escenario, para no escribir las respuestas a mano.
    const users = (v) => lines(v, 'usuarios.csv').slice(1).filter(Boolean).map((l) => {
        const [id, nombre, rol, ciudad, edad] = l.split(',');
        return { id, nombre, rol, ciudad, edad: Number(edad) };
    });
    const failedByIp = (v) => {
        const count = {};
        lines(v, 'acceso.log').filter((l) => l.includes('Failed')).forEach((l) => {
            const m = l.match(/from (\S+)/);
            if (m) count[m[1]] = (count[m[1]] || 0) + 1;
        });
        return Object.entries(count).sort((a, b) => b[1] - a[1]);
    };
    const sales = (v) => lines(v, 'servidor/ventas.csv').slice(1).filter(Boolean).map((l) => {
        const [fecha, producto, unidades, precio] = l.split(',');
        return { fecha, producto, unidades: Number(unidades), precio: Number(precio) };
    });
    const web = (v) => lines(v, 'servidor/web.log').map((l) => {
        const m = l.match(/^(\S+) \S+ \S+ \[[^\]]+\] "\S+ (\S+) [^"]*" (\d{3}) (\d+) "[^"]*" "([^"]*)"/);
        return m ? { ip: m[1], path: m[2], status: Number(m[3]), bytes: Number(m[4]), ua: m[5] } : null;
    }).filter(Boolean);
    const webByIp = (v) => {
        const count = {};
        web(v).forEach((r) => { count[r.ip] = (count[r.ip] || 0) + 1; });
        return Object.entries(count).sort((a, b) => b[1] - a[1]);
    };

    const LEVELS = [
        { n: 1, es: 'Moverse y mirar', en: 'Moving around' },
        { n: 2, es: 'Leer archivos', en: 'Reading files' },
        { n: 3, es: 'Tuberías y redirecciones', en: 'Pipes and redirection' },
        { n: 4, es: 'Buscar', en: 'Searching' },
        { n: 5, es: 'Permisos y usuarios', en: 'Permissions and users' },
        { n: 6, es: 'Procesos y sistema', en: 'Processes and system' },
        { n: 7, es: 'Trabajar con texto', en: 'Working with text' },
        { n: 8, es: 'Empaquetar y verificar', en: 'Archives and checksums' },
        { n: 9, es: 'Enlaces y disco', en: 'Links and disk' },
        { n: 10, es: 'El entorno del shell', en: 'The shell environment' },
        { n: 11, es: 'Texto avanzado', en: 'Advanced text' },
        { n: 12, es: 'Investigar un servidor web', en: 'Investigating a web server' }
    ];

    const R = ['Escribe la respuesta en el archivo ~/ctf/respuesta.', 'Write the answer to the file ~/ctf/respuesta.'];

    const MISSIONS = [
        // ---------- Nivel 1 ----------
        { lv: 1, t: ['¿Dónde estoy?', 'Where am I?'], tag: 'pwd · ls',
          why: ['Antes de tocar nada hay que saber dónde estás y qué tienes delante. `pwd` te dice la carpeta y `ls` lo que hay dentro.', 'Before touching anything, know where you are and what is around. `pwd` shows the folder, `ls` what is inside.'],
          goal: ['¿Cuántos archivos .txt hay en la carpeta notas? ' + R[0], 'How many .txt files are in the notas folder? ' + R[1]],
          hints: [['ls notas', 'ls notas'], ['Uno de los archivos no acaba en .txt: no lo cuentes.', 'One file does not end in .txt: do not count it.'], ['echo 3 > respuesta  (cambia el número por el tuyo)', 'echo 3 > respuesta  (use your own number)']],
          need: ['ls'],
          check: (v) => ans(v) === String(Object.keys(v).filter((k) => k.startsWith(C + 'notas/') && k.endsWith('.txt')).length) },
        { lv: 1, t: ['Lo que no se ve', 'What you cannot see'], tag: 'ls -a · cat',
          why: ['En Linux, todo lo que empieza por punto está oculto: `ls` no lo enseña, `ls -a` sí. Ahí viven las configuraciones… y lo que alguien quiso esconder.', 'In Linux anything starting with a dot is hidden: `ls` skips it, `ls -a` shows it. That is where settings live… and what someone wanted to hide.'],
          goal: ['Hay una carpeta oculta en ~/ctf con una llave dentro. ¿Qué palabra guarda? ' + R[0], 'There is a hidden folder in ~/ctf with a key inside. Which word does it hold? ' + R[1]],
          hints: [['ls -a', 'ls -a'], ['Entra en la carpeta oculta y usa cat sobre el archivo.', 'Go into the hidden folder and cat the file.']],
          need: [['ls -a', /\bls\s+-\w*a/]],
          check: (v) => ans(v).toLowerCase() === 'marmota' },
        { lv: 1, t: ['Montar el taller', 'Set up the workshop'], tag: 'mkdir · touch',
          why: ['`mkdir` crea carpetas (con `-p`, toda la ruta de una vez) y `touch` crea archivos vacíos. Es lo primero que haces al empezar cualquier proyecto.', '`mkdir` creates folders (with `-p`, the whole path at once) and `touch` creates empty files. It is the first thing you do in any project.'],
          goal: ['Crea la carpeta proyecto con una subcarpeta src. Dentro de src, el archivo main.sh; y en proyecto, el archivo README.', 'Create the folder proyecto with a subfolder src. Inside src, the file main.sh; and in proyecto, the file README.'],
          hints: [['mkdir -p proyecto/src', 'mkdir -p proyecto/src'], ['touch acepta varios archivos a la vez.', 'touch takes several files at once.']],
          need: ['mkdir', 'touch'],
          check: (v) => has(v, 'proyecto/src/main.sh') && has(v, 'proyecto/README') },
        { lv: 1, t: ['Copiar y renombrar', 'Copy and rename'], tag: 'cp · mv',
          why: ['`cp` duplica y `mv` mueve. Renombrar en Linux es simplemente mover un archivo a otro nombre.', '`cp` duplicates and `mv` moves. Renaming in Linux is just moving a file to another name.'],
          goal: ['Copia notas/todo.txt a ~/ctf/copia.txt y renombra notas/ideas.txt a notas/planes.txt.', 'Copy notas/todo.txt to ~/ctf/copia.txt and rename notas/ideas.txt to notas/planes.txt.'],
          hints: [['cp ORIGEN DESTINO', 'cp SOURCE DEST'], ['mv notas/ideas.txt notas/planes.txt', 'mv notas/ideas.txt notas/planes.txt']],
          need: ['cp', 'mv'],
          check: (v) => has(v, 'copia.txt') && text(v, 'copia.txt') === text(v, 'notas/todo.txt') && has(v, 'notas/todo.txt') && has(v, 'notas/planes.txt') && !has(v, 'notas/ideas.txt') },
        { lv: 1, t: ['Sacar la basura', 'Take out the trash'], tag: 'rm -r',
          why: ['`rm` borra sin papelera: lo que se va, se va. Con `-r` borra carpetas enteras, así que mira dos veces antes de pulsar Enter.', '`rm` deletes with no recycle bin: gone is gone. With `-r` it removes whole folders, so look twice before pressing Enter.'],
          goal: ['Borra la carpeta basura con todo lo que tiene dentro. Ojo: el archivo basura-no.txt tiene que seguir ahí.', 'Delete the folder basura with everything inside. Careful: the file basura-no.txt must stay.'],
          hints: [['rm por sí solo no borra carpetas.', 'rm alone does not delete folders.'], ['rm -r basura', 'rm -r basura']],
          need: ['rm'], probe: '[ -e ' + C + 'basura ] && echo queda || echo borrada',
          check: (v) => probe(v) === 'borrada' && has(v, 'basura-no.txt') },

        // ---------- Nivel 2 ----------
        { lv: 2, t: ['El final del registro', 'The end of the log'], tag: 'head · tail',
          why: ['Los registros crecen por abajo: lo último que pasó está al final. `tail` enseña el final y `head` el principio, sin abrir el archivo entero.', 'Logs grow at the bottom: the latest event is at the end. `tail` shows the end and `head` the start, without opening the whole file.'],
          goal: ['acceso.log es el registro de entradas por SSH. Guarda su última línea, tal cual, en ~/ctf/respuesta.', 'acceso.log is the SSH login log. Save its last line, exactly, to ~/ctf/respuesta.'],
          hints: [['tail -n 1 acceso.log', 'tail -n 1 acceso.log'], ['Redirige la salida con > respuesta', 'Redirect the output with > respuesta']],
          need: ['tail'],
          check: (v) => { const l = lines(v, 'acceso.log'); return l.length > 0 && ans(v) === l[l.length - 1].trim(); } },
        { lv: 2, t: ['¿Cuánto ha pasado aquí?', 'How much happened here?'], tag: 'wc -l',
          why: ['`wc -l` cuenta líneas. En un registro, una línea es un evento: contar líneas es contar lo que ha pasado.', '`wc -l` counts lines. In a log one line is one event: counting lines is counting what happened.'],
          goal: ['¿Cuántos intentos de acceso hay registrados en acceso.log? ' + R[0], 'How many login attempts are recorded in acceso.log? ' + R[1]],
          hints: [['wc -l acceso.log', 'wc -l acceso.log'], ['Solo el número, sin el nombre del archivo.', 'Just the number, without the file name.']],
          need: ['wc'],
          check: (v) => ans(v) === String(lines(v, 'acceso.log').length) },
        { lv: 2, t: ['Solo los fallos', 'Only the failures'], tag: 'grep',
          why: ['`grep` se queda con las líneas que contienen lo que buscas. Es la herramienta que más vas a usar para leer registros.', '`grep` keeps the lines containing what you look for. It is the tool you will use most to read logs.'],
          goal: ['Guarda en ~/ctf/fallos.txt todas las líneas de acceso.log con un intento fallido (Failed), y ninguna más.', 'Save to ~/ctf/fallos.txt every line of acceso.log with a failed attempt (Failed), and no others.'],
          hints: [['grep Failed acceso.log', 'grep Failed acceso.log'], ['Añade > fallos.txt al final.', 'Add > fallos.txt at the end.']],
          need: ['grep'],
          check: (v) => { const want = lines(v, 'acceso.log').filter((l) => l.includes('Failed')); return want.length > 0 && same(lines(v, 'fallos.txt'), want); } },
        { lv: 2, t: ['El objetivo favorito', 'The favourite target'], tag: 'grep -c',
          why: ['Con `-c`, grep cuenta en vez de mostrar. Con `-i` ignora mayúsculas. Los atacantes prueban primero con root: contarlo dice mucho.', 'With `-c`, grep counts instead of printing. With `-i` it ignores case. Attackers try root first: counting it tells a lot.'],
          goal: ['¿En cuántas líneas de acceso.log aparece el usuario root? ' + R[0], 'In how many lines of acceso.log does the user root appear? ' + R[1]],
          hints: [['grep -c root acceso.log', 'grep -c root acceso.log']],
          need: ['grep'],
          check: (v) => ans(v) === String(lines(v, 'acceso.log').filter((l) => /root/i.test(l)).length) },
        { lv: 2, t: ['Ciudades sin repetir', 'Cities, no repeats'], tag: 'cut · sort -u',
          why: ['`cut` saca una columna y `sort -u` ordena quitando repetidos. Juntos convierten una tabla en una lista limpia.', '`cut` extracts a column and `sort -u` sorts removing duplicates. Together they turn a table into a clean list.'],
          goal: ['usuarios.csv tiene una columna con la ciudad. Guarda en ~/ctf/ciudades.txt las ciudades, ordenadas y sin repetir (la cabecera no es una ciudad).', 'usuarios.csv has a city column. Save to ~/ctf/ciudades.txt the cities, sorted and without repeats (the header is not a city).'],
          hints: [['cut -d, -f4 usuarios.csv', 'cut -d, -f4 usuarios.csv'], ['tail -n +2 se salta la primera línea.', 'tail -n +2 skips the first line.'], ['tail -n +2 usuarios.csv | cut -d, -f4 | sort -u > ciudades.txt', 'tail -n +2 usuarios.csv | cut -d, -f4 | sort -u > ciudades.txt']],
          need: ['cut', 'sort'],
          check: (v) => same(lines(v, 'ciudades.txt'), [...new Set(users(v).map((u) => u.ciudad))].sort()) },

        // ---------- Nivel 3 ----------
        { lv: 3, t: ['Escribir sin pisar', 'Write without overwriting'], tag: '> · >>',
          why: ['`>` guarda la salida en un archivo, borrando lo que hubiera. `>>` la añade al final. Confundirlos es la forma clásica de perder un archivo.', '`>` saves output to a file, wiping what was there. `>>` appends. Mixing them up is the classic way to lose a file.'],
          goal: ['Crea ~/ctf/diario.txt con dos líneas: la primera dice inicio y la segunda fin. Hazlo con dos órdenes echo.', 'Create ~/ctf/diario.txt with two lines: the first says inicio and the second fin. Use two echo commands.'],
          hints: [['echo inicio > diario.txt', 'echo inicio > diario.txt'], ['La segunda línea se añade con >>', 'Append the second line with >>']],
          need: [['>>', />>/]],
          check: (v) => same(lines(v, 'diario.txt'), ['inicio', 'fin']) },
        { lv: 3, t: ['Guardar los errores', 'Keep the errors'], tag: '2>',
          why: ['Un programa escribe por dos canales: la salida normal (1) y los errores (2). `2>` redirige solo los errores, para que no se pierdan ni ensucien el resultado.', 'A program writes to two channels: normal output (1) and errors (2). `2>` redirects only errors, so they are neither lost nor mixed with the result.'],
          goal: ['Pide a ls que liste /no/existe y guarda el mensaje de error en ~/ctf/error.txt.', 'Ask ls to list /no/existe and save the error message to ~/ctf/error.txt.'],
          hints: [['Con > el archivo queda vacío: el error va por otro canal.', 'With > the file stays empty: the error goes through another channel.'], ['ls /no/existe 2> error.txt', 'ls /no/existe 2> error.txt']],
          need: [['2>', /2>/]],
          check: (v) => /no such file/i.test(text(v, 'error.txt')) },
        { lv: 3, t: ['Mirar y guardar a la vez', 'Watch and save at once'], tag: 'tee',
          why: ['`tee` es una T de fontanero: deja pasar la salida por pantalla y, además, la guarda en un archivo.', '`tee` is a plumber\'s T: it lets output through to the screen and also saves it to a file.'],
          goal: ['Averigua con qué usuario estás trabajando y, con una sola orden, míralo en pantalla y guárdalo en ~/ctf/quien.txt.', 'Find out which user you are and, with a single command, see it on screen and save it to ~/ctf/quien.txt.'],
          hints: [['whoami dice tu usuario.', 'whoami prints your user.'], ['whoami | tee quien.txt', 'whoami | tee quien.txt']],
          need: ['whoami', 'tee'],
          check: (v) => text(v, 'quien.txt') === 'root' },
        { lv: 3, t: ['Gritar los nombres', 'Shout the names'], tag: 'cut · tr',
          why: ['`tr` cambia unos caracteres por otros: de minúsculas a mayúsculas, espacios por saltos… Una tubería encadena herramientas pequeñas para hacer algo grande.', '`tr` swaps characters: lowercase to uppercase, spaces to newlines… A pipe chains small tools to do something big.'],
          goal: ['Guarda en ~/ctf/nombres.txt los nombres de usuarios.csv, uno por línea, en MAYÚSCULAS y sin la cabecera.', 'Save to ~/ctf/nombres.txt the names in usuarios.csv, one per line, in UPPERCASE and without the header.'],
          hints: [['El nombre es la columna 2.', 'The name is column 2.'], ['tr a-z A-Z', 'tr a-z A-Z'], ['tail -n +2 usuarios.csv | cut -d, -f2 | tr a-z A-Z > nombres.txt', 'tail -n +2 usuarios.csv | cut -d, -f2 | tr a-z A-Z > nombres.txt']],
          need: ['tr', ['una tubería (|)', /\|/]],
          check: (v) => same(lines(v, 'nombres.txt'), users(v).map((u) => u.nombre.toUpperCase())) },
        { lv: 3, t: ['¿Quién está atacando?', 'Who is attacking?'], tag: 'sort · uniq -c',
          why: ['El combo `sort | uniq -c | sort -nr` cuenta cuántas veces aparece cada cosa y las ordena de más a menos. Así se encuentra al sospechoso en un registro.', 'The combo `sort | uniq -c | sort -nr` counts how often each thing appears and ranks them. That is how you find the suspect in a log.'],
          goal: ['¿Desde qué IP han llegado más intentos fallidos en acceso.log? ' + R[0], 'Which IP sent the most failed attempts in acceso.log? ' + R[1]],
          hints: [['Quédate primero con los Failed.', 'Keep the Failed lines first.'], ['La IP es el campo 11: awk \'{print $11}\'', 'The IP is field 11: awk \'{print $11}\''], ['grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1', 'grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1']],
          need: [['una tubería (|)', /\|/]],
          check: (v) => { const top = failedByIp(v)[0]; return !!top && ans(v) === top[0]; } },

        // ---------- Nivel 4 ----------
        { lv: 4, t: ['El tesoro del laberinto', 'The maze treasure'], tag: 'find -name',
          why: ['`find` recorre carpetas enteras buscando por nombre, tamaño, fecha… Cuando no sabes dónde está algo, no vas carpeta por carpeta: preguntas a find.', '`find` walks whole folder trees searching by name, size, date… When you do not know where something is, you ask find.'],
          goal: ['En algún rincón de la carpeta laberinto hay un archivo llamado tesoro.txt. Escribe su ruta en ~/ctf/respuesta.', 'Somewhere inside the folder laberinto there is a file called tesoro.txt. Write its path to ~/ctf/respuesta.'],
          hints: [['find laberinto -name tesoro.txt', 'find laberinto -name tesoro.txt']],
          need: ['find'],
          check: (v) => /sur\/pozo\/fondo\/tesoro\.txt$/.test(ans(v)) },
        { lv: 4, t: ['El que más pesa', 'The heavy one'], tag: 'find -size',
          why: ['Cuando un disco se llena, lo primero es encontrar qué ocupa tanto. `find -size +100k` devuelve solo lo que pasa de ese tamaño.', 'When a disk fills up, first find what takes the space. `find -size +100k` returns only what exceeds that size.'],
          goal: ['En laberinto hay un único archivo de más de 100 KB. ¿Cómo se llama? ' + R[0], 'There is a single file over 100 KB in laberinto. What is it called? ' + R[1]],
          hints: [['find laberinto -size +100k', 'find laberinto -size +100k']],
          need: ['find'],
          check: (v) => /pesado\.bin$/.test(ans(v)) },
        { lv: 4, t: ['Contar pasillos', 'Count the corridors'], tag: 'find -type d',
          why: ['`-type d` busca solo carpetas y `-type f` solo archivos. Y si conectas find con `wc -l`, cuentas lo que encuentra.', '`-type d` finds only folders and `-type f` only files. Pipe find into `wc -l` and you count what it finds.'],
          goal: ['¿Cuántas carpetas hay dentro de laberinto, a cualquier profundidad? No cuentes la propia laberinto. ' + R[0], 'How many folders are inside laberinto, at any depth? Do not count laberinto itself. ' + R[1]],
          hints: [['find laberinto -type d', 'find laberinto -type d'], ['find también devuelve la propia carpeta laberinto: réstala.', 'find also returns laberinto itself: subtract it.']],
          need: ['find'], probe: 'find ' + C + 'laberinto -mindepth 1 -type d | wc -l',
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },
        { lv: 4, t: ['La contraseña en el pajar', 'Needle in the haystack'], tag: 'grep -r',
          why: ['`grep -r` busca un texto dentro de todos los archivos de una carpeta. Así se encuentra una clave olvidada en mitad de un proyecto.', '`grep -r` searches for text inside every file of a folder. That is how you find a forgotten key in the middle of a project.'],
          goal: ['Un archivo de laberinto contiene el texto BXF-OK. ¿Cuál? ' + R[0], 'One file in laberinto contains the text BXF-OK. Which one? ' + R[1]],
          hints: [['grep -r BXF-OK laberinto', 'grep -r BXF-OK laberinto'], ['Con -l, grep muestra solo el nombre del archivo.', 'With -l, grep prints only the file name.']],
          need: ['grep'],
          check: (v) => /bitacora\.log$/.test(ans(v)) },
        { lv: 4, t: ['Reunir los registros', 'Gather the logs'], tag: 'find -exec',
          why: ['`find … -exec orden {} +` ejecuta una orden sobre todo lo que encuentra. Es buscar y actuar en un solo paso.', '`find … -exec command {} +` runs a command on everything it finds. Search and act in one step.'],
          goal: ['Junta el contenido de todos los archivos .log de laberinto en un solo archivo: ~/ctf/todo.log.', 'Join the contents of every .log file in laberinto into a single file: ~/ctf/todo.log.'],
          hints: [['find laberinto -name "*.log"', 'find laberinto -name "*.log"'], ['find laberinto -name "*.log" -exec cat {} + > todo.log', 'find laberinto -name "*.log" -exec cat {} + > todo.log']],
          need: ['find'],
          check: (v) => { const got = lines(v, 'todo.log').map((l) => l.trim()).filter(Boolean).sort(); return same(got, ['linea a', 'linea b', 'linea c', 'registro BXF-OK del faro']); } },

        // ---------- Nivel 5 ----------
        { lv: 5, t: ['Solo para tus ojos', 'For your eyes only'], tag: 'chmod 600',
          why: ['Cada archivo dice quién puede leerlo (r), escribirlo (w) y ejecutarlo (x): el dueño, su grupo y el resto. 600 significa «solo el dueño lee y escribe».', 'Every file says who may read (r), write (w) and execute (x) it: owner, group and others. 600 means "only the owner reads and writes".'],
          goal: ['Ahora mismo cualquiera puede leer privado.txt. Déjalo de modo que solo su dueño pueda leerlo y escribirlo.', 'Right now anyone can read privado.txt. Make it readable and writable by its owner only.'],
          hints: [['ls -l privado.txt enseña los permisos actuales.', 'ls -l privado.txt shows the current permissions.'], ['chmod 600 privado.txt', 'chmod 600 privado.txt']],
          need: ['chmod'],
          check: (v) => perm(v, 'privado.txt').mode === '600' },
        { lv: 5, t: ['Permiso para ejecutar', 'Permission to run'], tag: 'chmod +x',
          why: ['Un script no es un programa hasta que tiene permiso de ejecución. Por eso «Permission denied» es el primer error de todo el que escribe uno.', 'A script is not a program until it has execute permission. That is why "Permission denied" is everyone\'s first script error.'],
          goal: ['Haz ejecutable hola.sh, ejecútalo como ./hola.sh y guarda lo que imprime en ~/ctf/salida.txt.', 'Make hola.sh executable, run it as ./hola.sh and save what it prints to ~/ctf/salida.txt.'],
          hints: [['chmod +x hola.sh', 'chmod +x hola.sh'], ['./hola.sh > salida.txt', './hola.sh > salida.txt']],
          need: ['chmod', ['./hola.sh', /\.\/hola\.sh/]],
          check: (v) => (parseInt(perm(v, 'hola.sh').mode.slice(-3, -2), 8) & 1) === 1 && text(v, 'salida.txt') === 'hola desde el script' },
        { lv: 5, t: ['Número de identidad', 'Identity number'], tag: 'id',
          why: ['Para Linux un usuario es un número, el UID; el nombre es solo una etiqueta. El 0 es root, y los usuarios normales suelen empezar en 1000.', 'To Linux a user is a number, the UID; the name is just a label. 0 is root, and regular users usually start at 1000.'],
          goal: ['En esta máquina existe un usuario llamado entity. ¿Cuál es su UID? ' + R[0], 'This machine has a user called entity. What is its UID? ' + R[1]],
          hints: [['id entity', 'id entity'], ['id -u entity da solo el número.', 'id -u entity prints only the number.']],
          need: ['id'], probe: 'id -u entity',
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },
        { lv: 5, t: ['La ficha de root', 'Root\'s record'], tag: '/etc/passwd',
          why: ['/etc/passwd lista todos los usuarios, un por línea, con campos separados por dos puntos. El último campo es la shell que se abre al entrar.', '/etc/passwd lists every user, one per line, with colon-separated fields. The last field is the shell opened at login.'],
          goal: ['¿Qué shell tiene asignada el usuario root según /etc/passwd? ' + R[0], 'Which shell is assigned to root according to /etc/passwd? ' + R[1]],
          hints: [['grep "^root:" /etc/passwd', 'grep "^root:" /etc/passwd'], ['El último campo: cut -d: -f7', 'The last field: cut -d: -f7']],
          need: [['grep o cat', /\b(grep|cat|awk|head)\b/]], probe: "grep '^root:' /etc/passwd | cut -d: -f7",
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },
        { lv: 5, t: ['Cambio de dueño', 'Change of owner'], tag: 'chown',
          why: ['`chown` cambia el dueño de un archivo. Solo root puede regalar archivos a otros: si no, cualquiera podría colarle a otro lo que quisiera.', '`chown` changes a file\'s owner. Only root may give files away: otherwise anyone could plant files on others.'],
          goal: ['informe.txt pertenece a root, pero es de entity. Cámbiale el dueño para que sea de entity.', 'informe.txt belongs to root, but it is entity\'s. Change its owner to entity.'],
          hints: [['ls -l informe.txt enseña el dueño.', 'ls -l informe.txt shows the owner.'], ['chown entity informe.txt', 'chown entity informe.txt']],
          need: ['chown'],
          check: (v) => perm(v, 'informe.txt').owner === 'entity' },

        // ---------- Nivel 6 ----------
        { lv: 6, t: ['El primer proceso', 'The first process'], tag: 'ps',
          why: ['Todo lo que corre es un proceso con un número, el PID. El PID 1 es el primero que arranca el núcleo y el padre de todos los demás.', 'Everything running is a process with a number, the PID. PID 1 is the first one the kernel starts and the parent of all others.'],
          goal: ['¿Cómo se llama el programa que tiene el PID 1 en esta máquina? ' + R[0], 'What is the name of the program with PID 1 on this machine? ' + R[1]],
          hints: [['ps enseña los procesos con su PID.', 'ps lists processes with their PID.'], ['Busca la línea cuyo PID es 1 y mira la última columna.', 'Find the line whose PID is 1 and read the last column.']],
          need: ['ps'], probe: 'cat /proc/1/comm',
          check: (v) => probe(v) !== '' && ans(v).replace(/^.*\//, '').split(/\s/)[0] === probe(v) },
        { lv: 6, t: ['Trabajo en segundo plano', 'Background job'], tag: '& · $!',
          why: ['Con `&` al final, una orden sigue corriendo mientras tú haces otra cosa. La variable `$!` guarda el PID de lo último que mandaste al fondo.', 'With a trailing `&` a command keeps running while you do something else. The variable `$!` holds the PID of the last background job.'],
          goal: ['Lanza sleep 600 en segundo plano y guarda su PID en ~/ctf/pid.txt. El proceso tiene que seguir vivo al comprobar.', 'Start sleep 600 in the background and save its PID to ~/ctf/pid.txt. The process must still be alive when you check.'],
          hints: [['sleep 600 &', 'sleep 600 &'], ['echo $! > pid.txt', 'echo $! > pid.txt']],
          need: [['&', /&\s*($|;)/m]],
          probe: 'p=$(cat ' + C + 'pid.txt 2>/dev/null); [ -n "$p" ] && [ "$(cat /proc/$p/comm 2>/dev/null)" = sleep ] && echo vivo',
          check: (v) => probe(v) === 'vivo' },
        { lv: 6, t: ['¿Cuánto ocupa?', 'How big is it?'], tag: 'du',
          why: ['`df` dice cuánto disco queda y `du` cuánto ocupa una carpeta. Cuando el disco se llena, `du` es el que señala al culpable.', '`df` tells how much disk is left and `du` how much a folder takes. When the disk fills up, `du` points at the culprit.'],
          goal: ['¿Cuántos KB ocupa la carpeta laberinto entera? ' + R[0], 'How many KB does the whole laberinto folder take? ' + R[1]],
          hints: [['du -sk laberinto', 'du -sk laberinto'], ['Solo el número.', 'Just the number.']],
          need: ['du'], probe: 'du -sk ' + C + 'laberinto | cut -f1',
          check: (v) => probe(v) !== '' && ans(v).split(/\s/)[0] === probe(v) },
        { lv: 6, t: ['Variables del entorno', 'Environment variables'], tag: '$HOME · env',
          why: ['El sistema guarda datos en variables de entorno: HOME es tu carpeta, PATH dónde se buscan los programas. `env` las enseña todas.', 'The system keeps data in environment variables: HOME is your folder, PATH where programs are searched. `env` lists them all.'],
          goal: ['Guarda en ~/ctf/var.txt el valor de la variable HOME.', 'Save the value of the HOME variable to ~/ctf/var.txt.'],
          hints: [['echo $HOME', 'echo $HOME']],
          need: ['echo'],
          check: (v) => text(v, 'var.txt') === '/home/entity' },
        { lv: 6, t: ['¿Qué núcleo llevo?', 'Which kernel is this?'], tag: 'uname',
          why: ['`uname` describe el sistema. La versión del núcleo es lo primero que se mira para saber si a una máquina le faltan parches.', '`uname` describes the system. The kernel version is the first thing checked to know whether a machine lacks patches.'],
          goal: ['¿Qué versión del núcleo de Linux está corriendo? ' + R[0], 'Which Linux kernel version is running? ' + R[1]],
          hints: [['uname -a lo enseña todo.', 'uname -a shows everything.'], ['uname -r da solo la versión.', 'uname -r prints only the version.']],
          need: ['uname'], probe: 'uname -r',
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },

        // ---------- Nivel 7 ----------
        { lv: 7, t: ['Buscar y reemplazar', 'Find and replace'], tag: 'sed',
          why: ['`sed \'s/viejo/nuevo/\'` cambia texto al vuelo, línea a línea. Es el buscar y reemplazar de la terminal, y funciona igual con un archivo que con mil.', '`sed \'s/old/new/\'` rewrites text on the fly, line by line. It is the terminal\'s find-and-replace, and works the same on one file or a thousand.'],
          goal: ['enlaces.txt tiene direcciones con http. Guarda en ~/ctf/enlaces_seguros.txt las mismas direcciones pero con https.', 'enlaces.txt has http addresses. Save to ~/ctf/enlaces_seguros.txt the same addresses but with https.'],
          hints: [['sed \'s/http/https/\' enlaces.txt', 'sed \'s/http/https/\' enlaces.txt']],
          need: ['sed'],
          check: (v) => { const src = lines(v, 'enlaces.txt'); return src.length > 0 && same(lines(v, 'enlaces_seguros.txt'), src.map((l) => l.replace(/^http:/, 'https:'))); } },
        { lv: 7, t: ['Sumar una columna', 'Sum a column'], tag: 'awk',
          why: ['`awk` trata cada línea como una fila con columnas ($1, $2…) y puede hacer cuentas con ellas. Una hoja de cálculo en una línea.', '`awk` treats each line as a row with columns ($1, $2…) and can do maths with them. A spreadsheet in one line.'],
          goal: ['¿Cuánto suman las edades de todos los usuarios de usuarios.csv? ' + R[0], 'What is the sum of the ages of all users in usuarios.csv? ' + R[1]],
          hints: [['La edad es la columna 5 y el separador es la coma: awk -F,', 'Age is column 5 and the separator is a comma: awk -F,'], ['awk -F, \'NR>1 {s+=$5} END {print s}\' usuarios.csv', 'awk -F, \'NR>1 {s+=$5} END {print s}\' usuarios.csv']],
          need: ['awk'],
          check: (v) => ans(v) === String(users(v).reduce((s, u) => s + u.edad, 0)) },
        { lv: 7, t: ['El podio', 'The podium'], tag: 'sort -k · head',
          why: ['`sort` puede ordenar por una columna concreta (`-k`), como números (`-n`) y al revés (`-r`). Con `head` te quedas con los primeros.', '`sort` can order by a given column (`-k`), numerically (`-n`) and reversed (`-r`). `head` keeps the first ones.'],
          goal: ['Guarda en ~/ctf/top3.txt los nombres de los tres usuarios de más edad, del mayor al menor, uno por línea.', 'Save to ~/ctf/top3.txt the names of the three oldest users, oldest first, one per line.'],
          hints: [['sort -t, -k5 -nr usuarios.csv', 'sort -t, -k5 -nr usuarios.csv'], ['head -3 y luego cut -d, -f2', 'head -3 then cut -d, -f2']],
          need: ['sort'],
          check: (v) => same(lines(v, 'top3.txt'), users(v).sort((a, b) => b.edad - a.edad).slice(0, 3).map((u) => u.nombre)) },
        { lv: 7, t: ['Recuento por rol', 'Head count by role'], tag: 'uniq -c',
          why: ['`uniq -c` cuenta líneas iguales seguidas; por eso antes hay que ordenar. Es la forma rápida de sacar un «cuántos hay de cada».', '`uniq -c` counts equal adjacent lines; that is why you sort first. The quick way to get "how many of each".'],
          goal: ['Guarda en ~/ctf/roles.txt cuántos usuarios hay de cada rol, con el formato de uniq -c (número y rol en cada línea).', 'Save to ~/ctf/roles.txt how many users there are per role, in uniq -c format (number and role on each line).'],
          hints: [['El rol es la columna 3.', 'The role is column 3.'], ['tail -n +2 usuarios.csv | cut -d, -f3 | sort | uniq -c > roles.txt', 'tail -n +2 usuarios.csv | cut -d, -f3 | sort | uniq -c > roles.txt']],
          need: ['uniq'],
          check: (v) => { const want = {}; users(v).forEach((u) => { want[u.rol] = (want[u.rol] || 0) + 1; }); const got = {}; lines(v, 'roles.txt').forEach((l) => { const m = l.match(/^\s*(\d+)\s+(\w+)\s*$/); if (m) got[m[2]] = Number(m[1]); }); const k = Object.keys(want); return k.length > 0 && k.length === Object.keys(got).length && k.every((r) => got[r] === want[r]); } },
        { lv: 7, t: ['Encuentra la diferencia', 'Spot the difference'], tag: 'diff',
          why: ['`diff` compara dos archivos y enseña solo las líneas que cambian. Así se revisa qué tocó alguien en una configuración.', '`diff` compares two files and shows only the lines that differ. That is how you review what someone changed in a config.'],
          goal: ['config_a y config_b son casi iguales: solo cambia un ajuste. ¿Cómo se llama ese ajuste? ' + R[0], 'config_a and config_b are almost equal: only one setting differs. What is that setting called? ' + R[1]],
          hints: [['diff config_a config_b', 'diff config_a config_b'], ['El nombre del ajuste es lo que va antes del signo =.', 'The setting name is what comes before the = sign.']],
          need: ['diff'],
          check: (v) => /^puerto\b/i.test(ans(v)) },

        // ---------- Nivel 8 ----------
        { lv: 8, t: ['Hacer la maleta', 'Pack the bag'], tag: 'tar -czf',
          why: ['`tar` mete carpetas enteras en un solo archivo y con `-z` lo comprime. Es el formato de casi todas las copias de seguridad en Linux.', '`tar` packs whole folders into one file and `-z` compresses it. It is the format of nearly every Linux backup.'],
          goal: ['Crea ~/ctf/copia.tar.gz con la carpeta notas dentro.', 'Create ~/ctf/copia.tar.gz containing the notas folder.'],
          hints: [['c = crear, z = comprimir, f = archivo', 'c = create, z = compress, f = file'], ['tar -czf copia.tar.gz notas', 'tar -czf copia.tar.gz notas']],
          need: ['tar'], probe: "tar -tzf " + C + "copia.tar.gz 2>/dev/null | grep -c 'notas/todo.txt'",
          check: (v) => probe(v) === '1' },
        { lv: 8, t: ['Abrir el paquete', 'Open the package'], tag: 'tar -xzf',
          why: ['Lo que se empaqueta hay que saber abrirlo: `x` extrae y `t` lista el contenido sin sacarlo, que es lo prudente antes de abrir nada ajeno.', 'What is packed must be unpacked: `x` extracts and `t` lists the contents without extracting, the prudent move before opening anything foreign.'],
          goal: ['Dentro de paquete.tar.gz hay un archivo con una clave. ¿Qué palabra es? ' + R[0], 'Inside paquete.tar.gz there is a file with a key. Which word is it? ' + R[1]],
          hints: [['tar -tzf paquete.tar.gz lista lo que hay dentro.', 'tar -tzf paquete.tar.gz lists what is inside.'], ['tar -xzf paquete.tar.gz y luego cat del archivo.', 'tar -xzf paquete.tar.gz then cat the file.']],
          need: ['tar'],
          check: (v) => ans(v).toLowerCase() === 'albahaca' },
        { lv: 8, t: ['La huella que coincide', 'The matching fingerprint'], tag: 'md5sum',
          why: ['Un hash es la huella dactilar de un archivo: si cambia un solo byte, cambia la huella. Sirve para comprobar que lo descargado es lo que debía ser.', 'A hash is a file\'s fingerprint: change one byte and it changes. It is how you verify a download is what it should be.'],
          goal: ['hash.txt guarda la huella MD5 de uno de estos tres archivos: cand1.txt, cand2.txt o cand3.txt. ¿De cuál? ' + R[0], 'hash.txt holds the MD5 fingerprint of one of these three files: cand1.txt, cand2.txt or cand3.txt. Which one? ' + R[1]],
          hints: [['md5sum cand*.txt', 'md5sum cand*.txt'], ['Compara con cat hash.txt', 'Compare with cat hash.txt']],
          need: ['md5sum'],
          check: (v) => /cand3(\.txt)?$/.test(ans(v)) },
        { lv: 8, t: ['No está cifrado, solo disfrazado', 'Not encrypted, just dressed up'], tag: 'base64 -d',
          why: ['Base64 convierte cualquier dato en letras y números para que viaje sin romperse. No es cifrado: cualquiera lo deshace con `base64 -d`.', 'Base64 turns any data into letters and digits so it travels unbroken. It is not encryption: anyone undoes it with `base64 -d`.'],
          goal: ['mensaje.b64 esconde una frase. Descífrala: ¿cuál es la última palabra? ' + R[0], 'mensaje.b64 hides a sentence. Decode it: what is the last word? ' + R[1]],
          hints: [['base64 -d mensaje.b64', 'base64 -d mensaje.b64']],
          need: ['base64'],
          check: (v) => /mandarina$/i.test(ans(v)) },
        { lv: 8, t: ['El informe del incidente', 'The incident report'], tag: 'todo junto',
          why: ['Esto es lo que hace de verdad un analista: encadenar las herramientas pequeñas hasta que un registro enorme se convierte en una frase.', 'This is what an analyst really does: chain the small tools until a huge log becomes one sentence.'],
          goal: ['Escribe en ~/ctf/informe-final.txt una sola línea con la IP que más intentos fallidos ha hecho y cuántos, separados por un espacio. Ejemplo de formato: 10.0.0.1 12', 'Write to ~/ctf/informe-final.txt a single line with the IP that made the most failed attempts and how many, separated by a space. Format example: 10.0.0.1 12'],
          hints: [['Ya encontraste esa IP en el nivel 3.', 'You already found that IP in level 3.'], ['uniq -c da el número delante; awk puede darle la vuelta: awk \'{print $2, $1}\'', 'uniq -c puts the number first; awk can flip it: awk \'{print $2, $1}\''], ['grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1 | awk \'{print $2, $1}\' > informe-final.txt', 'grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1 | awk \'{print $2, $1}\' > informe-final.txt']],
          need: [['una tubería (|)', /\|/]],
          check: (v) => { const top = failedByIp(v)[0]; return !!top && text(v, 'informe-final.txt').replace(/\s+/g, ' ') === top[0] + ' ' + top[1]; } },

        // ---------- Nivel 9: enlaces y disco ----------
        { lv: 9, t: ['Un atajo al tesoro', 'A shortcut to the treasure'], tag: 'ln -s',
          why: ['Un enlace simbólico es un archivo que solo contiene la ruta de otro: un atajo. Se crea con `ln -s destino nombre` y permite llegar a algo lejano sin moverlo de sitio.', 'A symbolic link is a file holding nothing but the path of another: a shortcut. Create it with `ln -s target name` to reach something far away without moving it.'],
          goal: ['Crea en ~/ctf un enlace simbólico llamado atajo que apunte a laberinto/sur/pozo/fondo/tesoro.txt. Al hacer cat atajo debe verse el contenido del tesoro.', 'Create in ~/ctf a symbolic link called atajo pointing to laberinto/sur/pozo/fondo/tesoro.txt. Running cat atajo must show the treasure contents.'],
          hints: [['ln -s DESTINO NOMBRE: primero a dónde apunta, luego cómo se llama.', 'ln -s TARGET NAME: first where it points, then what it is called.'], ['ln -s laberinto/sur/pozo/fondo/tesoro.txt atajo', 'ln -s laberinto/sur/pozo/fondo/tesoro.txt atajo']],
          need: ['ln'], probe: '[ -L ' + C + 'atajo ] && cat ' + C + 'atajo 2>/dev/null',
          check: (v) => probe(v) === 'lo encontraste' },
        { lv: 9, t: ['Dos nombres, un archivo', 'Two names, one file'], tag: 'ln',
          why: ['Un enlace duro no es un atajo: es otro nombre para los mismos datos. Si borras uno de los nombres, el archivo sigue vivo con el otro. Se crea con `ln` sin `-s`.', 'A hard link is not a shortcut: it is another name for the same data. Delete one name and the file lives on under the other. Create it with `ln` and no `-s`.'],
          goal: ['Crea un enlace duro llamado privado-copia.txt que sea el mismo archivo que privado.txt (no una copia ni un enlace simbólico).', 'Create a hard link called privado-copia.txt that is the same file as privado.txt (not a copy and not a symbolic link).'],
          hints: [['Igual que el anterior, pero sin -s.', 'Like the previous one, but without -s.'], ['ln privado.txt privado-copia.txt · con ls -li verás que los dos tienen el mismo número de inodo.', 'ln privado.txt privado-copia.txt · ls -li shows both share the same inode number.']],
          need: ['ln'], probe: '[ ! -L ' + C + 'privado-copia.txt ] && [ ' + C + 'privado.txt -ef ' + C + 'privado-copia.txt ] && echo duro',
          check: (v) => probe(v) === 'duro' },
        { lv: 9, t: ['¿A dónde lleva este atajo?', 'Where does this shortcut lead?'], tag: 'ls -l · readlink',
          why: ['Los servidores usan enlaces simbólicos para decir cuál es la versión «en uso»: cambiar de versión es cambiar a dónde apunta el enlace. `ls -l` enseña el destino tras una flecha.', 'Servers use symbolic links to say which version is "live": switching version means changing where the link points. `ls -l` shows the target after an arrow.'],
          goal: ['servidor/actual es un enlace simbólico. ¿A qué versión apunta? ' + R[0], 'servidor/actual is a symbolic link. Which version does it point to? ' + R[1]],
          hints: [['ls -l servidor', 'ls -l servidor'], ['Lo que hay después de la flecha -> es el destino. También vale readlink servidor/actual.', 'What follows the -> arrow is the target. readlink servidor/actual works too.']],
          need: [['ls -l o readlink', /\b(ls\s+-\w*l|readlink)\b/]],
          check: (v) => /v2\.3\/?$/.test(ans(v)) },
        { lv: 9, t: ['¿Cuánto disco hay?', 'How much disk is there?'], tag: 'df',
          why: ['`df` enseña cada sistema de archivos montado, su tamaño y lo que queda libre. Un disco lleno es una de las causas más frecuentes de que un servidor deje de funcionar.', '`df` shows each mounted file system, its size and what is left. A full disk is one of the most common reasons a server stops working.'],
          goal: ['¿Cuántos bloques de 1 KB tiene en total el sistema de archivos montado en /tmp? Es la segunda columna de df -k. ' + R[0], 'How many 1 KB blocks does the file system mounted on /tmp have in total? It is the second column of df -k. ' + R[1]],
          hints: [['df -k enseña todos; df -k /tmp, solo ese.', 'df -k shows them all; df -k /tmp, just that one.'], ['La columna «1K-blocks» es el tamaño total.', 'The "1K-blocks" column is the total size.']],
          need: ['df'], probe: "df -kP /tmp | tail -1 | awk '{print $2}'",
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },
        { lv: 9, t: ['¿Quién se come el disco?', 'Who is eating the disk?'], tag: 'du · sort -n',
          why: ['Cuando el disco se llena hay que encontrar al culpable. `du` da el tamaño de cada archivo o carpeta y `sort -n` los ordena por número.', 'When the disk fills up you must find the culprit. `du` gives the size of each file or folder and `sort -n` orders them numerically.'],
          goal: ['¿Cuál es el archivo más grande de servidor/datos? ' + R[0], 'Which is the biggest file in servidor/datos? ' + R[1]],
          hints: [['du -k servidor/datos/*', 'du -k servidor/datos/*'], ['Añade | sort -n y el mayor queda el último. ls -lS también ordena por tamaño.', 'Add | sort -n and the biggest comes last. ls -lS also sorts by size.']],
          need: [['du o ls -S', /\b(du|ls\s+-\w*S)\b/]],
          check: (v) => /febrero(\.dat)?$/.test(ans(v)) },

        // ---------- Nivel 10: el entorno del shell ----------
        { lv: 10, t: ['Que lo hereden los hijos', 'Let the children inherit it'], tag: 'export',
          why: ['Una variable normal solo existe en tu shell. Con `export` pasa a ser del entorno, y la heredan los programas que lances desde ahí. Así se configuran muchísimas herramientas.', 'A plain variable exists only in your shell. With `export` it joins the environment and is inherited by the programs you launch. That is how a great many tools are configured.'],
          goal: ['Crea la variable de entorno PROYECTO con el valor bxf y guarda en ~/ctf/env.txt la línea que muestra env para ella.', 'Create the environment variable PROYECTO with the value bxf and save to ~/ctf/env.txt the line env shows for it.'],
          hints: [['export PROYECTO=bxf', 'export PROYECTO=bxf'], ['env | grep PROYECTO > env.txt', 'env | grep PROYECTO > env.txt']],
          need: ['export'],
          check: (v) => text(v, 'env.txt') === 'PROYECTO=bxf' },
        { lv: 10, t: ['¿Qué programa es este?', 'Which program is this?'], tag: 'which · PATH',
          why: ['Cuando escribes una orden, el shell la busca en las carpetas de la variable PATH, por orden. `which` (o `command -v`) te dice cuál ha encontrado: útil para saber qué se ejecuta de verdad.', 'When you type a command the shell looks for it in the folders of the PATH variable, in order. `which` (or `command -v`) tells you the one it found: useful to know what really runs.'],
          goal: ['¿Cuál es la ruta completa del programa que se ejecuta al escribir awk? ' + R[0], 'What is the full path of the program that runs when you type awk? ' + R[1]],
          hints: [['which awk', 'which awk'], ['which awk > respuesta', 'which awk > respuesta']],
          need: [['which, command -v o type', /\b(which|command\s+-v|type)\b/]], probe: 'which awk',
          check: (v) => probe(v) !== '' && ans(v) === probe(v) },
        { lv: 10, t: ['¿Ha salido bien?', 'Did it work?'], tag: '$?',
          why: ['Toda orden termina con un código de salida: 0 es «bien», cualquier otro número es «algo ha fallado». Se lee en `$?` justo después. Los scripts toman decisiones con él.', 'Every command ends with an exit code: 0 means "fine", any other number means "something failed". Read it in `$?` right after. Scripts make decisions with it.'],
          goal: ['Ejecuta grep marmota notas/todo.txt y guarda en ~/ctf/respuesta el código de salida con el que termina.', 'Run grep marmota notas/todo.txt and save to ~/ctf/respuesta the exit code it ends with.'],
          hints: [['Justo después de la orden: echo $?', 'Right after the command: echo $?'], ['grep marmota notas/todo.txt; echo $? > respuesta', 'grep marmota notas/todo.txt; echo $? > respuesta']],
          need: ['grep', ['$?', /\$\?/]],
          check: (v) => ans(v) === '1' },
        { lv: 10, t: ['Solo si lo anterior funciona', 'Only if the previous one works'], tag: '&& · ||',
          why: ['`A && B` ejecuta B solo si A ha salido bien; `A || B`, solo si ha fallado. Es la forma más corta de encadenar pasos que dependen uno de otro.', '`A && B` runs B only if A succeeded; `A || B`, only if it failed. It is the shortest way to chain steps that depend on each other.'],
          goal: ['En una sola línea: crea la carpeta seguro y, solo si se ha creado bien, crea dentro el archivo ok.txt.', 'In a single line: create the folder seguro and, only if that worked, create the file ok.txt inside it.'],
          hints: [['Une las dos órdenes con &&.', 'Join the two commands with &&.'], ['mkdir seguro && touch seguro/ok.txt', 'mkdir seguro && touch seguro/ok.txt']],
          need: ['mkdir', ['&&', /&&/]],
          check: (v) => has(v, 'seguro/ok.txt') },
        { lv: 10, t: ['Una orden dentro de otra', 'One command inside another'], tag: '$( )',
          why: ['`$(orden)` se sustituye por lo que imprime esa orden. Sirve para construir nombres de archivo con la fecha, guardar resultados en variables o pasar la salida de una orden como argumento de otra.', '`$(command)` is replaced by what that command prints. Use it to build file names with the date, store results in variables or pass one command\'s output as another\'s argument.'],
          goal: ['Crea en ~/ctf un archivo llamado copia-AAAA.txt, donde AAAA es el año que devuelve date +%Y. No escribas el año a mano.', 'Create in ~/ctf a file called copia-YYYY.txt, where YYYY is the year date +%Y returns. Do not type the year by hand.'],
          hints: [['date +%Y imprime el año.', 'date +%Y prints the year.'], ['touch copia-$(date +%Y).txt', 'touch copia-$(date +%Y).txt']],
          need: ['date', ['$( )', /\$\(|`/]], probe: 'date +%Y',
          check: (v) => probe(v) !== '' && has(v, 'copia-' + probe(v) + '.txt') },

        // ---------- Nivel 11: texto avanzado ----------
        { lv: 11, t: ['Sin comentarios', 'No comment'], tag: 'grep -v',
          why: ['Los archivos de configuración suelen ir llenos de comentarios y líneas en blanco. `grep -v` se queda con lo que NO coincide, y con `-e` puedes dar varios patrones.', 'Configuration files are usually full of comments and blank lines. `grep -v` keeps what does NOT match, and `-e` lets you give several patterns.'],
          goal: ['Guarda en ~/ctf/limpio.conf solo las líneas de servidor/app.conf que tienen un ajuste: ni comentarios (empiezan por #) ni líneas vacías.', 'Save to ~/ctf/limpio.conf only the lines of servidor/app.conf holding a setting: no comments (starting with #) and no empty lines.'],
          hints: [['grep -v "^#" quita los comentarios. Las líneas vacías coinciden con ^$.', 'grep -v "^#" drops the comments. Empty lines match ^$.'], ['grep -v -e "^#" -e "^$" servidor/app.conf > limpio.conf', 'grep -v -e "^#" -e "^$" servidor/app.conf > limpio.conf']],
          need: ['grep'],
          check: (v) => { const want = lines(v, 'servidor/app.conf').filter((l) => l.trim() && !l.startsWith('#')); return want.length > 0 && same(lines(v, 'limpio.conf'), want); } },
        { lv: 11, t: ['Solo ese tramo', 'Just that stretch'], tag: 'sed -n',
          why: ['`sed -n \'5,8p\'` imprime solo las líneas de la 5 a la 8. Es la forma rápida de sacar un tramo de un archivo enorme sin abrirlo.', '`sed -n \'5,8p\'` prints only lines 5 to 8. It is the quick way to pull a stretch out of a huge file without opening it.'],
          goal: ['Guarda en ~/ctf/tramo.txt las líneas 5 a 8 de acceso.log, las cuatro, tal cual.', 'Save to ~/ctf/tramo.txt lines 5 to 8 of acceso.log, all four, as they are.'],
          hints: [['-n hace que sed no imprima nada salvo lo que le pidas con p.', '-n makes sed print nothing except what you ask for with p.'], ['sed -n \'5,8p\' acceso.log > tramo.txt', 'sed -n \'5,8p\' acceso.log > tramo.txt']],
          need: ['sed'],
          check: (v) => { const want = lines(v, 'acceso.log').slice(4, 8); return want.length === 4 && same(lines(v, 'tramo.txt'), want); } },
        { lv: 11, t: ['Sumar solo lo que toca', 'Add up only what counts'], tag: 'awk -F · condición',
          why: ['awk puede filtrar y calcular a la vez: `$2 == "x" { s += $3 }` suma la tercera columna solo en las filas cuya segunda columna es x. Con `-F,` las columnas se separan por comas.', 'awk can filter and compute at once: `$2 == "x" { s += $3 }` adds the third column only on rows whose second column is x. With `-F,` columns are split on commas.'],
          goal: ['servidor/ventas.csv tiene fecha, producto, unidades y precio. ¿Cuántas unidades de teclado se han vendido en total? ' + R[0], 'servidor/ventas.csv holds date, product, units and price. How many units of teclado were sold in total? ' + R[1]],
          hints: [['awk -F, \'$2 == "teclado"\' servidor/ventas.csv enseña solo esas filas.', 'awk -F, \'$2 == "teclado"\' servidor/ventas.csv shows only those rows.'], ['awk -F, \'$2 == "teclado" { s += $3 } END { print s }\' servidor/ventas.csv', 'awk -F, \'$2 == "teclado" { s += $3 } END { print s }\' servidor/ventas.csv']],
          need: ['awk'],
          check: (v) => ans(v) === String(sales(v).filter((s) => s.producto === 'teclado').reduce((a, s) => a + s.unidades, 0)) },
        { lv: 11, t: ['Columnas que se multiplican', 'Columns that multiply'], tag: 'awk · NR',
          why: ['awk también crea columnas nuevas operando con las que hay. `NR` es el número de línea: `NR > 1` se salta la cabecera.', 'awk also builds new columns by computing on the existing ones. `NR` is the line number: `NR > 1` skips the header.'],
          goal: ['Guarda en ~/ctf/ingresos.txt una línea por cada venta de servidor/ventas.csv con el producto y su importe (unidades × precio), separados por un espacio, en el mismo orden y sin la cabecera. La primera sería: teclado 75', 'Save to ~/ctf/ingresos.txt one line per sale in servidor/ventas.csv with the product and its amount (units × price), separated by a space, in the same order and without the header. The first would be: teclado 75'],
          hints: [['print $2, $3 * $4 imprime el producto y el importe.', 'print $2, $3 * $4 prints the product and the amount.'], ['awk -F, \'NR > 1 { print $2, $3 * $4 }\' servidor/ventas.csv > ingresos.txt', 'awk -F, \'NR > 1 { print $2, $3 * $4 }\' servidor/ventas.csv > ingresos.txt']],
          need: ['awk'],
          check: (v) => { const want = sales(v).map((s) => s.producto + ' ' + (s.unidades * s.precio)); return want.length > 0 && same(lines(v, 'ingresos.txt').map((l) => l.replace(/\s+/g, ' ')), want); } },
        { lv: 11, t: ['Los que están en las dos listas', 'The ones on both lists'], tag: 'grep -Fxf · sort',
          why: ['Comparar dos listas es el pan de cada día: qué equipos están en el inventario y también en la lista de vulnerables. `grep -Fxf lista` se queda con las líneas que aparecen, enteras, en otra lista. Donde está instalado, `comm -12` hace lo mismo con dos archivos ordenados.', 'Comparing two lists is daily bread: which machines are in the inventory and also on the vulnerable list. `grep -Fxf list` keeps the lines appearing, whole, in another list. Where installed, `comm -12` does the same with two sorted files.'],
          goal: ['lista_a.txt y lista_b.txt tienen nombres de equipos. Guarda en ~/ctf/ambos.txt los que aparecen en las dos, ordenados alfabéticamente, uno por línea.', 'lista_a.txt and lista_b.txt hold machine names. Save to ~/ctf/ambos.txt the ones appearing in both, sorted alphabetically, one per line.'],
          hints: [['grep -Fxf lista_a.txt lista_b.txt saca las líneas de la segunda que están enteras en la primera.', 'grep -Fxf lista_a.txt lista_b.txt outputs the lines of the second that appear whole in the first.'], ['grep -Fxf lista_a.txt lista_b.txt | sort > ambos.txt', 'grep -Fxf lista_a.txt lista_b.txt | sort > ambos.txt']],
          need: ['sort'],
          check: (v) => { const b = new Set(lines(v, 'lista_b.txt').map((l) => l.trim())); const want = lines(v, 'lista_a.txt').map((l) => l.trim()).filter((l) => l && b.has(l)).sort(); return want.length > 0 && same(lines(v, 'ambos.txt'), want); } },

        // ---------- Nivel 12: investigar un servidor web ----------
        { lv: 12, t: ['Páginas que no existen', 'Pages that do not exist'], tag: 'awk · wc -l',
          why: ['Cada línea de un registro web trae el código de respuesta: 200 es correcto, 404 «no existe», 500 error del servidor. Muchos 404 seguidos suelen ser alguien buscando a ciegas.', 'Each line of a web log carries the response code: 200 is fine, 404 "not found", 500 a server error. Many 404s in a row usually mean someone probing blindly.'],
          goal: ['servidor/web.log es el registro de un servidor web. El código de respuesta es el campo 9 de cada línea. ¿Cuántas peticiones terminaron en 404? ' + R[0], 'servidor/web.log is a web server log. The response code is field 9 of each line. How many requests ended in 404? ' + R[1]],
          hints: [['awk \'$9 == 404\' servidor/web.log enseña esas líneas.', 'awk \'$9 == 404\' servidor/web.log shows those lines.'], ['awk \'$9 == 404\' servidor/web.log | wc -l', 'awk \'$9 == 404\' servidor/web.log | wc -l']],
          need: [['awk o grep', /\b(awk|grep)\b/]],
          check: (v) => ans(v) === String(web(v).filter((r) => r.status === 404).length) },
        { lv: 12, t: ['El visitante más insistente', 'The most persistent visitor'], tag: 'sort · uniq -c',
          why: ['La primera columna del registro es la IP del cliente. Contar peticiones por IP es lo primero que se mira para ver quién carga el servidor.', 'The first column of the log is the client IP. Counting requests per IP is the first thing to check to see who is loading the server.'],
          goal: ['¿Qué IP ha hecho más peticiones en servidor/web.log? ' + R[0], 'Which IP made the most requests in servidor/web.log? ' + R[1]],
          hints: [['awk \'{print $1}\' saca la columna de IPs.', 'awk \'{print $1}\' pulls out the IP column.'], ['awk \'{print $1}\' servidor/web.log | sort | uniq -c | sort -rn | head -1', 'awk \'{print $1}\' servidor/web.log | sort | uniq -c | sort -rn | head -1']],
          need: [['una tubería (|)', /\|/]],
          check: (v) => { const top = webByIp(v)[0]; return !!top && ans(v).split(/\s+/).pop() === top[0]; } },
        { lv: 12, t: ['¿Qué estaban buscando?', 'What were they looking for?'], tag: 'awk · sort -u',
          why: ['Las rutas que dan 404 cuentan qué buscaba el visitante: copias de seguridad, paneles de administración, archivos de configuración… Es reconocimiento, el primer paso de un ataque.', 'The paths returning 404 tell what the visitor was after: backups, admin panels, configuration files… That is reconnaissance, the first step of an attack.'],
          goal: ['Guarda en ~/ctf/rutas404.txt las rutas (campo 7) de las peticiones que dieron 404, sin repetir y ordenadas, una por línea.', 'Save to ~/ctf/rutas404.txt the paths (field 7) of the requests that returned 404, without repeats and sorted, one per line.'],
          hints: [['awk \'$9 == 404 {print $7}\' saca las rutas.', 'awk \'$9 == 404 {print $7}\' pulls out the paths.'], ['awk \'$9 == 404 {print $7}\' servidor/web.log | sort -u > rutas404.txt', 'awk \'$9 == 404 {print $7}\' servidor/web.log | sort -u > rutas404.txt']],
          need: ['sort'],
          check: (v) => { const want = [...new Set(web(v).filter((r) => r.status === 404).map((r) => r.path))]; const got = lines(v, 'rutas404.txt').map((l) => l.trim()).filter(Boolean); return want.length > 0 && got.length === want.length && same([...got].sort(), [...want].sort()) && same(got, [...new Set(got)]); } },
        { lv: 12, t: ['¿Cuánto se ha servido?', 'How much was served?'], tag: 'awk · suma',
          why: ['El campo 10 del registro son los bytes enviados. Sumarlos sirve para medir tráfico y también para detectar una fuga de datos: alguien descargando mucho más de lo normal.', 'Field 10 of the log is the bytes sent. Adding them measures traffic and also reveals a data leak: someone downloading far more than usual.'],
          goal: ['¿Cuántos bytes en total se enviaron en las peticiones con código 200 de servidor/web.log? ' + R[0], 'How many bytes in total were sent in the requests with code 200 in servidor/web.log? ' + R[1]],
          hints: [['Filtra con $9 == 200 y suma $10.', 'Filter with $9 == 200 and add up $10.'], ['awk \'$9 == 200 { s += $10 } END { print s }\' servidor/web.log', 'awk \'$9 == 200 { s += $10 } END { print s }\' servidor/web.log']],
          need: ['awk'],
          check: (v) => ans(v) === String(web(v).filter((r) => r.status === 200).reduce((a, r) => a + r.bytes, 0)) },
        { lv: 12, t: ['La herramienta que se delata', 'The tool that gives itself away'], tag: 'grep · todo junto',
          why: ['El último campo del registro es el agente de usuario: el programa que hizo la petición. Las herramientas de ataque automáticas suelen anunciarse ahí con su nombre, y eso las hace fáciles de cazar.', 'The last field of the log is the user agent: the program that made the request. Automated attack tools often announce themselves there by name, which makes them easy to catch.'],
          goal: ['Una IP ha lanzado una herramienta automática contra el servidor: su agente de usuario no es un navegador. Escribe en ~/ctf/escaner.txt una línea con esa IP y cuántas peticiones hizo, separadas por un espacio. Formato: 10.0.0.1 12', 'One IP ran an automated tool against the server: its user agent is not a browser. Write to ~/ctf/escaner.txt one line with that IP and how many requests it made, separated by a space. Format: 10.0.0.1 12'],
          hints: [['grep -v Mozilla servidor/web.log enseña las peticiones que no vienen de un navegador.', 'grep -v Mozilla servidor/web.log shows the requests not coming from a browser.'], ['Cuenta por IP como antes y dale la vuelta con awk \'{print $2, $1}\'.', 'Count per IP as before and flip it with awk \'{print $2, $1}\'.'], ['grep -v Mozilla servidor/web.log | awk \'{print $1}\' | sort | uniq -c | awk \'{print $2, $1}\' > escaner.txt', 'grep -v Mozilla servidor/web.log | awk \'{print $1}\' | sort | uniq -c | awk \'{print $2, $1}\' > escaner.txt']],
          need: [['una tubería (|)', /\|/]],
          check: (v) => { const bad = web(v).filter((r) => !/Mozilla/.test(r.ua)); const ip = bad[0] && bad[0].ip; return !!ip && text(v, 'escaner.txt').replace(/\s+/g, ' ') === ip + ' ' + bad.filter((r) => r.ip === ip).length; } }
    ];

    // ---------- Publicación ----------
    const perLevel = {};
    const lessons = MISSIONS.map((m, i) => {
        perLevel[m.lv] = (perLevel[m.lv] || 0) + 1;
        const code = 'LM-' + m.lv + '.' + perLevel[m.lv];
        return {
            lv: m.lv,
            id: 'linM' + String(i + 1).padStart(2, '0'),
            code,
            name: { es: m.t[0], en: m.t[1] },
            meta: m.tag,
            theory: { es: m.why[0], en: m.why[1] },
            directives: { es: '', en: '' },
            objective: { es: m.goal[0], en: m.goal[1] },
            steps: { es: m.hints.map((h) => h[0]), en: m.hints.map((h) => h[1]) },
            mission: m
        };
    });

    const reg = window.BXF_LESSONS;
    if (reg) {
        const cmdRule = (name) => [name, new RegExp('(^|[\\s;|&(`])' + name + '(\\s|$|[;|&)`])', 'm')];
        lessons.forEach((l) => {
            reg.db[l.code] = {
                title: l.name.es,
                hint: l.mission.goal[0],
                hintEn: l.mission.goal[1],
                probe: l.mission.probe || '',
                validator: l.mission.check
            };
            reg.key[l.code] = (l.mission.need || []).map((n) => (typeof n === 'string' ? cmdRule(n) : n));
        });
    }

    window.BXF_LINUX_TRACK = {
        lessons,
        map: Object.fromEntries(lessons.map((l) => [l.id, l.code])),
        levels: {
            es: Object.fromEntries(LEVELS.map((l) => [String(l.n), l.es])),
            en: Object.fromEntries(LEVELS.map((l) => [String(l.n), l.en]))
        }
    };
})();
