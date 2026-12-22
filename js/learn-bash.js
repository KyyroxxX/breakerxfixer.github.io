/*
 * Ruta de Bash de Learn: 60 misiones en 12 niveles.
 *
 * Las misiones se identifican por su posición (bash101, bash102…): las
 * nuevas se añaden SIEMPRE al final, en niveles nuevos, para no descolocar
 * el progreso ya guardado.
 *
 * En cada misión se escribe un script en el editor. Al enviarlo se guarda
 * como ~/ctf/script.sh en el Linux real y se ejecuta con varios casos de
 * prueba; la misión se supera cuando todos dan la salida esperada y el
 * código usa lo que el ejercicio enseña. Si un caso falla, se dice cuál, qué
 * se esperaba y qué salió.
 *
 *   t      título [es, en]
 *   tag    idea principal
 *   why    por qué importa [es, en]
 *   goal   qué tiene que hacer el script [es, en]
 *   hints  pistas, de menos a más explícitas [[es, en], …]
 *   need   construcciones obligatorias en el código: [nombre, patrón]
 *   tests  casos: { args, stdin, out, code, err } — `out` es el texto esperado
 *          por la salida estándar, o una función que lo calcula a partir del
 *          escenario; `code` el código de salida; `err` la salida de errores
 *   after  (opcional) comprobación extra sobre los archivos, tras los casos
 *
 * Publica la ruta en window.BXF_BASH_TRACK y registra las comprobaciones en
 * window.BXF_LESSONS.
 */
