/*
 * Terminal de la web (terminal.html): un Linux real en el navegador.
 * Arranca una imagen Buildroot (Linux 6.8 + BusyBox) con el emulador v86
 * (assets/v86) y conecta su puerto serie a xterm.js. No hay servidor ni red:
 * todo se ejecuta en la pestaña y nada se guarda al recargar.
 */
(function () {
    const V86_DIR = '/assets/v86/';
    const FONT_KEY = 'bxf_tty_font';
    const $ = (id) => document.getElementById(id);

    const windowEl = $('tty-window');
    const termEl = $('tty-term');
    const stateEl = $('tty-state');
    const bootEl = $('tty-boot');
    const bootTitle = $('tty-boot-title');
    const bootStep = $('tty-boot-step');
    const bootBar = $('tty-boot-bar');
    const bootFill = $('tty-boot-fill');
    const retryBtn = $('tty-retry');
    const sizeEl = $('tty-size');
    const uptimeEl = $('tty-uptime');
    if (!termEl || !windowEl) return;

    const T = {
        es: {
            off: 'apagada', booting: 'arrancando', ready: 'encendida', error: 'error',
            bootTitle: 'Arrancando Linux', errorTitle: 'No ha podido arrancar',
            emulator: 'descargando el emulador…', image: 'descargando Linux', kernel: 'iniciando el núcleo…',
            unsupported: 'Este navegador no admite WebAssembly.',
            welcome: 'Linux real en tu navegador. Escribe help para ver los comandos de la shell.'
        },
        en: {
            off: 'off', booting: 'booting', ready: 'running', error: 'error',
            bootTitle: 'Booting Linux', errorTitle: 'Could not boot',
            emulator: 'downloading the emulator…', image: 'downloading Linux', kernel: 'starting the kernel…',
            unsupported: 'This browser does not support WebAssembly.',
            welcome: 'A real Linux in your browser. Type help to list the shell commands.'
        }
    };
    const t = () => T[document.documentElement.lang === 'en' ? 'en' : 'es'];

    // Lo primero que se envía a la shell: nombre de máquina, prompt con color,
    // pantalla limpia y una línea de bienvenida.
    const shellSetup = () =>
        " hostname bxf 2>/dev/null; cd /root 2>/dev/null; " +
        "export PS1='\\[\\033[38;5;183m\\]root@bxf\\[\\033[0m\\]:\\[\\033[38;5;111m\\]\\w\\[\\033[0m\\]\\$ '; clear; " +
        "printf '\\033[38;5;245m%s\\033[0m\\n\\n' '" + t().welcome + "'\n";

    let emulator = null;
    let term = null;
    let fit = null;
    let ready = false;
    let bootedAt = 0;
    let fontSize = Math.min(22, Math.max(11, Number(localStorage.getItem(FONT_KEY)) || 14));

    const setState = (state) => {
        stateEl.dataset.state = state;
        stateEl.textContent = t()[state];
    };

    const setProgress = (pct, text) => {
        bootFill.style.width = Math.round(pct) + '%';
        bootBar.setAttribute('aria-valuenow', String(Math.round(pct)));
        if (text) bootStep.textContent = text;
    };

    const fail = (message) => {
        setState('error');
        bootEl.classList.remove('is-done');
        bootEl.classList.add('is-error');
        bootTitle.textContent = t().errorTitle;
        bootStep.textContent = message;
        retryBtn.hidden = false;
    };

    const loadScript = (src) =>
        new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error(src));
            document.head.appendChild(s);
        });

    const refit = () => {
        if (!fit || !term) return;
        try {
            fit.fit();
        } catch (_) { /* la ventana aún no tiene tamaño */ }
        sizeEl.textContent = term.cols + '×' + term.rows;
        // La shell no sabe el tamaño de un puerto serie: se lo decimos al cambiar.
        if (ready && emulator) emulator.serial0_send(' stty cols ' + term.cols + ' rows ' + term.rows + ' 2>/dev/null; clear\n');
    };

    const openTerminal = () => {
        term = new window.Terminal({
            fontFamily: "'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace",
            fontSize,
            lineHeight: 1.35,
            cursorBlink: true,
            cursorStyle: 'bar',
            scrollback: 8000,
            theme: {
                background: '#0a0a0f', foreground: '#e7e5f2', cursor: '#cba6f7', cursorAccent: '#0a0a0f',
                selectionBackground: 'rgba(203,166,247,0.3)',
                black: '#45475a', red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af',
                blue: '#89b4fa', magenta: '#cba6f7', cyan: '#94e2d5', white: '#bac2de',
                brightBlack: '#585b70', brightRed: '#f38ba8', brightGreen: '#a6e3a1', brightYellow: '#f9e2af',
                brightBlue: '#89b4fa', brightMagenta: '#f5c2e7', brightCyan: '#94e2d5', brightWhite: '#ffffff'
            }
        });
        fit = new window.FitAddon.FitAddon();
        term.loadAddon(fit);
        term.open(termEl);
        term.onData((data) => {
            if (emulator && ready) emulator.serial0_send(data);
        });
        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(refit, 150);
        });
        document.addEventListener('fullscreenchange', () => setTimeout(refit, 200));
    };

    const onReady = () => {
        ready = true;
        bootedAt = Date.now();
        setState('ready');
        setProgress(100);
        bootEl.classList.add('is-done');
        term.reset();
        try { fit.fit(); } catch (_) { /* sin tamaño */ }
        sizeEl.textContent = term.cols + '×' + term.rows;
        emulator.serial0_send(' stty cols ' + term.cols + ' rows ' + term.rows + ' 2>/dev/null;' + shellSetup());
        setTimeout(() => term.focus(), 300);
    };

    const boot = async () => {
        retryBtn.hidden = true;
        bootEl.classList.remove('is-error', 'is-done');
        bootTitle.textContent = t().bootTitle;
        setState('booting');
        setProgress(4, t().emulator);
        ready = false;
        if (typeof WebAssembly !== 'object') return fail(t().unsupported);
        try {
            if (!term) openTerminal();
            if (!window.V86) await loadScript(V86_DIR + 'libv86.js');
            setProgress(12, t().image + '…');

            let tail = '';
            let quiet = true; // hasta el primer prompt no se enseña el arranque del núcleo
            const decoder = new TextDecoder();
            emulator = new window.V86({
                wasm_path: V86_DIR + 'v86.wasm',
                memory_size: 128 * 1024 * 1024,
                vga_memory_size: 2 * 1024 * 1024,
                bios: { url: V86_DIR + 'seabios.bin' },
                vga_bios: { url: V86_DIR + 'vgabios.bin' },
                bzimage: { url: V86_DIR + 'buildroot-bzimage68.bin' },
                cmdline: 'tsc=reliable mitigations=off random.trust_cpu=on console=ttyS0',
                autostart: true,
                disable_keyboard: true,
                disable_mouse: true
            });

            emulator.add_listener('download-progress', (e) => {
                if (!e || !e.total || !/bzimage/.test(e.file_name || '')) return;
                const mb = (n) => (n / 1048576).toFixed(1);
                setProgress(12 + (e.loaded / e.total) * 63, t().image + ' · ' + mb(e.loaded) + ' / ' + mb(e.total) + ' MB');
            });
            emulator.add_listener('emulator-ready', () => setProgress(80, t().kernel));
            emulator.add_listener('download-error', () => fail(t().image));

            emulator.add_listener('serial0-output-byte', (byte) => {
                const chunk = decoder.decode(new Uint8Array([byte]), { stream: true });
                if (!quiet) {
                    term.write(chunk);
                    return;
                }
                tail = (tail + chunk).slice(-40);
                // La imagen entra sola como root: el primer prompt marca que ya se puede escribir.
                if (/[#%$] $/.test(tail)) {
                    quiet = false;
                    onReady();
                }
            });
        } catch (err) {
            fail(String((err && err.message) || err));
        }
    };

    const restart = () => {
        if (!emulator) return boot();
        try { emulator.destroy(); } catch (_) { /* ya parado */ }
        emulator = null;
        term.reset();
        boot();
    };

    // ---------- Controles ----------
    const setFont = (size) => {
        fontSize = Math.min(22, Math.max(11, size));
        try { localStorage.setItem(FONT_KEY, String(fontSize)); } catch (_) { /* sin almacenamiento */ }
        if (term) {
            term.options.fontSize = fontSize;
            refit();
        }
    };
    $('tty-font-down').addEventListener('click', () => setFont(fontSize - 1));
    $('tty-font-up').addEventListener('click', () => setFont(fontSize + 1));
    $('tty-clear').addEventListener('click', () => {
        if (ready && emulator) emulator.serial0_send('\x0c');
        if (term) term.focus();
    });
    $('tty-restart').addEventListener('click', restart);
    retryBtn.addEventListener('click', restart);
    $('tty-fullscreen').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (windowEl.requestFullscreen) windowEl.requestFullscreen().catch(() => {});
    });
    document.querySelectorAll('#tty-try [data-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!ready || !emulator) return;
            emulator.serial0_send(btn.dataset.cmd + '\n');
            term.focus();
        });
    });

    setInterval(() => {
        if (!ready) return;
        const s = Math.floor((Date.now() - bootedAt) / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        uptimeEl.textContent = (s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
    }, 1000);

    setState('off');
    boot();
})();
