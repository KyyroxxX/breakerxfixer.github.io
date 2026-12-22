/*
 * Lección abierta de Learn: tamaño de la terminal.
 *
 *  - A− / A+ cambian el tamaño de letra de la terminal (se recuerda).
 *  - El tirador entre el editor y la terminal reparte la altura (se recuerda).
 *  - «Ampliar» deja la terminal a pantalla completa dentro de la lección.
 */
(function () {
    const FONT_KEY = 'bxf_learn_font';
    const SPLIT_KEY = 'bxf_learn_term_h';
    const column = document.getElementById('ite-practice-column');
    const iframe = document.getElementById('terminal-iframe');
    const pane = column && column.querySelector('.pane-terminal');
    const bar = pane && pane.querySelector('.pane-terminal__bar');
    if (!column || !iframe || !pane || !bar) return;

    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);

    // ---------- Tamaño de letra ----------
    let font = Math.min(26, Math.max(11, Number(localStorage.getItem(FONT_KEY)) || 16));
    const sendFont = () => {
        try { localStorage.setItem(FONT_KEY, String(font)); } catch (_) { /* sin almacenamiento */ }
        if (iframe.contentWindow) iframe.contentWindow.postMessage({ type: 'SET_FONT', size: font }, window.location.origin);
    };
    const setFont = (size) => { font = Math.min(26, Math.max(11, size)); sendFont(); };

    const tools = document.createElement('div');
    tools.className = 'pane-terminal__tools';
    tools.innerHTML =
        '<button type="button" class="pane-terminal__btn" data-act="down" title="' + tr('Letra más pequeña', 'Smaller text') + '">A−</button>' +
        '<button type="button" class="pane-terminal__btn" data-act="up" title="' + tr('Letra más grande', 'Larger text') + '">A+</button>' +
        '<button type="button" class="pane-terminal__btn" data-act="max" aria-pressed="false">' + tr('Ampliar', 'Expand') + '</button>';
    bar.appendChild(tools);
    tools.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        if (btn.dataset.act === 'down') setFont(font - 1);
        if (btn.dataset.act === 'up') setFont(font + 1);
        if (btn.dataset.act === 'max') {
            const on = !document.body.classList.contains('ite-term-max');
            document.body.classList.toggle('ite-term-max', on);
            btn.setAttribute('aria-pressed', String(on));
            btn.textContent = on ? tr('Reducir', 'Shrink') : tr('Ampliar', 'Expand');
        }
    });
    // La terminal se carga en un iframe: al terminar de cargar se le pasa el tamaño guardado.
    iframe.addEventListener('load', sendFont);

    // ---------- Tirador entre el editor y la terminal ----------
    const splitter = document.createElement('div');
    splitter.className = 'ite-splitter';
    splitter.setAttribute('role', 'separator');
    splitter.setAttribute('aria-orientation', 'horizontal');
    splitter.title = tr('Arrastra para repartir el espacio', 'Drag to resize');
    column.insertBefore(splitter, pane);

    const applyHeight = (px) => {
        const max = column.clientHeight - 250; // el editor conserva sitio para sus botones
        const h = Math.max(140, Math.min(max > 140 ? max : 140, px));
        column.style.setProperty('--term-h', h + 'px');
        return h;
    };
    const saved = Number(localStorage.getItem(SPLIT_KEY));
    if (saved > 0) column.style.setProperty('--term-h', saved + 'px');

    splitter.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        splitter.setPointerCapture(e.pointerId);
        document.body.classList.add('ite-resizing'); // el iframe deja de capturar el ratón mientras se arrastra
        const move = (ev) => {
            const h = applyHeight(column.getBoundingClientRect().bottom - ev.clientY);
            try { localStorage.setItem(SPLIT_KEY, String(Math.round(h))); } catch (_) { /* sin almacenamiento */ }
        };
        const up = () => {
            document.body.classList.remove('ite-resizing');
            splitter.removeEventListener('pointermove', move);
            splitter.removeEventListener('pointerup', up);
            splitter.removeEventListener('pointercancel', up);
        };
        splitter.addEventListener('pointermove', move);
        splitter.addEventListener('pointerup', up);
        splitter.addEventListener('pointercancel', up);
    });
})();
