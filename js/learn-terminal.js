/*
 * Terminal de una lección de Learn (learn-terminal.html, incrustada en learn.html).
 *
 * Es un Linux real con Bash (js/linux-vm.js). learn.html le habla por
 * postMessage:
 *   SUBMIT_CHALLENGE          comprobar el objetivo con lo hecho en la terminal
 *   BASH_LEARN_SUBMIT {content}   aplicar el código del editor y comprobar
 *   REQUEST_CHALLENGE_HINT    pedir la pista
 *   SET_LESSON {lesson}       pasar a otra lección sin reiniciar la máquina
 *   SET_FONT {size}           cambiar el tamaño de letra
 * y recibe CHALLENGE_SUCCESS, BASH_LEARN_RESULT {ok, hint} o CHALLENGE_HINT.
 *
 * La comprobación hace una foto de los archivos de ~ en la máquina, se la pasa
 * al validador de la lección (js/learn-lessons.js) y exige además los comandos
 * o construcciones clave de ese ejercicio.
 */
(function () {
    const ORIGIN = window.location.origin;
    const HOME = '/home/entity';
    const params = new URLSearchParams(window.location.search);
    let modId = (params.get('lesson') || params.get('m') || '').toUpperCase();
    const lessons = window.BXF_LESSONS;
    const $ = (id) => document.getElementById(id);
    if (!window.BXFLinux || !lessons) return;

    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const post = (msg) => window.parent.postMessage(msg, ORIGIN);

    const STEP = {
        emulator: ['descargando el emulador…', 'downloading the emulator…'],
        image: ['descargando Linux', 'downloading Linux'],
        kernel: ['iniciando el núcleo…', 'starting the kernel…'],
        shell: ['instalando Bash…', 'installing Bash…']
    };

    // Archivos de partida de las lecciones (los mismos que traía el entorno anterior).
    const SEED = [
        'bxf_seed() { mkdir -p ' + HOME + '/ctf && cd ' + HOME + '/ctf || return',
        'printf "%s\\n" "Jan 10 12:00:00 archlinux kernel: boot" "Jan 10 12:01:22 archlinux sshd: contact admin@bxf.local for access" "Jan 10 12:02:01 archlinux app: notify user@example.com done" > syslog.log',
        'printf "%s\\n" "# Main BXF config" "PORT=8080" "# TLS disabled in lab" "MODE=ctf" > app.conf',
        'echo \'{"key":"secret_value","ok":true}\' > data.json',
        'echo "alpha beta alpha gamma beta" > input',
        'printf "%s\\n" "OWNER=root" "ROLE=system" > system.cfg',
        'dd if=/dev/zero of=.bigsecret bs=1024 count=1100 2>/dev/null',
        'chown -R entity ' + HOME + ' 2>/dev/null; chown root system.cfg 2>/dev/null; }'
    ].join('; ').replace('|| return;', '|| return 1;');

    const vm = window.BXFLinux.create({
        termEl: $('tty-term'),
        fontSize: Math.min(26, Math.max(11, Number(localStorage.getItem('bxf_learn_font')) || 16)),
        welcome: tr(
            'Linux real con Bash. Trabaja en ~/ctf y pulsa «Comprobar objetivo» cuando termines.',
            'A real Linux with Bash. Work in ~/ctf and press "Check objective" when you are done.'
        ),
        onProgress(pct, step, loaded, total) {
            $('tty-boot-fill').style.width = Math.round(pct) + '%';
            if (!STEP[step]) return;
            const text = tr(STEP[step][0], STEP[step][1]);
            $('tty-boot-step').textContent = step === 'image' && total
                ? text + ' · ' + (loaded / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB'
                : text;
        },
        async onReady() {
            await vm.exec(SEED).catch(() => {});
            await vm.exec('adduser -D -H entity 2>/dev/null; export HOME=' + HOME + '; bxf_seed; cd ~/ctf').catch(() => {});
            vm.send("\n");
            $('tty-boot').classList.add('is-done');
            vm.focus();
        },
        onError(err) {
            $('tty-boot').classList.add('is-error');
            $('tty-boot-title').textContent = tr('No ha podido arrancar', 'Could not boot');
            $('tty-boot-step').textContent = String((err && err.message) || err);
            $('tty-retry').hidden = false;
        }
    });
    $('tty-retry').addEventListener('click', () => {
        $('tty-retry').hidden = true;
        $('tty-boot').classList.remove('is-error', 'is-done');
        vm.restart();
    });

    /**
     * Foto de los archivos de ~ en la forma que esperan los validadores:
     * { ruta: [líneas] }. Se listan todos; solo se lee el contenido de los de
     * texto y tamaño razonable.
     */
    const snapshot = async () => {
        const { output } = await vm.exec(
            '( cd ' + HOME + ' 2>/dev/null && find . -type f 2>/dev/null | head -400 | ' +
            'while IFS= read -r f; do printf \'\\001FILE %s\\n\' "${f#./}"; ' +
            '[ "$(wc -c < "$f")" -lt 65536 ] && grep -Iq . "$f" 2>/dev/null && cat "$f"; printf \'\\n\'; done )',
            20000
        );
        const files = {};
        output.split('\x01FILE ').slice(1).forEach((chunk) => {
            const nl = chunk.indexOf('\n');
            if (nl === -1) return;
            const lines = chunk.slice(nl + 1).split('\n');
            while (lines.length && lines[lines.length - 1] === '') lines.pop();
            files[HOME + '/' + chunk.slice(0, nl)] = lines;
        });
        return files;
    };

    const say = (text, color) => {
        if (vm.term) vm.term.write('\r\n\x1b[' + color + 'm' + text + '\x1b[0m\r\n');
        vm.send('\n');
    };

    const missingText = (missing) =>
        (modId.startsWith('LX-')
            ? tr('En este ejercicio tienes que usar: ', 'In this exercise you have to use: ')
            : tr('A tu código le falta: ', 'Your code is missing: ')) + missing.join(' · ');

    /**
     * Texto donde buscar lo obligatorio: los comandos tecleados (lecciones de
     * Linux) o el código (lecciones de Bash: el del editor, y si está vacío el
     * archivo de la lección o lo tecleado en la terminal).
     */
    const sourceFor = async (files, code) => {
        const typed = async () => (await vm.exec('history | tail -400')).output.replace(/^\s*\d+\s+/gm, '');
        if (modId.startsWith('LX-')) return typed();
        if (String(code || '').trim()) return code;
        const cfg = lessons.bashMap[modId] || {};
        const saved = cfg.kind === 'file' ? (files[HOME + '/ctf/' + cfg.file] || []).join('\n') : '';
        return saved.trim() ? saved : typed();
    };

    /** Comprueba el objetivo y avisa a learn.html. `code` es el texto del editor en las lecciones de Bash. */
    const check = async (code) => {
        const lesson = lessons.db[modId];
        if (!lesson || !lesson.validator) {
            post({ type: 'BASH_LEARN_RESULT', ok: false, hint: tr('Esta lección no tiene comprobación.', 'This lesson has no check.') });
            return;
        }
        let ok = false;
        let missing = [];
        try {
            const files = await snapshot();
            ok = !!lesson.validator(files, HOME + '/ctf');
            if (ok) missing = lessons.keyRules(modId, await sourceFor(files, code));
        } catch (_) {
            ok = false;
        }
        if (ok && !missing.length) {
            say(tr('✓ Objetivo conseguido.', '✓ Objective complete.'), '32');
            post({ type: 'CHALLENGE_SUCCESS', modId });
            return;
        }
        const hint = missing.length ? missingText(missing) : (lesson.hint || '');
        say(tr('✗ Todavía no. ', '✗ Not yet. ') + hint, '33');
        post({ type: 'BASH_LEARN_RESULT', ok: false, hint });
    };

    /** Lecciones de Bash: escribe el código del editor en la máquina, lo ejecuta y comprueba. */
    const applyEditor = async (content) => {
        const cfg = lessons.bashMap[modId];
        if (!cfg) return;
        await vm.exec('cd /; rm -rf ' + HOME + '/ctf; bxf_seed');
        const name = cfg.kind === 'file' ? cfg.file : '.learn_submit.sh';
        await vm.writeFile('.bxf_learn', String(content).replace(/\r\n/g, '\n'));
        await vm.exec('cp /mnt/.bxf_learn ' + HOME + '/ctf/' + name + '; chmod +x ' + HOME + '/ctf/' + name);
        const command = cfg.kind === 'file' ? cfg.postRun : 'bash .learn_submit.sh';
        if (!command) return;
        // Sin entrada interactiva y con límite de tiempo: un script que espera teclado no bloquea la comprobación.
        const { output } = await vm.exec('cd ' + HOME + '/ctf && timeout 10 ' + command + ' </dev/null', 20000);
        if (output.trim() && vm.term) vm.term.write('\r\n' + output.replace(/\n/g, '\r\n'));
    };

    let checking = false;
    window.addEventListener('message', async (event) => {
        if (event.origin !== ORIGIN || event.source !== window.parent) return;
        const data = event.data || {};
        if (data.type === 'SET_FONT') {
            const size = Math.min(26, Math.max(11, Number(data.size) || 16));
            if (vm.term) vm.setFontSize(size);
            return;
        }
        if (data.type === "SET_LESSON") {
            modId = String(data.lesson || "").toUpperCase();
            if (vm.ready) {
                await vm.exec("cd /; rm -rf " + HOME + "; history -c; bxf_seed").catch(() => {});
                if (vm.term) vm.term.reset();
                vm.send("\n");
                vm.focus();
            }
            return;
        }
        if (data.type === 'REQUEST_CHALLENGE_HINT') {
            const lesson = lessons.db[modId];
            post({ type: 'CHALLENGE_HINT', modId, hint: (lesson && lesson.hint) || '', title: (lesson && lesson.title) || '' });
            return;
        }
        if (data.type !== 'SUBMIT_CHALLENGE' && data.type !== 'BASH_LEARN_SUBMIT') return;
        if (checking) return;
        if (!vm.ready) {
            post({ type: 'BASH_LEARN_RESULT', ok: false, hint: tr('La máquina todavía está arrancando.', 'The machine is still booting.') });
            return;
        }
        checking = true;
        try {
            const content = data.type === 'BASH_LEARN_SUBMIT' && data.content != null ? String(data.content) : '';
            if (content.trim()) await applyEditor(content);
            await check(content);
        } catch (err) {
            post({ type: 'BASH_LEARN_RESULT', ok: false, hint: String((err && err.message) || err) });
        } finally {
            checking = false;
        }
    });

    window.bxfTerminal = vm;
    vm.boot();
})();