(function () {
    const C = '/home/entity/ctf/';
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const lines = (v, f) => v[C + f] || [];
    const text = (v, f) => lines(v, f).join('\n');
    const has = (v, f) => Object.prototype.hasOwnProperty.call(v, C + f);
    // Compara sin distinguir espacios sobrantes ni líneas vacías al final.
    const norm = (s) => String(s == null ? '' : s).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').trim();

    const failedLines = (v) => lines(v, 'acceso.log').filter((l) => l.includes('Failed'));
    const topIp = (v) => {
        const c = {};
        failedLines(v).forEach((l) => { const m = l.match(/from (\S+)/); if (m) c[m[1]] = (c[m[1]] || 0) + 1; });
        const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
        return top ? top[0] + ' ' + top[1] : '';
    };
    const names = (v) => lines(v, 'usuarios.csv').slice(1).filter(Boolean).map((l) => l.split(',')[1]);
    const byRole = (v, rol) => lines(v, 'usuarios.csv').slice(1).filter(Boolean).map((l) => l.split(',')).filter((c) => c[2] === rol).map((c) => c[1]);
    const web = (v) => lines(v, 'servidor/web.log').map((l) => {
        const m = l.match(/^(\S+) \S+ \S+ \[[^\]]+\] "\S+ (\S+) [^"]*" (\d{3}) (\d+)/);
        return m ? { ip: m[1], path: m[2], status: Number(m[3]), bytes: Number(m[4]) } : null;
    }).filter(Boolean);
    const topWeb = (v, n) => {
        const c = {};
        web(v).forEach((r) => { c[r.ip] = (c[r.ip] || 0) + 1; });
        return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0] + ' ' + e[1]).join('\n');
    };
    // Recuento de intentos fallidos por lo que capture el patrón (usuario o IP).
    const failedBy = (v, re) => {
        const c = {};
        failedLines(v).forEach((l) => { const m = l.match(re); if (m) c[m[1]] = (c[m[1]] || 0) + 1; });
        return Object.entries(c);
    };
    const suspects = (v, n) => failedBy(v, /from (\S+)/).filter((e) => e[1] >= n).map((e) => e[0]).sort().join('\n');

    // Patrones que se repiten en `need`.
    const N = {
        echo: ['echo o printf', /\b(echo|printf)\b/],
        variable: ['una variable', /\b[A-Za-z_]\w*=/],
        arg1: ['el primer argumento ($1)', /\$\{?1\b/],
        read: ['read', /\bread\b/],
        arith: ['$(( … ))', /\$\(\(|\(\(/],
        iff: ['if … then … fi', /\bif\b[\s\S]*\bthen\b[\s\S]*\bfi\b/],
        elif: ['elif', /\belif\b/],
        cas: ['case … esac', /\bcase\b[\s\S]*\besac\b/],
        forr: ['un bucle for', /\bfor\b[\s\S]*\bdo\b[\s\S]*\bdone\b/],
        whil: ['un bucle while', /\b(while|until)\b[\s\S]*\bdo\b[\s\S]*\bdone\b/],
        loop: ['un bucle (for o while)', /\b(for|while|until)\b[\s\S]*\bdo\b[\s\S]*\bdone\b/],
        func: ['una función', /\bfunction\s+\w+|\b\w+\s*\(\)\s*\{/],
        array: ['un array', /\b\w+=\(|declare\s+-[aA]|\$\{#?\w+\[/],
        assoc: ['un array asociativo (declare -A)', /declare\s+-A/],
        allargs: ['"$@"', /\$[@*]|\$\{[@*]\}/],
        argc: ['$#', /\$#/],
        fileTest: ['una comprobación de archivo (-e o -f)', /-[ef]\s/],
        whileRead: ['while read', /\bwhile\b[\s\S]*\bread\b/],
        exit: ['exit', /\bexit\b/],
        strict: ['set -euo pipefail', /set\s+-\w*e\w*/],
        trap: ['trap', /\btrap\b/],
        stderr: ['>&2', />&2|1>&2/],
        len: ['${#variable}', /\$\{#\w+\}/]
    };

    const LEVELS = [
        { n: 1, es: 'Primeros scripts', en: 'First scripts' },
        { n: 2, es: 'Decisiones', en: 'Decisions' },
        { n: 3, es: 'Bucles', en: 'Loops' },
        { n: 4, es: 'Funciones', en: 'Functions' },
        { n: 5, es: 'Cadenas de texto', en: 'Strings' },
        { n: 6, es: 'Listas y arrays', en: 'Lists and arrays' },
        { n: 7, es: 'Archivos y registros', en: 'Files and logs' },
        { n: 8, es: 'Scripts robustos', en: 'Robust scripts' },
        { n: 9, es: 'Mini-proyectos', en: 'Mini projects' },
        { n: 10, es: 'Validar y transformar texto', en: 'Validating and transforming text' },
        { n: 11, es: 'Herramientas de administración', en: 'Admin tools' },
        { n: 12, es: 'Seguridad y automatización', en: 'Security and automation' }
    ];

    const MISSIONS = [
        // ---------- Nivel 1 ----------
        { lv: 1, t: ['Hola, mundo', 'Hello, world'], tag: 'echo',
          why: ['Un script es un archivo con órdenes que Bash ejecuta de arriba abajo. La primera línea, #!/bin/bash, dice quién lo interpreta.', 'A script is a file of commands Bash runs top to bottom. The first line, #!/bin/bash, says who interprets it.'],
          goal: ['Escribe un script que imprima exactamente: Hola, mundo', 'Write a script that prints exactly: Hola, mundo'],
          hints: [['echo imprime texto.', 'echo prints text.'], ['echo "Hola, mundo"', 'echo "Hola, mundo"']],
          need: [N.echo], tests: [{ out: 'Hola, mundo' }] },
        { lv: 1, t: ['Guardar en una variable', 'Store it in a variable'], tag: 'VAR=valor',
          why: ['Una variable guarda un dato para usarlo después. Se asigna sin espacios alrededor del = y se lee con $ delante.', 'A variable keeps a value for later. Assign with no spaces around = and read it with a leading $.'],
          goal: ['Guarda el nombre Ada en una variable llamada NOMBRE y úsala para imprimir: Hola, Ada', 'Store the name Ada in a variable called NOMBRE and use it to print: Hola, Ada'],
          hints: [['NOMBRE="Ada"', 'NOMBRE="Ada"'], ['echo "Hola, $NOMBRE"', 'echo "Hola, $NOMBRE"']],
          need: [['NOMBRE=', /\bNOMBRE=/], ['$NOMBRE', /\$\{?NOMBRE\b/]], tests: [{ out: 'Hola, Ada' }] },
        { lv: 1, t: ['Saludar a quien te digan', 'Greet whoever you are told'], tag: '$1',
          why: ['Lo que escribes después del nombre del script son sus argumentos: $1 es el primero, $2 el segundo… Así un mismo script sirve para muchos casos.', 'What you type after the script name are its arguments: $1 is the first, $2 the second… That makes one script fit many cases.'],
          goal: ['El script recibe un nombre como argumento e imprime: Hola, NOMBRE', 'The script receives a name as argument and prints: Hola, NAME'],
          hints: [['El primer argumento está en $1.', 'The first argument is in $1.'], ['echo "Hola, $1"', 'echo "Hola, $1"']],
          need: [N.arg1], tests: [{ args: 'Linus', out: 'Hola, Linus' }, { args: 'Grace', out: 'Hola, Grace' }] },
        { lv: 1, t: ['Preguntar y escuchar', 'Ask and listen'], tag: 'read',
          why: ['`read` detiene el script y espera a que alguien escriba. Lo tecleado queda en la variable que le indiques.', '`read` pauses the script and waits for input. What is typed lands in the variable you name.'],
          goal: ['Lee un nombre de la entrada e imprime: Encantado, NOMBRE', 'Read a name from input and print: Encantado, NAME'],
          hints: [['read nombre', 'read nombre'], ['echo "Encantado, $nombre"', 'echo "Encantado, $nombre"']],
          need: [N.read], tests: [{ stdin: 'Marta', out: 'Encantado, Marta' }, { stdin: 'Pedro', out: 'Encantado, Pedro' }] },
        { lv: 1, t: ['La primera cuenta', 'The first sum'], tag: '$(( ))',
          why: ['Bash trata todo como texto salvo dentro de $(( )), donde hace cuentas con enteros: suma, resta, multiplica, divide y saca el resto (%).', 'Bash treats everything as text except inside $(( )), where it does integer maths: add, subtract, multiply, divide and remainder (%).'],
          goal: ['El script recibe dos números e imprime su suma.', 'The script receives two numbers and prints their sum.'],
          hints: [['Los números llegan en $1 y $2.', 'The numbers arrive in $1 and $2.'], ['echo $(( $1 + $2 ))', 'echo $(( $1 + $2 ))']],
          need: [N.arith], tests: [{ args: '7 5', out: '12' }, { args: '20 22', out: '42' }, { args: '-3 3', out: '0' }] },

        // ---------- Nivel 2 ----------
        { lv: 2, t: ['¿Par o impar?', 'Odd or even?'], tag: 'if',
          why: ['`if` ejecuta un bloque solo si se cumple una condición. Para números, (( )) permite comparar como en matemáticas.', '`if` runs a block only when a condition holds. For numbers, (( )) lets you compare as in maths.'],
          goal: ['Recibe un número e imprime par o impar.', 'Take a number and print par (even) or impar (odd).'],
          hints: [['El resto de dividir entre 2 es $(( n % 2 )).', 'The remainder of dividing by 2 is $(( n % 2 )).'], ['if (( $1 % 2 == 0 )); then echo par; else echo impar; fi', 'if (( $1 % 2 == 0 )); then echo par; else echo impar; fi']],
          need: [N.iff], tests: [{ args: '4', out: 'par' }, { args: '7', out: 'impar' }, { args: '0', out: 'par' }] },
        { lv: 2, t: ['El mayor de dos', 'The larger of two'], tag: '-gt',
          why: ['Dentro de [ ] los números se comparan con -gt (mayor), -lt (menor), -eq (igual). Con > compararías texto, y "9" sería mayor que "10".', 'Inside [ ] numbers compare with -gt (greater), -lt (less), -eq (equal). With > you would compare text, and "9" would beat "10".'],
          goal: ['Recibe dos números e imprime el mayor. Si son iguales, imprime ese número.', 'Take two numbers and print the larger. If equal, print that number.'],
          hints: [['if [ "$1" -gt "$2" ]', 'if [ "$1" -gt "$2" ]'], ['En el else imprime $2.', 'In the else branch print $2.']],
          need: [N.iff], tests: [{ args: '3 9', out: '9' }, { args: '10 2', out: '10' }, { args: '5 5', out: '5' }] },
        { lv: 2, t: ['¿Está el archivo?', 'Is the file there?'], tag: '-e · -f',
          why: ['Antes de leer un archivo conviene comprobar que existe: [ -e ruta ] es cierto si existe y [ -f ruta ] si además es un archivo normal.', 'Before reading a file, check it exists: [ -e path ] is true if it exists and [ -f path ] if it is also a regular file.'],
          goal: ['Recibe una ruta e imprime existe o no existe.', 'Take a path and print existe or no existe.'],
          hints: [['if [ -e "$1" ]', 'if [ -e "$1" ]']],
          need: [N.iff, N.fileTest], tests: [{ args: 'app.conf', out: 'existe' }, { args: 'no-esta.txt', out: 'no existe' }] },
        { lv: 2, t: ['Poner la nota', 'Grade it'], tag: 'elif',
          why: ['Cuando hay más de dos caminos, `elif` encadena condiciones: se queda con la primera que se cumple y salta las demás.', 'With more than two paths, `elif` chains conditions: it takes the first that holds and skips the rest.'],
          goal: ['Recibe una nota de 0 a 10 e imprime: suspenso (menos de 5), aprobado (5 o 6), notable (7 u 8) o sobresaliente (9 o 10).', 'Take a mark from 0 to 10 and print: suspenso (under 5), aprobado (5 or 6), notable (7 or 8) or sobresaliente (9 or 10).'],
          hints: [['Empieza por el caso más bajo: if [ "$1" -lt 5 ]', 'Start with the lowest case: if [ "$1" -lt 5 ]'], ['Sigue con elif [ "$1" -lt 7 ], y así.', 'Continue with elif [ "$1" -lt 7 ], and so on.']],
          need: [N.iff, N.elif], tests: [{ args: '3', out: 'suspenso' }, { args: '5', out: 'aprobado' }, { args: '8', out: 'notable' }, { args: '10', out: 'sobresaliente' }] },
        { lv: 2, t: ['Un mando con tres botones', 'A remote with three buttons'], tag: 'case',
          why: ['`case` compara un valor con varios patrones. Es lo que usan los scripts de servicio para responder a start, stop o status.', '`case` matches a value against several patterns. It is what service scripts use to answer start, stop or status.'],
          goal: ['Recibe una orden: con start imprime arrancando, con stop imprime parando y con status imprime activo. Con cualquier otra cosa: uso: start|stop|status', 'Take a command: for start print arrancando, for stop print parando and for status print activo. For anything else: uso: start|stop|status'],
          hints: [['case "$1" in start) echo arrancando ;; …', 'case "$1" in start) echo arrancando ;; …'], ['El caso *) recoge todo lo demás.', 'The *) case catches everything else.']],
          need: [N.cas], tests: [{ args: 'start', out: 'arrancando' }, { args: 'stop', out: 'parando' }, { args: 'status', out: 'activo' }, { args: 'reiniciar', out: 'uso: start|stop|status' }] },

        // ---------- Nivel 3 ----------
        { lv: 3, t: ['Contar hasta N', 'Count to N'], tag: 'for',
          why: ['Un bucle repite órdenes. `for` recorre una lista o, con la forma (( i=1; i<=n; i++ )), cuenta como en otros lenguajes.', 'A loop repeats commands. `for` walks a list or, with (( i=1; i<=n; i++ )), counts as in other languages.'],
          goal: ['Recibe un número N e imprime los números del 1 al N, uno por línea.', 'Take a number N and print the numbers from 1 to N, one per line.'],
          hints: [['for (( i=1; i<=$1; i++ )); do … done', 'for (( i=1; i<=$1; i++ )); do … done'], ['También vale: for i in $(seq 1 "$1")', 'Also fine: for i in $(seq 1 "$1")']],
          need: [N.forr], tests: [{ args: '5', out: '1\n2\n3\n4\n5' }, { args: '1', out: '1' }] },
        { lv: 3, t: ['Sumar del 1 al N', 'Sum 1 to N'], tag: 'acumular',
          why: ['Muchos bucles llevan la cuenta en una variable que va creciendo: es el patrón acumulador, y sirve igual para sumar que para contar errores.', 'Many loops keep a running total in a variable: the accumulator pattern, good for summing or counting errors alike.'],
          goal: ['Recibe N e imprime la suma de todos los números del 1 al N.', 'Take N and print the sum of all numbers from 1 to N.'],
          hints: [['Empieza con suma=0 antes del bucle.', 'Start with suma=0 before the loop.'], ['Dentro: suma=$(( suma + i ))', 'Inside: suma=$(( suma + i ))']],
          need: [N.loop, N.arith], tests: [{ args: '100', out: '5050' }, { args: '10', out: '55' }, { args: '1', out: '1' }] },
        { lv: 3, t: ['Cuenta atrás', 'Countdown'], tag: 'while',
          why: ['`while` repite mientras la condición sea cierta. Es el bucle para cuando no sabes de antemano cuántas vueltas darás.', '`while` repeats while the condition holds. It is the loop for when you do not know the number of rounds beforehand.'],
          goal: ['Recibe N e imprime la cuenta atrás desde N hasta 1, uno por línea, y al final: despegue', 'Take N and print the countdown from N to 1, one per line, and finally: despegue'],
          hints: [['n=$1; while [ "$n" -gt 0 ]; do …', 'n=$1; while [ "$n" -gt 0 ]; do …'], ['No olvides restar: n=$(( n - 1 ))', 'Do not forget to subtract: n=$(( n - 1 ))']],
          need: [N.whil], tests: [{ args: '3', out: '3\n2\n1\ndespegue' }, { args: '1', out: '1\ndespegue' }] },
        { lv: 3, t: ['La tabla de multiplicar', 'Times table'], tag: 'for + cuentas',
          why: ['Combinar un bucle con una cuenta y un texto con formato es el día a día de cualquier script que genera un informe.', 'Mixing a loop, a calculation and formatted text is the daily bread of any report-making script.'],
          goal: ['Recibe un número e imprime su tabla del 1 al 10 con este formato: 7 x 1 = 7', 'Take a number and print its table from 1 to 10 in this format: 7 x 1 = 7'],
          hints: [['echo "$1 x $i = $(( $1 * i ))"', 'echo "$1 x $i = $(( $1 * i ))"']],
          need: [N.loop], tests: [{ args: '7', out: Array.from({ length: 10 }, (_, i) => '7 x ' + (i + 1) + ' = ' + 7 * (i + 1)).join('\n') }, { args: '3', out: Array.from({ length: 10 }, (_, i) => '3 x ' + (i + 1) + ' = ' + 3 * (i + 1)).join('\n') }] },
        { lv: 3, t: ['Pasar lista a los archivos', 'Roll call for files'], tag: 'for f in *',
          why: ['Con un comodín, `for` recorre archivos: for f in notas/*.txt da una vuelta por cada uno. Así se procesan carpetas enteras.', 'With a wildcard, `for` walks files: for f in notas/*.txt loops once per file. That is how whole folders get processed.'],
          goal: ['Imprime, uno por línea, el nombre de cada archivo .txt de la carpeta notas (solo el nombre, sin la carpeta).', 'Print, one per line, the name of each .txt file in the notas folder (name only, without the folder).'],
          hints: [['for f in notas/*.txt; do …', 'for f in notas/*.txt; do …'], ['basename "$f" quita la carpeta.', 'basename "$f" strips the folder.']],
          need: [N.forr], tests: [{ out: (v) => Object.keys(v).filter((k) => k.startsWith(C + 'notas/') && k.endsWith('.txt')).map((k) => k.split('/').pop()).sort().join('\n') }] },

        // ---------- Nivel 4 ----------
        { lv: 4, t: ['Tu primera función', 'Your first function'], tag: 'función',
          why: ['Una función es un trozo de script con nombre: lo escribes una vez y lo llamas las veces que quieras. Dentro, $1 es su primer argumento, no el del script.', 'A function is a named piece of script: write it once, call it as often as you like. Inside, $1 is its first argument, not the script\'s.'],
          goal: ['Define una función saludar que reciba un nombre e imprima Hola, NOMBRE. Llámala dos veces: con Ana y con Luis.', 'Define a function saludar that takes a name and prints Hola, NAME. Call it twice: with Ana and with Luis.'],
          hints: [['saludar() { echo "Hola, $1"; }', 'saludar() { echo "Hola, $1"; }'], ['Se llama como una orden: saludar Ana', 'Call it like a command: saludar Ana']],
          need: [N.func], tests: [{ out: 'Hola, Ana\nHola, Luis' }] },
        { lv: 4, t: ['Una función que calcula', 'A function that computes'], tag: 'echo + $( )',
          why: ['En Bash una función devuelve datos imprimiéndolos; quien la llama los recoge con $( ). El `return` es solo para el código de éxito o fallo.', 'In Bash a function returns data by printing it; the caller collects it with $( ). `return` is only for the success or failure code.'],
          goal: ['Define una función doble que imprima el doble del número que recibe. El script recibe un número e imprime su doble usando la función.', 'Define a function doble that prints twice the number it receives. The script takes a number and prints its double using the function.'],
          hints: [['doble() { echo $(( $1 * 2 )); }', 'doble() { echo $(( $1 * 2 )); }'], ['doble "$1"', 'doble "$1"']],
          need: [N.func], tests: [{ args: '21', out: '42' }, { args: '5', out: '10' }] },
        { lv: 4, t: ['Solo los pares', 'Evens only'], tag: 'función + bucle',
          why: ['Las funciones brillan cuando un bucle las llama una y otra vez: el bucle decide cuándo y la función sabe cómo.', 'Functions shine when a loop calls them again and again: the loop decides when, the function knows how.'],
          goal: ['Recibe N e imprime los números pares entre 1 y N, uno por línea. Usa una función es_par para decidir.', 'Take N and print the even numbers between 1 and N, one per line. Use a function es_par to decide.'],
          hints: [['es_par() { (( $1 % 2 == 0 )); }', 'es_par() { (( $1 % 2 == 0 )); }'], ['if es_par "$i"; then echo "$i"; fi', 'if es_par "$i"; then echo "$i"; fi']],
          need: [N.func, N.loop], tests: [{ args: '10', out: '2\n4\n6\n8\n10' }, { args: '5', out: '2\n4' }] },
        { lv: 4, t: ['Factorial', 'Factorial'], tag: 'acumular multiplicando',
          why: ['El factorial de 5 es 5·4·3·2·1. Es el acumulador de antes, pero multiplicando y empezando en 1.', 'The factorial of 5 is 5·4·3·2·1. Same accumulator as before, but multiplying and starting at 1.'],
          goal: ['Recibe N e imprime su factorial. El factorial de 0 es 1.', 'Take N and print its factorial. The factorial of 0 is 1.'],
          hints: [['r=1 y un bucle de 1 a N: r=$(( r * i ))', 'r=1 and a loop from 1 to N: r=$(( r * i ))']],
          need: [N.loop], tests: [{ args: '5', out: '120' }, { args: '0', out: '1' }, { args: '10', out: '3628800' }] },
        { lv: 4, t: ['Fibonacci', 'Fibonacci'], tag: 'dos variables',
          why: ['En la serie de Fibonacci cada número es la suma de los dos anteriores. Hay que llevar dos variables a la vez y renovarlas en cada vuelta.', 'In the Fibonacci series each number is the sum of the previous two. You carry two variables and refresh them each round.'],
          goal: ['Recibe N e imprime los N primeros números de Fibonacci, uno por línea, empezando por 0 y 1.', 'Take N and print the first N Fibonacci numbers, one per line, starting with 0 and 1.'],
          hints: [['a=0; b=1', 'a=0; b=1'], ['En cada vuelta: echo $a; t=$(( a + b )); a=$b; b=$t', 'Each round: echo $a; t=$(( a + b )); a=$b; b=$t']],
          need: [N.loop], tests: [{ args: '8', out: '0\n1\n1\n2\n3\n5\n8\n13' }, { args: '1', out: '0' }] },

        // ---------- Nivel 5 ----------
        { lv: 5, t: ['¿Cuántas letras?', 'How many letters?'], tag: '${#var}',
          why: ['Bash sabe manipular texto sin llamar a nadie. ${#variable} da la longitud: útil para validar contraseñas, nombres o códigos.', 'Bash can handle text on its own. ${#variable} gives the length: handy to validate passwords, names or codes.'],
          goal: ['Recibe una palabra e imprime cuántos caracteres tiene.', 'Take a word and print how many characters it has.'],
          hints: [['palabra=$1', 'palabra=$1'], ['echo ${#palabra}', 'echo ${#palabra}']],
          need: [N.len], tests: [{ args: 'terminal', out: '8' }, { args: 'sh', out: '2' }] },
        { lv: 5, t: ['A gritos', 'Shouting'], tag: '${var^^}',
          why: ['${variable^^} pasa a mayúsculas y ${variable,,} a minúsculas. Sirve para comparar sin que importe cómo lo escribió el usuario.', '${variable^^} uppercases and ${variable,,} lowercases. Good for comparing regardless of how the user typed.'],
          goal: ['Recibe un texto e imprímelo en mayúsculas.', 'Take a text and print it in uppercase.'],
          hints: [['t=$1; echo "${t^^}"', 't=$1; echo "${t^^}"'], ['También vale: echo "$1" | tr a-z A-Z', 'Also fine: echo "$1" | tr a-z A-Z']],
          need: [N.arg1], tests: [{ args: '"hola mundo"', out: 'HOLA MUNDO' }, { args: 'bash', out: 'BASH' }] },
        { lv: 5, t: ['Las tres primeras', 'The first three'], tag: '${var:0:3}',
          why: ['${variable:inicio:longitud} corta un trozo de texto. Las posiciones empiezan en 0.', '${variable:start:length} slices a piece of text. Positions start at 0.'],
          goal: ['Recibe una palabra e imprime sus tres primeras letras.', 'Take a word and print its first three letters.'],
          hints: [['p=$1; echo "${p:0:3}"', 'p=$1; echo "${p:0:3}"']],
          need: [N.arg1], tests: [{ args: 'seguridad', out: 'seg' }, { args: 'terminal', out: 'ter' }] },
        { lv: 5, t: ['Nombres sin espacios', 'Names without spaces'], tag: '${var// /_}',
          why: ['${variable//busca/cambia} reemplaza todas las apariciones. Los espacios en nombres de archivo son una fuente clásica de errores: mejor guiones bajos.', '${variable//find/replace} replaces every occurrence. Spaces in file names are a classic bug source: underscores are safer.'],
          goal: ['Recibe un texto e imprímelo cambiando cada espacio por un guion bajo.', 'Take a text and print it with every space turned into an underscore.'],
          hints: [['t=$1; echo "${t// /_}"', 't=$1; echo "${t// /_}"']],
          need: [N.arg1], tests: [{ args: '"mi archivo final"', out: 'mi_archivo_final' }, { args: '"a b"', out: 'a_b' }] },
        { lv: 5, t: ['Del revés', 'Backwards'], tag: 'bucle sobre letras',
          why: ['Recorrer un texto letra a letra combina lo anterior: longitud, trozos y un bucle. Es la base para validar o transformar cualquier cadena.', 'Walking a text letter by letter combines the above: length, slices and a loop. It is the base to validate or transform any string.'],
          goal: ['Recibe una palabra e imprímela al revés.', 'Take a word and print it reversed.'],
          hints: [['Recorre desde la última posición hasta la 0.', 'Walk from the last position down to 0.'], ['r="$r${p:$i:1}"', 'r="$r${p:$i:1}"'], ['Atajo: echo "$1" | rev', 'Shortcut: echo "$1" | rev']],
          need: [N.arg1], tests: [{ args: 'bash', out: 'hsab' }, { args: 'linux', out: 'xunil' }] },

        // ---------- Nivel 6 ----------
        { lv: 6, t: ['Una lista de la compra', 'A shopping list'], tag: 'array',
          why: ['Un array guarda varios valores en una sola variable: frutas=(manzana pera uva). Se accede por posición, empezando en 0.', 'An array holds several values in one variable: frutas=(manzana pera uva). Access by position, starting at 0.'],
          goal: ['Crea un array con manzana, pera y uva, en ese orden, e imprime el segundo elemento.', 'Create an array with manzana, pera and uva, in that order, and print the second element.'],
          hints: [['frutas=(manzana pera uva)', 'frutas=(manzana pera uva)'], ['El segundo es el índice 1: echo "${frutas[1]}"', 'The second is index 1: echo "${frutas[1]}"']],
          need: [N.array], tests: [{ out: 'pera' }] },
        { lv: 6, t: ['Numerar lo que llegue', 'Number whatever comes'], tag: '"$@"',
          why: ['"$@" es la lista de todos los argumentos, cada uno intacto aunque lleve espacios. Recorrerla es la forma correcta de procesarlos todos.', '"$@" is the list of all arguments, each intact even with spaces. Looping over it is the right way to process them all.'],
          goal: ['Recibe varios argumentos e imprímelos numerados, uno por línea, con este formato: 1: valor', 'Take several arguments and print them numbered, one per line, in this format: 1: value'],
          hints: [['for a in "$@"; do …', 'for a in "$@"; do …'], ['Lleva un contador: n=$(( n + 1 ))', 'Keep a counter: n=$(( n + 1 ))']],
          need: [N.allargs, N.loop], tests: [{ args: 'a b c', out: '1: a\n2: b\n3: c' }, { args: 'uno', out: '1: uno' }] },
        { lv: 6, t: ['¿Cuántos me han pasado?', 'How many did I get?'], tag: '$#',
          why: ['$# es el número de argumentos. Es lo primero que mira un script serio para saber si lo han llamado bien.', '$# is the number of arguments. It is the first thing a serious script checks to know it was called properly.'],
          goal: ['Imprime cuántos argumentos ha recibido el script.', 'Print how many arguments the script received.'],
          hints: [['echo $#', 'echo $#']],
          need: [N.argc], tests: [{ args: 'a b c d', out: '4' }, { args: '', out: '0' }, { args: '"dos palabras" otra', out: '2' }] },
        { lv: 6, t: ['El más grande de la lista', 'The biggest in the list'], tag: 'máximo',
          why: ['Buscar el máximo es recorrer la lista recordando el mayor visto hasta ahora. El mismo patrón sirve para el mínimo, el más largo o el más reciente.', 'Finding the maximum means walking the list remembering the largest seen so far. The same pattern finds the minimum, longest or latest.'],
          goal: ['Recibe varios números e imprime el mayor. Tiene que funcionar también con negativos.', 'Take several numbers and print the largest. It must work with negatives too.'],
          hints: [['Empieza con max=$1, no con 0.', 'Start with max=$1, not 0.'], ['if [ "$n" -gt "$max" ]; then max=$n; fi', 'if [ "$n" -gt "$max" ]; then max=$n; fi']],
          need: [N.loop], tests: [{ args: '3 17 9', out: '17' }, { args: '-5 -2 -9', out: '-2' }, { args: '4', out: '4' }] },
        { lv: 6, t: ['Contar palabras repetidas', 'Count repeated words'], tag: 'declare -A',
          why: ['Un array asociativo usa palabras como índice en vez de números. Es perfecto para contar: conteo[palabra] sube cada vez que la ves.', 'An associative array is indexed by words instead of numbers. Perfect for counting: conteo[word] grows each time you see it.'],
          goal: ['El archivo input tiene palabras separadas por espacios. Imprime cada palabra distinta con las veces que aparece, así: alpha 2. El orden no importa.', 'The file input has space-separated words. Print each distinct word with its count, like: alpha 2. Order does not matter.'],
          hints: [['declare -A conteo', 'declare -A conteo'], ['for p in $(cat input); do conteo[$p]=$(( ${conteo[$p]:-0} + 1 )); done', 'for p in $(cat input); do conteo[$p]=$(( ${conteo[$p]:-0} + 1 )); done'], ['Para imprimir: for p in "${!conteo[@]}"', 'To print: for p in "${!conteo[@]}"']],
          need: [N.assoc], tests: [{ sorted: true, out: (v) => { const c = {}; text(v, 'input').split(/\s+/).filter(Boolean).forEach((w) => { c[w] = (c[w] || 0) + 1; }); return Object.keys(c).sort().map((w) => w + ' ' + c[w]).join('\n'); } }] },

        // ---------- Nivel 7 ----------
        { lv: 7, t: ['Contar líneas de cualquier archivo', 'Count lines of any file'], tag: 'wc en un script',
          why: ['Un script suele ser un envoltorio de órdenes que ya conoces, pero con un nombre y un argumento. Hoy para un archivo; mañana, para cien.', 'A script is often a wrapper around commands you know, with a name and an argument. One file today; a hundred tomorrow.'],
          goal: ['Recibe la ruta de un archivo e imprime solo su número de líneas.', 'Take a file path and print only its number of lines.'],
          hints: [['wc -l < "$1" da el número sin el nombre.', 'wc -l < "$1" gives the number without the name.']],
          need: [N.arg1], tests: [{ args: 'acceso.log', out: (v) => String(lines(v, 'acceso.log').length) }, { args: 'usuarios.csv', out: (v) => String(lines(v, 'usuarios.csv').length) }] },
        { lv: 7, t: ['Leer línea a línea', 'Read line by line'], tag: 'while read',
          why: ['`while IFS=, read a b c` lee un archivo línea a línea y reparte cada una en variables. Es la forma de procesar un CSV sin herramientas externas.', '`while IFS=, read a b c` reads a file line by line and splits each into variables. The way to process a CSV with no external tools.'],
          goal: ['Imprime solo el nombre de cada usuario de usuarios.csv, uno por línea, sin la cabecera. Usa while read.', 'Print only the name of each user in usuarios.csv, one per line, without the header. Use while read.'],
          hints: [['while IFS=, read id nombre resto; do … done < usuarios.csv', 'while IFS=, read id nombre resto; do … done < usuarios.csv'], ['Sáltate la cabecera: si $id vale "id", continue.', 'Skip the header: if $id is "id", continue.']],
          need: [N.whileRead], tests: [{ out: (v) => names(v).join('\n') }] },
        { lv: 7, t: ['Fallos de un usuario', 'One user\'s failures'], tag: 'grep en un script',
          why: ['Un buen script convierte una investigación en una orden: en vez de recordar el grep, lo guardas con un argumento.', 'A good script turns an investigation into a command: instead of remembering the grep, you keep it with an argument.'],
          goal: ['Recibe un nombre de usuario e imprime cuántos intentos fallidos (Failed) tiene en acceso.log.', 'Take a user name and print how many failed attempts (Failed) it has in acceso.log.'],
          hints: [['grep Failed acceso.log | grep -c "for $1 "', 'grep Failed acceso.log | grep -c "for $1 "']],
          need: [N.arg1], tests: [
              { args: 'root', out: (v) => String(failedLines(v).filter((l) => / for root /.test(l)).length) },
              { args: 'ana', out: (v) => String(failedLines(v).filter((l) => / for ana /.test(l)).length) },
              { args: 'nadie', out: '0' }] },
        { lv: 7, t: ['Un informe en un archivo', 'A report in a file'], tag: 'escribir archivos',
          why: ['Los scripts dejan su resultado en archivos para que otros lo lean después. Varias líneas se escriben con > la primera y >> las demás.', 'Scripts leave results in files for others to read later. Several lines: > for the first and >> for the rest.'],
          goal: ['Crea resumen.txt con dos líneas sobre acceso.log: la primera total: N (todos los intentos) y la segunda fallidos: M (los Failed).', 'Create resumen.txt with two lines about acceso.log: first total: N (all attempts) and second fallidos: M (the Failed ones).'],
          hints: [['total=$(wc -l < acceso.log)', 'total=$(wc -l < acceso.log)'], ['echo "total: $total" > resumen.txt', 'echo "total: $total" > resumen.txt']],
          need: [N.variable], tests: [{}],
          after: (v) => norm(text(v, 'resumen.txt')) === 'total: ' + lines(v, 'acceso.log').length + '\nfallidos: ' + failedLines(v).length
              || tr('resumen.txt no tiene las dos líneas esperadas (total: N y fallidos: M).', 'resumen.txt does not have the two expected lines (total: N and fallidos: M).') },
        { lv: 7, t: ['Copias de seguridad', 'Backups'], tag: 'cp en bucle',
          why: ['Antes de tocar archivos importantes se hace una copia. Un bucle la hace para todos a la vez, sin olvidarse de ninguno.', 'Before touching important files you make a copy. A loop does it for all of them at once, forgetting none.'],
          goal: ['Por cada archivo .txt de la carpeta notas, crea una copia a su lado con el mismo nombre terminado en .bak (por ejemplo, todo.txt.bak).', 'For each .txt file in the notas folder, create a copy next to it with the same name ending in .bak (for example, todo.txt.bak).'],
          hints: [['for f in notas/*.txt; do cp "$f" "$f.bak"; done', 'for f in notas/*.txt; do cp "$f" "$f.bak"; done']],
          need: [N.forr], tests: [{}],
          after: (v) => { const src = Object.keys(v).filter((k) => k.startsWith(C + 'notas/') && k.endsWith('.txt')); return (src.length > 0 && src.every((k) => v[k + '.bak'] && v[k + '.bak'].join('\n') === v[k].join('\n'))) || tr('Falta la copia .bak de algún archivo de notas, o no es igual al original.', 'Some file in notas lacks its .bak copy, or it differs from the original.'); } },

        // ---------- Nivel 8 ----------
        { lv: 8, t: ['Decir cómo se usa', 'Say how to use it'], tag: 'uso + exit 1',
          why: ['Un script que se llama mal debe avisar y terminar con un código distinto de 0. Así, quien lo use (o el script que lo llame) sabe que algo ha ido mal.', 'A script called wrongly must say so and end with a non-zero code. Then whoever calls it (or the script that does) knows something went wrong.'],
          goal: ['Si no recibe ningún argumento, imprime uso: script.sh NOMBRE y termina con código 1. Si recibe un nombre, imprime ok NOMBRE y termina con código 0.', 'With no argument, print uso: script.sh NOMBRE and exit with code 1. With a name, print ok NAME and exit with code 0.'],
          hints: [['if [ $# -eq 0 ]; then …; exit 1; fi', 'if [ $# -eq 0 ]; then …; exit 1; fi']],
          need: [N.exit], tests: [{ args: '', out: 'uso: script.sh NOMBRE', code: 1 }, { args: 'ana', out: 'ok ana', code: 0 }] },
        { lv: 8, t: ['Responder con un código', 'Answer with a code'], tag: 'exit N',
          why: ['Todo programa termina con un número: 0 es «todo bien» y cualquier otro, un tipo de error. Los scripts hablan entre sí con esos números, no con texto.', 'Every program ends with a number: 0 means "all good" and anything else is an error type. Scripts talk to each other with those numbers, not text.'],
          goal: ['Recibe una ruta. Si existe, termina con código 0; si no existe, con código 2. No hace falta imprimir nada.', 'Take a path. If it exists, exit with code 0; if not, with code 2. No output needed.'],
          hints: [['if [ -e "$1" ]; then exit 0; else exit 2; fi', 'if [ -e "$1" ]; then exit 0; else exit 2; fi']],
          need: [N.exit], tests: [{ args: 'app.conf', code: 0 }, { args: 'fantasma.txt', code: 2 }] },
        { lv: 8, t: ['Modo estricto', 'Strict mode'], tag: 'set -euo pipefail',
          why: ['Por defecto Bash sigue adelante aunque una orden falle. `set -euo pipefail` lo detiene ante el primer error, variable sin definir o fallo en una tubería.', 'By default Bash carries on after a failing command. `set -euo pipefail` stops at the first error, undefined variable or pipe failure.'],
          goal: ['Activa el modo estricto al principio. Después intenta listar /no/existe y, a continuación, imprime nunca llego. Con el modo estricto, esa última línea no debe salir y el script debe terminar con error.', 'Turn on strict mode at the top. Then try to list /no/existe and, afterwards, print nunca llego. With strict mode that last line must not appear and the script must end with an error.'],
          hints: [['set -euo pipefail', 'set -euo pipefail'], ['ls /no/existe y luego echo "nunca llego"', 'ls /no/existe then echo "nunca llego"']],
          need: [N.strict, ['nunca llego', /nunca llego/]], tests: [{ out: '', codeNot: 0 }] },
        { lv: 8, t: ['Limpiar al salir', 'Clean up on exit'], tag: 'trap EXIT',
          why: ['`trap … EXIT` deja programada una orden para cuando el script termine, pase lo que pase. Así no quedan archivos temporales tirados.', '`trap … EXIT` schedules a command for when the script ends, whatever happens. No temporary files left behind.'],
          goal: ['Crea el archivo temporal.lock, programa con trap que se borre al salir e imprime trabajando. Al terminar, temporal.lock no debe existir.', 'Create the file temporal.lock, use trap to delete it on exit and print trabajando. When done, temporal.lock must not exist.'],
          hints: [['touch temporal.lock', 'touch temporal.lock'], ['trap \'rm -f temporal.lock\' EXIT', 'trap \'rm -f temporal.lock\' EXIT']],
          need: [N.trap, ['temporal.lock', /temporal\.lock/]], tests: [{ out: 'trabajando' }],
          after: (v) => !has(v, 'temporal.lock') || tr('temporal.lock sigue ahí al terminar el script.', 'temporal.lock is still there after the script ends.') },
        { lv: 8, t: ['Cada cosa por su canal', 'Each thing on its channel'], tag: '>&2',
          why: ['Los avisos y errores van por el canal 2 (stderr), no por el 1. Así quien use tu script puede guardar el resultado sin que se le mezclen los avisos.', 'Warnings and errors go through channel 2 (stderr), not 1. Then users can save the result without warnings mixed in.'],
          goal: ['Imprime resultado por la salida normal y aviso por la salida de errores.', 'Print resultado on standard output and aviso on standard error.'],
          hints: [['echo "aviso" >&2', 'echo "aviso" >&2']],
          need: [N.stderr], tests: [{ out: 'resultado', err: 'aviso' }] },

        // ---------- Nivel 9 ----------
        { lv: 9, t: ['FizzBuzz', 'FizzBuzz'], tag: 'clásico',
          why: ['El ejercicio más famoso de las entrevistas: bucle, condiciones y cuidar el orden en que se comprueban.', 'The most famous interview exercise: a loop, conditions and care about the order of checks.'],
          goal: ['Imprime los números del 1 al 15, uno por línea. Pero en los múltiplos de 3 imprime Fizz, en los de 5 Buzz y en los de ambos FizzBuzz.', 'Print the numbers 1 to 15, one per line. But for multiples of 3 print Fizz, of 5 Buzz and of both FizzBuzz.'],
          hints: [['Comprueba primero el caso de los dos: (( i % 15 == 0 ))', 'Check the both-case first: (( i % 15 == 0 ))']],
          need: [N.loop, N.iff], tests: [{ out: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz' }] },
        { lv: 9, t: ['Cazador de primos', 'Prime hunter'], tag: 'bucle dentro de bucle',
          why: ['Un número es primo si solo se divide por 1 y por sí mismo. Comprobarlo pide un bucle dentro de otro: uno recorre candidatos y otro busca divisores.', 'A number is prime if only 1 and itself divide it. Checking takes a loop inside a loop: one walks candidates, the other hunts divisors.'],
          goal: ['Recibe N e imprime todos los números primos entre 2 y N, uno por línea.', 'Take N and print every prime between 2 and N, one per line.'],
          hints: [['Para cada n, prueba divisores d desde 2 mientras d*d <= n.', 'For each n, try divisors d from 2 while d*d <= n.'], ['Usa una variable primo=1 y ponla a 0 si encuentras un divisor.', 'Use a variable primo=1 and set it to 0 when a divisor is found.']],
          need: [N.loop], tests: [{ args: '20', out: '2\n3\n5\n7\n11\n13\n17\n19' }, { args: '2', out: '2' }, { args: '30', out: '2\n3\n5\n7\n11\n13\n17\n19\n23\n29' }] },
        { lv: 9, t: ['El detector de ataques', 'The attack detector'], tag: 'análisis de registros',
          why: ['Esto es un script de verdad: lee un registro, cuenta y saca una conclusión. Es lo que hace cada noche cualquier herramienta de monitorización.', 'This is a real script: it reads a log, counts and reaches a conclusion. It is what any monitoring tool does every night.'],
          goal: ['Imprime en una línea la IP con más intentos fallidos de acceso.log y cuántos lleva, separados por un espacio.', 'Print on one line the IP with the most failed attempts in acceso.log and how many, separated by a space.'],
          hints: [['La IP es el campo 11 de cada línea.', 'The IP is field 11 of each line.'], ['grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1', 'grep Failed acceso.log | awk \'{print $11}\' | sort | uniq -c | sort -nr | head -1'], ['Dale la vuelta con awk \'{print $2, $1}\'', 'Flip it with awk \'{print $2, $1}\'']],
          need: [['acceso.log', /acceso\.log/]], tests: [{ out: (v) => topIp(v) }] },
        { lv: 9, t: ['¿Contraseña fuerte?', 'Strong password?'], tag: '[[ =~ ]]',
          why: ['Con [[ texto =~ patrón ]] Bash comprueba expresiones regulares. Juntando varias comprobaciones se valida casi cualquier formato.', 'With [[ text =~ pattern ]] Bash tests regular expressions. Combine a few checks and you validate nearly any format.'],
          goal: ['Recibe una contraseña e imprime fuerte si tiene 8 caracteres o más, algún número y alguna mayúscula. Si no, imprime debil.', 'Take a password and print fuerte if it has 8 or more characters, a digit and an uppercase letter. Otherwise print debil.'],
          hints: [['Longitud: ${#p}', 'Length: ${#p}'], ['[[ $p =~ [0-9] ]] y [[ $p =~ [A-Z] ]]', '[[ $p =~ [0-9] ]] and [[ $p =~ [A-Z] ]]'], ['Une condiciones con &&.', 'Join conditions with &&.']],
          need: [N.iff], tests: [{ args: 'Abcdef12', out: 'fuerte' }, { args: 'abc', out: 'debil' }, { args: 'abcdefgh1', out: 'debil' }, { args: 'ABCDEFGH', out: 'debil' }, { args: 'Corta1', out: 'debil' }] },
        { lv: 9, t: ['Calculadora de bolsillo', 'Pocket calculator'], tag: 'case + cuentas',
          why: ['El proyecto final junta casi todo: argumentos, case, cuentas y un mensaje para lo inesperado.', 'The final project brings nearly everything together: arguments, case, maths and a message for the unexpected.'],
          goal: ['Recibe una operación y dos números. Con suma, resta, mult o div imprime el resultado; con cualquier otra operación, imprime: operacion desconocida', 'Take an operation and two numbers. For suma, resta, mult or div print the result; for any other operation print: operacion desconocida'],
          hints: [['case "$1" in suma) echo $(( $2 + $3 )) ;; …', 'case "$1" in suma) echo $(( $2 + $3 )) ;; …']],
          need: [N.cas], tests: [{ args: 'suma 4 5', out: '9' }, { args: 'resta 10 3', out: '7' }, { args: 'mult 6 7', out: '42' }, { args: 'div 20 4', out: '5' }, { args: 'raiz 9 0', out: 'operacion desconocida' }] },

        // ---------- Nivel 10: validar y transformar texto ----------
        { lv: 10, t: ['¿Es un número?', 'Is it a number?'], tag: '[[ =~ ]]',
          why: ['Nunca te fíes de lo que te pasan: antes de operar con un dato, comprueba que tiene la forma esperada. `[[ $x =~ patrón ]]` compara con una expresión regular: ^[0-9]+$ es «solo cifras, de principio a fin».', 'Never trust what you are handed: before computing on a value, check it has the expected shape. `[[ $x =~ pattern ]]` matches a regular expression: ^[0-9]+$ means "digits only, start to end".'],
          goal: ['El script recibe un argumento e imprime «numero» si está formado solo por cifras, o «no es numero» en cualquier otro caso (también si no le pasan nada).', 'The script takes one argument and prints "numero" if it is made of digits only, or "no es numero" otherwise (also when given nothing).'],
          hints: [['if [[ "$1" =~ ^[0-9]+$ ]]; then …', 'if [[ "$1" =~ ^[0-9]+$ ]]; then …'], ['El patrón va sin comillas a la derecha de =~.', 'The pattern goes unquoted on the right of =~.']],
          need: [['[[ … =~ … ]]', /=~/]],
          tests: [{ args: '42', out: 'numero' }, { args: '007', out: 'numero' }, { args: '4x2', out: 'no es numero' }, { args: '-5', out: 'no es numero' }, { args: '', out: 'no es numero' }] },
        { lv: 10, t: ['Una IP con buena pinta', 'A well-formed IP'], tag: 'IFS · validación',
          why: ['Validar una dirección IP es un clásico: cuatro números separados por puntos, cada uno entre 0 y 255. La expresión regular comprueba la forma; el rango hay que mirarlo número a número.', 'Validating an IP address is a classic: four numbers separated by dots, each between 0 and 255. The regular expression checks the shape; the range must be checked number by number.'],
          goal: ['El script recibe una dirección e imprime «valida» si son cuatro números de 0 a 255 separados por puntos, o «invalida» si no.', 'The script takes an address and prints "valida" if it is four numbers from 0 to 255 separated by dots, or "invalida" otherwise.'],
          hints: [['Primero la forma: [[ "$1" =~ ^[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+$ ]]', 'First the shape: [[ "$1" =~ ^[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+$ ]]'], ['Luego trocea por puntos: IFS=. read -r a b c d <<< "$1", y comprueba cada trozo con -le 255.', 'Then split on dots: IFS=. read -r a b c d <<< "$1", and check each piece with -le 255.'], ['Un bucle for n in $a $b $c $d te ahorra repetir la comprobación.', 'A loop for n in $a $b $c $d saves repeating the check.']],
          need: [N.iff],
          tests: [{ args: '192.168.1.1', out: 'valida' }, { args: '10.0.0.255', out: 'valida' }, { args: '256.1.1.1', out: 'invalida' }, { args: '1.2.3', out: 'invalida' }, { args: 'a.b.c.d', out: 'invalida' }, { args: '1.2.3.4.5', out: 'invalida' }] },
        { lv: 10, t: ['Cambiar la extensión', 'Change the extension'], tag: '${var%.*}',
          why: ['Bash recorta cadenas sin llamar a ningún programa: `${f%.*}` quita desde el último punto hasta el final (la extensión) y `${f##*/}` quita la ruta. Es rápido y funciona con cualquier nombre.', 'Bash trims strings without calling any program: `${f%.*}` removes from the last dot to the end (the extension) and `${f##*/}` removes the path. It is fast and works on any name.'],
          goal: ['El script recibe un nombre de archivo e imprime el mismo nombre con la extensión cambiada por .bak.', 'The script takes a file name and prints the same name with its extension replaced by .bak.'],
          hints: [['${1%.*} es el nombre sin la última extensión.', '${1%.*} is the name without its last extension.'], ['echo "${1%.*}.bak"', 'echo "${1%.*}.bak"']],
          need: [['${variable%…}', /\$\{\w+%/]],
          tests: [{ args: 'informe.txt', out: 'informe.bak' }, { args: 'foto.tar.gz', out: 'foto.tar.bak' }, { args: 'datos/enero.csv', out: 'datos/enero.bak' }] },
        { lv: 10, t: ['Si no me dicen nada…', 'If nobody tells me…'], tag: '${1:-valor}',
          why: ['`${1:-mundo}` vale $1 si existe y no está vacío, y «mundo» si no. Con eso un script tiene valores por defecto sensatos sin un solo if.', '`${1:-mundo}` is $1 when it exists and is not empty, and "mundo" otherwise. That gives a script sensible defaults without a single if.'],
          goal: ['El script saluda con «Hola, NOMBRE». Si no le pasan nombre, saluda a «mundo».', 'The script greets with "Hola, NAME". If given no name, it greets "mundo".'],
          hints: [['Usa la expansión con valor por defecto en vez de un if.', 'Use the default-value expansion instead of an if.'], ['echo "Hola, ${1:-mundo}"', 'echo "Hola, ${1:-mundo}"']],
          need: [['${1:-valor}', /\$\{\w+:-/]],
          tests: [{ args: 'Ada', out: 'Hola, Ada' }, { args: '', out: 'Hola, mundo' }] },
        { lv: 10, t: ['Contar vocales', 'Counting vowels'], tag: '${var:i:1}',
          why: ['`${texto:i:1}` es el carácter en la posición i y `${#texto}` la longitud: con un bucle recorres la cadena letra a letra. Es la base de cualquier validación o cifrado hecho a mano.', '`${text:i:1}` is the character at position i and `${#text}` the length: a loop walks the string letter by letter. It is the basis of any hand-made validation or cipher.'],
          goal: ['El script recibe un texto como primer argumento e imprime cuántas vocales tiene (a, e, i, o, u, en minúscula o mayúscula).', 'The script takes a text as its first argument and prints how many vowels it has (a, e, i, o, u, lower or upper case).'],
          hints: [['for (( i = 0; i < ${#1}; i++ )) recorre las posiciones.', 'for (( i = 0; i < ${#1}; i++ )) walks the positions.'], ['case "${1:i:1}" in [aeiouAEIOU]) n=$(( n + 1 )) ;; esac', 'case "${1:i:1}" in [aeiouAEIOU]) n=$(( n + 1 )) ;; esac'], ['Empieza con n=0 para que imprima 0 si no hay ninguna.', 'Start with n=0 so it prints 0 when there are none.']],
          need: [N.loop],
          tests: [{ args: 'murcielago', out: '5' }, { args: 'BXF', out: '0' }, { args: 'AEIOU', out: '5' }, { args: '"hola mundo"', out: '4' }] },

        // ---------- Nivel 11: herramientas de administración ----------
        { lv: 11, t: ['Usuarios de un rol', 'Users with a role'], tag: 'CSV · IFS=,',
          why: ['`while IFS=, read -r a b c` lee un CSV línea a línea y reparte las columnas en variables. Con eso filtras y conviertes datos sin salir de Bash.', '`while IFS=, read -r a b c` reads a CSV line by line and spreads the columns into variables. That lets you filter and convert data without leaving Bash.'],
          goal: ['El script recibe un rol e imprime, uno por línea y en el orden del archivo, los nombres de usuarios.csv que tienen ese rol. Si no hay ninguno imprime «ninguno» y termina con código 1.', 'The script takes a role and prints, one per line and in file order, the names in usuarios.csv with that role. If there are none it prints "ninguno" and exits with code 1.'],
          hints: [['while IFS=, read -r id nombre rol ciudad edad; do … done < usuarios.csv', 'while IFS=, read -r id nombre rol ciudad edad; do … done < usuarios.csv'], ['Lleva la cuenta de cuántos has impreso para saber si al final toca «ninguno» y exit 1.', 'Keep count of how many you printed to know whether "ninguno" and exit 1 apply at the end.']],
          need: [N.arg1, N.exit],
          tests: [{ args: 'admin', out: (v) => byRole(v, 'admin').join('\n'), code: 0 }, { args: 'profesor', out: (v) => byRole(v, 'profesor').join('\n'), code: 0 }, { args: 'jefe', out: 'ninguno', code: 1 }] },
        { lv: 11, t: ['Copia de seguridad con red', 'A backup with a safety net'], tag: 'cp · mkdir -p · >&2',
          why: ['Un script de copias tiene que comprobar antes de actuar y avisar bien si algo falla: los errores van por la salida de errores (>&2) y con un código distinto de 0, para que quien lo llame se entere.', 'A backup script must check before acting and report failures properly: errors go to standard error (>&2) with a non-zero code, so whoever calls it finds out.'],
          goal: ['El script recibe un archivo. Si existe, lo copia a la carpeta copias (créala si falta) con el mismo nombre más .bak, e imprime «copiado NOMBRE». Si no existe, imprime «no existe» por la salida de errores y termina con código 2.', 'The script takes a file. If it exists, it copies it into the folder copias (create it if missing) under the same name plus .bak, and prints "copiado NAME". If it does not exist, it prints "no existe" on standard error and exits with code 2.'],
          hints: [['[ -f "$1" ] comprueba que el archivo existe.', '[ -f "$1" ] checks the file exists.'], ['mkdir -p copias no falla si la carpeta ya está.', 'mkdir -p copias does not fail if the folder is already there.'], ['cp "$1" "copias/$1.bak" && echo "copiado $1"', 'cp "$1" "copias/$1.bak" && echo "copiado $1"']],
          need: [N.fileTest, N.stderr, N.exit],
          tests: [{ args: 'informe.txt', out: 'copiado informe.txt', code: 0 }, { args: 'fantasma.txt', out: '', err: 'no existe', code: 2 }],
          after: (v) => (text(v, 'copias/informe.txt.bak').trim() === 'informe trimestral' ? true : tr('Falta la copia copias/informe.txt.bak o su contenido no coincide.', 'The copy copias/informe.txt.bak is missing or its contents differ.')) },
        { lv: 11, t: ['Parte del servidor web', 'Web server report'], tag: 'awk dentro de un script',
          why: ['Un script suele ser pegamento: llama a awk, grep o wc y presenta el resultado con un formato fijo que otro programa (o tu jefe) pueda leer.', 'A script is usually glue: it calls awk, grep or wc and presents the result in a fixed format another program (or your boss) can read.'],
          goal: ['El script resume servidor/web.log en dos líneas: «total N» con el número de peticiones y «errores M» con las que tienen código 400 o superior (campo 9).', 'The script summarises servidor/web.log in two lines: "total N" with the number of requests and "errores M" with those having code 400 or above (field 9).'],
          hints: [['wc -l < servidor/web.log da el total sin el nombre del archivo.', 'wc -l < servidor/web.log gives the total without the file name.'], ['awk \'$9 >= 400\' servidor/web.log | wc -l cuenta los errores.', 'awk \'$9 >= 400\' servidor/web.log | wc -l counts the errors.'], ['Guarda cada número en una variable con $( ) y luego haz los dos echo.', 'Store each number in a variable with $( ) and then do the two echos.']],
          need: [N.echo, ['$( )', /\$\(|`/]],
          tests: [{ out: (v) => 'total ' + web(v).length + '\nerrores ' + web(v).filter((r) => r.status >= 400).length }] },
        { lv: 11, t: ['Las N que más piden', 'The top N requesters'], tag: 'sort · uniq -c · head',
          why: ['Parametrizar una consulta la convierte en herramienta: el mismo script sirve para el top 3 o el top 10 con solo cambiar un argumento.', 'Parameterising a query turns it into a tool: the same script gives the top 3 or the top 10 by changing one argument.'],
          goal: ['El script recibe un número N e imprime las N IP con más peticiones de servidor/web.log, de más a menos, una por línea con el formato «IP peticiones».', 'The script takes a number N and prints the N IPs with the most requests in servidor/web.log, most first, one per line in the format "IP requests".'],
          hints: [['awk \'{print $1}\' servidor/web.log | sort | uniq -c | sort -rn', 'awk \'{print $1}\' servidor/web.log | sort | uniq -c | sort -rn'], ['head -n "$1" se queda con las N primeras.', 'head -n "$1" keeps the first N.'], ['uniq -c pone el número delante: dale la vuelta con awk \'{print $2, $1}\'.', 'uniq -c puts the number first: flip it with awk \'{print $2, $1}\'.']],
          need: [N.arg1],
          tests: [{ args: '1', out: (v) => topWeb(v, 1) }, { args: '3', out: (v) => topWeb(v, 3) }] },
        { lv: 11, t: ['El vigilante del umbral', 'The threshold watcher'], tag: '$# · exit',
          why: ['Los sistemas de monitorización funcionan con scripts así: reciben un valor y un límite, y responden con un código de salida. 0 es «todo bien», 1 «alerta», 2 «me has llamado mal».', 'Monitoring systems run on scripts like this: they take a value and a limit and answer with an exit code. 0 is "all fine", 1 "alert", 2 "you called me wrong".'],
          goal: ['El script recibe un valor y un umbral. Si el valor es menor que el umbral imprime «OK» y termina con 0; si no, imprime «ALERTA» y termina con 1. Si no recibe exactamente dos argumentos imprime «uso: script.sh VALOR UMBRAL» por la salida de errores y termina con 2.', 'The script takes a value and a threshold. If the value is below the threshold it prints "OK" and exits with 0; otherwise it prints "ALERTA" and exits with 1. If it does not get exactly two arguments it prints "uso: script.sh VALOR UMBRAL" on standard error and exits with 2.'],
          hints: [['Empieza por el caso de uso incorrecto: if [ $# -ne 2 ]; then … exit 2; fi', 'Start with the wrong-usage case: if [ $# -ne 2 ]; then … exit 2; fi'], ['[ "$1" -lt "$2" ] compara números.', '[ "$1" -lt "$2" ] compares numbers.']],
          need: [N.argc, N.exit, N.stderr],
          tests: [{ args: '45 80', out: 'OK', code: 0 }, { args: '92 80', out: 'ALERTA', code: 1 }, { args: '80 80', out: 'ALERTA', code: 1 }, { args: '5', out: '', err: 'uso: script.sh VALOR UMBRAL', code: 2 }] },

        // ---------- Nivel 12: seguridad y automatización ----------
        { lv: 12, t: ['Fallos por usuario', 'Failures per user'], tag: 'recuento',
          why: ['Saber contra qué cuentas se concentran los intentos fallidos dice qué buscan los atacantes: casi siempre root y admin. Es un recuento por clave, con `uniq -c` o con un array asociativo.', 'Knowing which accounts the failed attempts target tells what attackers are after: nearly always root and admin. It is a count per key, with `uniq -c` or an associative array.'],
          goal: ['El script imprime, para cada usuario con intentos fallidos (Failed) en acceso.log, una línea «usuario fallos». El orden de las líneas no importa.', 'The script prints, for each user with failed attempts (Failed) in acceso.log, a line "user failures". The order of the lines does not matter.'],
          hints: [['En las líneas Failed el usuario es el campo 9.', 'On Failed lines the user is field 9.'], ['grep Failed acceso.log | awk \'{print $9}\' | sort | uniq -c', 'grep Failed acceso.log | awk \'{print $9}\' | sort | uniq -c'], ['Falta darle la vuelta: awk \'{print $2, $1}\'.', 'It still needs flipping: awk \'{print $2, $1}\'.']],
          need: [['un recuento (uniq -c o declare -A)', /uniq\s+-c|declare\s+-A/]],
          tests: [{ sorted: true, out: (v) => failedBy(v, /for (\S+) from/).map((e) => e[0] + ' ' + e[1]).join('\n') }] },
        { lv: 12, t: ['Detector de fuerza bruta', 'Brute-force detector'], tag: 'umbral · awk',
          why: ['Así empieza una regla de detección real: contar fallos por origen y avisar de los que pasan de un límite. Herramientas como fail2ban hacen exactamente esto.', 'This is how a real detection rule starts: count failures per source and flag those above a limit. Tools like fail2ban do exactly this.'],
          goal: ['El script recibe un umbral e imprime, ordenadas alfabéticamente y una por línea, las IP con ese número de intentos fallidos o más en acceso.log. Si ninguna llega, imprime «sin sospechosos».', 'The script takes a threshold and prints, sorted alphabetically and one per line, the IPs with that many failed attempts or more in acceso.log. If none reaches it, it prints "sin sospechosos".'],
          hints: [['En las líneas Failed la IP es el campo 11.', 'On Failed lines the IP is field 11.'], ['uniq -c da «veces IP»: awk -v n="$1" \'$1 >= n {print $2}\' se queda con las que superan el umbral.', 'uniq -c gives "count IP": awk -v n="$1" \'$1 >= n {print $2}\' keeps those reaching the threshold.'], ['Guarda el resultado en una variable y, si está vacía ([ -z "$r" ]), imprime el aviso.', 'Store the result in a variable and, if it is empty ([ -z "$r" ]), print the notice.']],
          need: [N.arg1, N.iff],
          tests: [{ args: '10', out: (v) => suspects(v, 10) }, { args: '1', out: (v) => suspects(v, 1) }, { args: '999', out: 'sin sospechosos' }] },
        { lv: 12, t: ['Cifrado César', 'Caesar cipher'], tag: 'tr · aritmética',
          why: ['El cifrado más antiguo: desplazar cada letra n posiciones en el abecedario, dando la vuelta al llegar a la z. No protege nada, pero programarlo enseña a trabajar con códigos de carácter y con el módulo.', 'The oldest cipher: shift each letter n places along the alphabet, wrapping round after z. It protects nothing, but coding it teaches character codes and the modulo.'],
          goal: ['El script recibe un desplazamiento (de 1 a 25) y un texto en minúsculas, e imprime el texto con cada letra desplazada ese número de posiciones. Lo que no sea una letra se queda igual.', 'The script takes a shift (1 to 25) and a lowercase text, and prints the text with each letter shifted that many places. Anything that is not a letter stays the same.'],
          hints: [['Con el abecedario en una variable, ${abc:n}${abc:0:n} es el abecedario girado n posiciones.', 'With the alphabet in a variable, ${abc:n}${abc:0:n} is the alphabet rotated n places.'], ['tr traduce de un abecedario al otro: echo "$2" | tr "$abc" "$girado"', 'tr translates from one alphabet to the other: echo "$2" | tr "$abc" "$girado"']],
          need: [['tr o aritmética', /\btr\b|\$\(\(/]],
          tests: [{ args: '3 hola', out: 'krod' }, { args: '1 xyz', out: 'yza' }, { args: '13 "hola mundo"', out: 'ubyn zhaqb' }, { args: '25 "b-c 2"', out: 'a-b 2' }] },
        { lv: 12, t: ['¿Cuál han cambiado?', 'Which one was changed?'], tag: 'md5sum · bucle',
          why: ['Comparar huellas es como se comprueba que un archivo no ha sido manipulado. Un script que recorre varios archivos y compara cada huella con la buena automatiza una verificación de integridad.', 'Comparing fingerprints is how you check a file has not been tampered with. A script walking several files and comparing each fingerprint with the good one automates an integrity check.'],
          goal: ['hash.txt guarda una huella MD5. El script recorre cand1.txt, cand2.txt y cand3.txt e imprime el nombre del archivo cuya huella coincide.', 'hash.txt holds an MD5 fingerprint. The script walks cand1.txt, cand2.txt and cand3.txt and prints the name of the file whose fingerprint matches.'],
          hints: [['md5sum archivo | cut -d\' \' -f1 da solo la huella.', 'md5sum file | cut -d\' \' -f1 gives just the fingerprint.'], ['for f in cand*.txt; do … done, comparando con $(cat hash.txt).', 'for f in cand*.txt; do … done, comparing with $(cat hash.txt).']],
          need: [N.forr, ['md5sum', /\bmd5sum\b/]],
          tests: [{ out: 'cand3.txt' }] },
        { lv: 12, t: ['Opciones como las de verdad', 'Options like the real thing'], tag: 'getopts',
          why: ['Las órdenes de Linux aceptan opciones con guion en cualquier orden. `getopts` las procesa por ti: en `"u:n:"` los dos puntos dicen que esa opción lleva un valor, que llega en $OPTARG.', 'Linux commands take dash options in any order. `getopts` parses them for you: in `"u:n:"` the colon says that option takes a value, delivered in $OPTARG.'],
          goal: ['El script acepta -u USUARIO y -n NUMERO en cualquier orden e imprime «usuario=USUARIO n=NUMERO». Si no se pasa -n, vale 1. Con una opción desconocida termina con un código distinto de 0.', 'The script accepts -u USER and -n NUMBER in any order and prints "usuario=USER n=NUMBER". Without -n it defaults to 1. With an unknown option it exits with a non-zero code.'],
          hints: [['while getopts "u:n:" opt; do case "$opt" in u) usuario=$OPTARG ;; n) n=$OPTARG ;; *) exit 1 ;; esac; done', 'while getopts "u:n:" opt; do case "$opt" in u) usuario=$OPTARG ;; n) n=$OPTARG ;; *) exit 1 ;; esac; done'], ['Da el valor por defecto antes del bucle: n=1', 'Set the default before the loop: n=1']],
          need: [['getopts', /\bgetopts\b/], N.cas],
          tests: [{ args: '-u ana -n 3', out: 'usuario=ana n=3', code: 0 }, { args: '-u luis', out: 'usuario=luis n=1', code: 0 }, { args: '-n 2 -u eva', out: 'usuario=eva n=2', code: 0 }, { args: '-x', codeNot: 0 }] }
    ];

    // ---------- De los casos de prueba a la comprobación ----------
    /** Órdenes que ejecutan script.sh con cada caso y guardan salida, errores y código. */
    const runScript = (tests) => ['mkdir -p .t'].concat(tests.map((t, i) =>
        (t.stdin != null ? "printf '%s\\n' '" + String(t.stdin).replace(/'/g, "'\\''") + "' | " : '') +
        'bash script.sh ' + (t.args || '') + ' > .t/' + i + '.out 2> .t/' + i + '.err' + (t.stdin != null ? '' : ' < /dev/null') +
        '; echo $? > .t/' + i + '.code')).join('\n') + '\n';

    const describe = (t) => (t.stdin != null ? "echo '" + t.stdin + "' | " : '') + 'bash script.sh' + (t.args ? ' ' + t.args : '');
    const show = (s) => (s === '' ? tr('(nada)', '(nothing)') : s.length > 160 ? s.slice(0, 160) + '…' : s);

    /** Comprueba todos los casos. Devuelve true o el texto que explica el primero que falla. */
    const judge = (m) => (v) => {
        for (let i = 0; i < m.tests.length; i++) {
            const t = m.tests[i];
            if (!has(v, '.t/' + i + '.code')) return tr('El script no ha llegado a ejecutarse.', 'The script did not run.');
            const out = norm(text(v, '.t/' + i + '.out'));
            const code = Number(text(v, '.t/' + i + '.code').trim());
            if (t.out != null) {
                let want = norm(typeof t.out === 'function' ? t.out(v) : t.out);
                let got = out;
                if (t.sorted) { want = want.split('\n').sort().join('\n'); got = got.split('\n').sort().join('\n'); }
                if (got !== want) {
                    return tr('Con «' + describe(t) + '» se esperaba:\n' + show(want) + '\ny ha salido:\n' + show(got),
                        'With "' + describe(t) + '" expected:\n' + show(want) + '\nbut got:\n' + show(got));
                }
            }
            if (t.err != null && norm(text(v, '.t/' + i + '.err')) !== norm(t.err)) {
                return tr('Con «' + describe(t) + '» se esperaba «' + t.err + '» por la salida de errores.', 'With "' + describe(t) + '" expected "' + t.err + '" on standard error.');
            }
            if (t.code != null && code !== t.code) {
                return tr('Con «' + describe(t) + '» el script debía terminar con código ' + t.code + ' y ha terminado con ' + code + '.',
                    'With "' + describe(t) + '" the script should exit with code ' + t.code + ' but exited with ' + code + '.');
            }
            if (t.codeNot != null && code === t.codeNot) {
                return tr('Con «' + describe(t) + '» el script debía terminar con error y ha terminado con código ' + code + '.',
                    'With "' + describe(t) + '" the script should end with an error but exited with code ' + code + '.');
            }
        }
        return m.after ? m.after(v) : true;
    };

    // ---------- Publicación ----------
    const perLevel = {};
    const lessons = MISSIONS.map((m, i) => {
        perLevel[m.lv] = (perLevel[m.lv] || 0) + 1;
        const first = m.tests.find((t) => typeof t.out === 'string' && t.out !== '' && !t.out.includes('\n'));
        const example = first ? [' Ejemplo: ' + describe(first) + ' → ' + first.out, ' Example: ' + describe(first) + ' → ' + first.out] : ['', ''];
        return {
            lv: m.lv,
            id: 'bash' + (101 + i),
            code: 'BM-' + m.lv + '.' + perLevel[m.lv],
            name: { es: m.t[0], en: m.t[1] },
            meta: m.tag,
            theory: { es: m.why[0], en: m.why[1] },
            directives: { es: '', en: '' },
            objective: { es: m.goal[0] + example[0], en: m.goal[1] + example[1] },
            steps: { es: m.hints.map((h) => h[0]), en: m.hints.map((h) => h[1]) },
            mission: m
        };
    });

    const reg = window.BXF_LESSONS;
    if (reg) {
        lessons.forEach((l) => {
            reg.db[l.code] = { title: l.name.es, hint: l.mission.goal[0], hintEn: l.mission.goal[1], validator: judge(l.mission) };
            reg.bashMap[l.code] = { kind: 'file', file: 'script.sh', run: runScript(l.mission.tests) };
            reg.key[l.code] = l.mission.need || [];
        });
    }

    window.BXF_BASH_TRACK = {
        lessons,
        map: Object.fromEntries(lessons.map((l) => [l.id, l.code])),
        levels: {
            es: Object.fromEntries(LEVELS.map((l) => [String(l.n), l.es])),
            en: Object.fromEntries(LEVELS.map((l) => [String(l.n), l.en]))
        }
    };
})();
