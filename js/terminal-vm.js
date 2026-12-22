/*
 * Terminal de la web (terminal.html): interfaz de la máquina Linux.
 * La máquina en sí (emulador, Bash, puerto serie) está en js/linux-vm.js.
 */
(function () {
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
    if (!termEl || !windowEl || !window.BXFLinux) return;

    const T = {
        es: {
            off: 'apagada', booting: 'arrancando', ready: 'encendida', error: 'error',
            bootTitle: 'Arrancando Linux', errorTitle: 'No ha podido arrancar',
            emulator: 'descargando el emulador…', image: 'descargando Linux', kernel: 'iniciando el núcleo…',
            shell: 'instalando Bash…',
            welcome: 'Linux real con Bash, dentro de tu navegador. Nada de lo que hagas aquí sale de tu equipo.'
        },
        en: {
            off: 'off', booting: 'booting', ready: 'running', error: 'error',
            bootTitle: 'Booting Linux', errorTitle: 'Could not boot',
            emulator: 'downloading the emulator…', image: 'downloading Linux', kernel: 'starting the kernel…',
            shell: 'installing Bash…',
            welcome: 'A real Linux with Bash, inside your browser. Nothing you do here leaves your computer.'
        }
    };
    const t = () => T[document.documentElement.lang === 'en' ? 'en' : 'es'];

    let bootedAt = 0;
    let fontSize = Math.min(22, Math.max(11, Number(localStorage.getItem(FONT_KEY)) || 14));

    const setState = (state) => {
        stateEl.dataset.state = state;
        stateEl.textContent = t()[state];
    };

    const vm = window.BXFLinux.create({
        termEl,
        fontSize,
        welcome: t().welcome,
        onProgress(pct, step, loaded, total) {
            bootFill.style.width = Math.round(pct) + '%';
            bootBar.setAttribute('aria-valuenow', String(Math.round(pct)));
            if (step === 'image' && total) {
                const mb = (n) => (n / 1048576).toFixed(1);
                bootStep.textContent = t().image + ' · ' + mb(loaded) + ' / ' + mb(total) + ' MB';
            } else if (t()[step] && step !== 'ready') {
                bootStep.textContent = t()[step];
            }
        },
        onResize(cols, rows) {
            sizeEl.textContent = cols + '×' + rows;
        },
        onReady() {
            bootedAt = Date.now();
            setState('ready');
            bootEl.classList.add('is-done');
            sizeEl.textContent = vm.cols + '×' + vm.rows;
            vm.focus();
        },
        onError(err) {
            setState('error');
            bootEl.classList.remove('is-done');
            bootEl.classList.add('is-error');
            bootTitle.textContent = t().errorTitle;
            bootStep.textContent = String((err && err.message) || err);
            retryBtn.hidden = false;
        }
    });

    const start = (restart) => {
        retryBtn.hidden = true;
        bootEl.classList.remove('is-error', 'is-done');
        bootTitle.textContent = t().bootTitle;
        setState('booting');
        return restart ? vm.restart() : vm.boot();
    };

    const setFont = (size) => {
        fontSize = Math.min(22, Math.max(11, size));
        try { localStorage.setItem(FONT_KEY, String(fontSize)); } catch (_) { /* sin almacenamiento */ }
        vm.setFontSize(fontSize);
    };
    $('tty-font-down').addEventListener('click', () => setFont(fontSize - 1));
    $('tty-font-up').addEventListener('click', () => setFont(fontSize + 1));
    $('tty-clear').addEventListener('click', () => { vm.clear(); vm.focus(); });
    $('tty-restart').addEventListener('click', () => start(true));
    retryBtn.addEventListener('click', () => start(true));
    $('tty-fullscreen').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (windowEl.requestFullscreen) windowEl.requestFullscreen().catch(() => {});
    });
    document.querySelectorAll('#tty-try [data-cmd]').forEach((btn) => {
        btn.addEventListener('click', () => vm.run(btn.dataset.cmd));
    });

    setInterval(() => {
        if (!vm.ready) return;
        const s = Math.floor((Date.now() - bootedAt) / 1000);
        const pad = (n) => String(n).padStart(2, '0');
        uptimeEl.textContent = (s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
    }, 1000);

    // Accesible desde la consola del navegador para quien quiera trastear.
    window.bxfTerminal = vm;

    setState('off');
    start(false);
})();
