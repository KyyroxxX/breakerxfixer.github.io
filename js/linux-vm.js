/*
 * Linux real en el navegador (linux.html).
 * Arranca una imagen Buildroot con el emulador v86 (assets/v86) y conecta su
 * puerto serie a xterm.js. Todo se ejecuta en la pestaña: no hay servidor ni red.
 * El emulador solo se descarga cuando el usuario pulsa «Arrancar Linux».
 */
(function () {
    const V86_DIR = '/assets/v86/';
    const startBtn = document.getElementById('vm-start');
    const restartBtn = document.getElementById('vm-restart');
    const fullscreenBtn = document.getElementById('vm-fullscreen');
    const statusEl = document.getElementById('vm-status');
    const introEl = document.getElementById('vm-intro');
    const termEl = document.getElementById('vm-term');
    if (!startBtn || !termEl) return;

    const TEXT = {
        es: { booting: 'arrancando…', ready: 'encendida', error: 'no ha podido arrancar', loading: 'descargando el emulador…' },
        en: { booting: 'booting…', ready: 'running', error: 'failed to boot', loading: 'downloading the emulator…' }
    };
    let emulator = null;
    let term = null;
    let fit = null;
    let ready = false;

    const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'es');

    const setStatus = (state) => {
        statusEl.dataset.state = state;
        statusEl.textContent = TEXT[lang()][state] || state;
        // El texto ya no lo gestiona el cambio de idioma de main.js.
        statusEl.removeAttribute('data-en');
        statusEl.removeAttribute('data-es');
    };

    const loadScript = (src) =>
        new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error('No se ha podido cargar ' + src));
            document.head.appendChild(s);
        });

    const openTerminal = () => {
        term = new window.Terminal({
            fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace",
            fontSize: 14,
            lineHeight: 1.3,
            cursorBlink: true,
            scrollback: 5000,
            theme: {
                background: '#0a0a0f', foreground: '#e7e5f2', cursor: '#cba6f7', selectionBackground: 'rgba(203,166,247,0.3)',
                red: '#f38ba8', green: '#a6e3a1', yellow: '#f9e2af', blue: '#89b4fa', magenta: '#cba6f7', cyan: '#94e2d5'
            }
        });
        fit = new window.FitAddon.FitAddon();
        term.loadAddon(fit);
        term.open(termEl);
        fit.fit();
        window.addEventListener('resize', () => fit.fit());
        term.onData((data) => {
            if (emulator) emulator.serial0_send(data);
        });
    };

    const boot = async () => {
        startBtn.disabled = true;
        introEl.hidden = true;
        termEl.hidden = false;
        setStatus('loading');
        try {
            if (!term) openTerminal();
            if (!window.V86) await loadScript(V86_DIR + 'libv86.js');
            setStatus('booting');
            ready = false;
            let tail = '';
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
            const decoder = new TextDecoder();
            emulator.add_listener('serial0-output-byte', (byte) => {
                const chunk = decoder.decode(new Uint8Array([byte]), { stream: true });
                term.write(chunk);
                if (ready) return;
                tail = (tail + chunk).slice(-40);
                // La imagen entra sola como root: el primer prompt marca que ya se puede escribir.
                if (/[#%$] $/.test(tail)) {
                    ready = true;
                    setStatus('ready');
                    restartBtn.hidden = false;
                    fullscreenBtn.hidden = false;
                    term.focus();
                }
            });
        } catch (err) {
            setStatus('error');
            term.writeln('\r\n\x1b[31m' + (err && err.message ? err.message : String(err)) + '\x1b[0m');
            startBtn.disabled = false;
        }
    };

    startBtn.addEventListener('click', boot);
    restartBtn.addEventListener('click', () => {
        if (!emulator) return;
        ready = false;
        setStatus('booting');
        term.reset();
        emulator.restart();
    });
    fullscreenBtn.addEventListener('click', () => {
        const box = document.querySelector('.vm');
        if (document.fullscreenElement) document.exitFullscreen();
        else if (box.requestFullscreen) box.requestFullscreen().then(() => setTimeout(() => fit && fit.fit(), 200), () => {});
    });
    document.addEventListener('fullscreenchange', () => setTimeout(() => fit && fit.fit(), 200));
})();
