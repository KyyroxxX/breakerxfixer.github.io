/*
 * Núcleo de la máquina Linux de la web (lo usan la terminal, los concursos y Learn).
 *
 * Arranca una imagen Buildroot (Linux 6.8 + BusyBox) con el emulador v86
 * (assets/v86), le instala un Bash 5.2 estático y conecta el puerto serie a
 * xterm.js. Todo se ejecuta en la pestaña: no hay servidor ni red.
 *
 *   const vm = BXFLinux.create({ termEl, onProgress, onReady, onError });
 *   vm.boot();
 *   await vm.writeFile('solucion.sh', texto);   // aparece en /mnt/solucion.sh
 *   vm.run('bash /mnt/solucion.sh');             // lo ve el usuario
 *   const { code, output } = await vm.exec('test -f ~/hecho');  // oculto
 */
(function () {
    const V86_DIR = '/assets/v86/';
    const READY_MARK = '__BXF_READY__';
    const PROMPT = "\\[\\033[38;5;183m\\]root@bxf\\[\\033[0m\\]:\\[\\033[38;5;111m\\]\\w\\[\\033[0m\\]\\$ ";

    const THEME = {
        // Fondo transparente: la imagen o el degradado del contenedor se ven detrás.
        background: 'rgba(0,0,0,0)', foreground: '#e7e5f2', cursor: '#cba6f7', cursorAccent: '#0a0a0f',
        selectionBackground: 'rgba(203,166,247,0.3)',
        black: '#45475a', red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af',
        blue: '#89b4fa', magenta: '#cba6f7', cyan: '#94e2d5', white: '#bac2de',
        brightBlack: '#585b70', brightRed: '#f38ba8', brightGreen: '#a6e3a1', brightYellow: '#f9e2af',
        brightBlue: '#89b4fa', brightMagenta: '#f5c2e7', brightCyan: '#94e2d5', brightWhite: '#ffffff'
    };

    const loadScript = (src) =>
        new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error('No se ha podido cargar ' + src));
            document.head.appendChild(s);
        });

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    /** Descarga con progreso (loaded, total). */
    const fetchBytes = async (url, onProgress) => {
        const res = await fetch(url);
        if (!res.ok || !res.body) throw new Error('No se ha podido descargar ' + url);
        const total = Number(res.headers.get('content-length')) || 0;
        const reader = res.body.getReader();
        const chunks = [];
        let loaded = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value);
            loaded += value.length;
            if (onProgress) onProgress(loaded, total);
        }
        const out = new Uint8Array(loaded);
        let offset = 0;
        chunks.forEach((c) => { out.set(c, offset); offset += c.length; });
        return out;
    };

    function create(options) {
        const opts = Object.assign({ fontSize: 14, welcome: '', onProgress() {}, onReady() {}, onError() {} }, options);
        const vm = { term: null, ready: false, cols: 0, rows: 0 };
        let emulator = null;
        let fit = null;
        let muted = true;        // mientras es true, la salida de la máquina no se pinta
        let waiters = [];        // { mark, resolve } a la espera de un texto en la salida
        let stream = '';
        let execSeq = 0;
        let execChain = Promise.resolve();

        const waitFor = (mark, timeoutMs) =>
            new Promise((resolve, reject) => {
                const waiter = { mark, resolve };
                waiters.push(waiter);
                setTimeout(() => {
                    const i = waiters.indexOf(waiter);
                    if (i === -1) return;
                    waiters.splice(i, 1);
                    reject(new Error('La máquina no ha respondido a tiempo.'));
                }, timeoutMs);
            });

        const onByte = (chunk) => {
            if (!muted && vm.term) vm.term.write(chunk);
            if (!waiters.length) return;
            stream = (stream + chunk).slice(-400);
            waiters = waiters.filter((w) => {
                if (!stream.includes(w.mark)) return true;
                w.resolve();
                return false;
            });
        };

        const openTerminal = () => {
            vm.term = new window.Terminal({
                fontFamily: "'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace",
                fontSize: opts.fontSize,
                lineHeight: 1.35,
                cursorBlink: true,
                cursorStyle: 'bar',
                scrollback: 8000,
                allowTransparency: true,
                theme: THEME
            });
            fit = new window.FitAddon.FitAddon();
            vm.term.loadAddon(fit);
            vm.term.open(opts.termEl);
            // Ctrl+L limpia la pantalla aquí mismo: el navegador se la queda para la barra de
            // direcciones y la shell de la imagen no sabe borrar sin definición de terminal.
            vm.term.attachCustomKeyEventHandler((event) => {
                if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 'l') {
                    event.preventDefault();
                    if (event.type === 'keydown') vm.clear();
                    return false;
                }
                return true;
            });
            vm.term.onData((data) => {
                if (emulator && vm.ready && !muted) emulator.serial0_send(data);
            });
            let timer = null;
            window.addEventListener('resize', () => {
                clearTimeout(timer);
                timer = setTimeout(() => vm.refit(), 150);
            });
            document.addEventListener('fullscreenchange', () => setTimeout(() => vm.refit(), 200));
        };

        const measure = () => {
            try { fit.fit(); } catch (_) { /* aún sin tamaño */ }
            vm.cols = vm.term.cols;
            vm.rows = vm.term.rows;
        };

        /** Ajusta la terminal al hueco disponible y se lo comunica a la shell. */
        vm.refit = () => {
            if (!vm.term) return;
            const before = vm.cols + 'x' + vm.rows;
            measure();
            if (vm.ready && before !== vm.cols + 'x' + vm.rows) {
                vm.exec('stty cols ' + vm.cols + ' rows ' + vm.rows).catch(() => {});
            }
            if (opts.onResize) opts.onResize(vm.cols, vm.rows);
        };

        vm.setFontSize = (size) => {
            if (!vm.term) return;
            vm.term.options.fontSize = size;
            vm.refit();
        };

        /** Envía texto tal cual a la shell (como si se tecleara). */
        vm.send = (text) => {
            if (emulator && vm.ready) emulator.serial0_send(text);
        };

        /** Ejecuta un comando a la vista del usuario. */
        vm.run = (cmd) => {
            vm.send('\x15' + cmd + '\n');
            if (vm.term) vm.term.focus();
        };

        /** Escribe un archivo que la máquina ve en /mnt/<nombre>. */
        vm.writeFile = async (name, data) => {
            const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
            await emulator.create_file('/' + String(name).replace(/^\/+/, ''), bytes);
        };

        vm.readFile = async (name) => {
            const bytes = await emulator.read_file('/' + String(name).replace(/^\/+/, ''));
            return new TextDecoder().decode(bytes);
        };

        /**
         * Ejecuta un comando sin que se vea en pantalla y devuelve su salida y
         * su código de salida. Las llamadas se encadenan: nunca hay dos a la vez.
         */
        vm.exec = (cmd, timeoutMs) => {
            const job = execChain.then(async () => {
                if (!vm.ready) throw new Error('La máquina no está lista.');
                const id = ++execSeq;
                const mark = '__BXF_DONE_' + id + '__';
                const wasMuted = muted;
                muted = true;
                try {
                    const done = waitFor(mark, timeoutMs || 15000);
                    emulator.serial0_send(
                        '\x15 { ' + cmd + '\n} >/mnt/.bxf_out 2>&1; echo $? >/mnt/.bxf_rc; echo ' +
                        "'__BXF_DONE_'" + id + "'__'\n"
                    );
                    await done;
                    await sleep(120); // deja pasar el prompt que la shell pinta después
                    const output = await vm.readFile('.bxf_out').catch(() => '');
                    const code = Number((await vm.readFile('.bxf_rc').catch(() => '1')).trim());
                    return { code: Number.isNaN(code) ? 1 : code, output };
                } finally {
                    muted = wasMuted;
                }
            });
            execChain = job.catch(() => {});
            return job;
        };

        /** Limpia la pantalla y deja la línea que se está escribiendo arriba del todo. */
        vm.clear = () => { if (vm.term) vm.term.clear(); };

        vm.focus = () => {
            if (vm.term) vm.term.focus();
        };

        vm.destroy = () => {
            vm.ready = false;
            waiters = [];
            if (emulator) {
                try { emulator.destroy(); } catch (_) { /* ya parada */ }
                emulator = null;
            }
        };

        vm.restart = () => {
            vm.destroy();
            if (vm.term) vm.term.reset();
            return vm.boot();
        };

        vm.boot = async () => {
            muted = true;
            vm.ready = false;
            stream = '';
            try {
                if (typeof WebAssembly !== 'object') throw new Error('Este navegador no admite WebAssembly.');
                opts.onProgress(3, 'emulator');
                if (!vm.term) openTerminal();
                if (!window.V86) await loadScript(V86_DIR + 'libv86.js');

                // Bash se descarga en paralelo con el arranque del núcleo.
                const bashBytes = fetchBytes(V86_DIR + 'bash-static.bin');
                bashBytes.catch(() => {});
                const profileBytes = fetchBytes(V86_DIR + 'profile.sh');
                profileBytes.catch(() => {});

                const firstPrompt = waitFor('~% ', 90000);
                emulator = new window.V86({
                    wasm_path: V86_DIR + 'v86.wasm',
                    memory_size: 128 * 1024 * 1024,
                    vga_memory_size: 2 * 1024 * 1024,
                    bios: { url: V86_DIR + 'seabios.bin' },
                    vga_bios: { url: V86_DIR + 'vgabios.bin' },
                    bzimage: { url: V86_DIR + 'buildroot-bzimage68.bin' },
                    cmdline: 'tsc=reliable mitigations=off random.trust_cpu=on console=ttyS0',
                    filesystem: {},
                    autostart: true,
                    disable_keyboard: true,
                    disable_mouse: true
                });
                const decoder = new TextDecoder();
                emulator.add_listener('serial0-output-byte', (byte) => {
                    onByte(decoder.decode(new Uint8Array([byte]), { stream: true }));
                });
                emulator.add_listener('download-progress', (e) => {
                    if (!e || !e.total || !/bzimage/.test(e.file_name || '')) return;
                    opts.onProgress(8 + (e.loaded / e.total) * 57, 'image', e.loaded, e.total);
                });
                emulator.add_listener('emulator-ready', () => opts.onProgress(68, 'kernel'));

                await firstPrompt;
                opts.onProgress(86, 'shell');
                await emulator.create_file('/.bxf_bash', await bashBytes);
                await emulator.create_file('/.bxf_profile', await profileBytes);

                measure();
                const ready = waitFor(READY_MARK, 30000);
                emulator.serial0_send(
                    ' cp /mnt/.bxf_bash /bin/bash && chmod 755 /bin/bash && rm -f /mnt/.bxf_bash; ' +
                    'hostname bxf; mkdir -p /root; export HOME=/root SHELL=/bin/bash; cd; exec bash --norc\n'
                );
                await sleep(400);
                emulator.serial0_send(
                    " export PS1='" + PROMPT + "' HISTCONTROL=ignoreboth; . /mnt/.bxf_profile; rm -f /mnt/.bxf_profile; " +
                    'stty cols ' + vm.cols + ' rows ' + vm.rows + " 2>/dev/null; echo '__BXF_'READY'__'\n"
                );
                await ready;
                await sleep(150);

                vm.term.reset();
                if (opts.welcome) vm.term.write('\x1b[38;5;245m' + opts.welcome + '\x1b[0m\r\n\r\n');
                vm.ready = true;
                muted = false;
                emulator.serial0_send('\n');
                opts.onProgress(100, 'ready');
                opts.onReady(vm);
            } catch (err) {
                opts.onError(err);
            }
        };

        return vm;
    }

    window.BXFLinux = { create };
})();
