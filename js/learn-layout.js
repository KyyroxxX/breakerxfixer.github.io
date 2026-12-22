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

    // ---------- Tiradores para redimensionar ----------
    const COL_KEY = 'bxf_learn_split';   // ancho de la columna izquierda (%)
    const EDIT_KEY = 'bxf_learn_edit_h'; // altura del editor (%)
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    // Restaura lo guardado
    const savedCol = Number(localStorage.getItem(COL_KEY));
    if (savedCol >= 25 && savedCol <= 75) document.body.style.setProperty('--ite-split', savedCol + '%');
    const savedEdit = Number(localStorage.getItem(EDIT_KEY));
    if (savedEdit >= 20 && savedEdit <= 80) document.body.style.setProperty('--ite-editor-h', savedEdit + '%');

    // Arrastre vertical: ancho de la columna izquierda
    function startCol(e) {
        const grid = document.querySelector('.ite-body');
        if (!grid) return;
        e.preventDefault();
        document.body.classList.add('ite-resizing');
        const move = (ev) => {
            const r = grid.getBoundingClientRect();
            const pct = clamp(((ev.clientX - r.left) / r.width) * 100, 28, 72);
            document.body.style.setProperty('--ite-split', pct.toFixed(1) + '%');
        };
        const up = () => {
            document.body.classList.remove('ite-resizing');
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            const cur = document.body.style.getPropertyValue('--ite-split');
            try { localStorage.setItem(COL_KEY, String(parseFloat(cur))); } catch (_) { /* vacío */ }
        };
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
    }

    // Arrastre horizontal: altura del editor dentro de la izquierda
    function startEdit(e) {
        const left = document.querySelector('.ite-left');
        const panel = left && left.querySelector('.bash-learn-panel');
        if (!left || !panel) return;
        e.preventDefault();
        document.body.classList.add('ite-resizing-v');
        const move = (ev) => {
            const r = left.getBoundingClientRect();
            // El editor está abajo: su altura es la distancia del ratón al fondo.
            const pct = clamp(((r.bottom - ev.clientY) / r.height) * 100, 22, 78);
            document.body.style.setProperty('--ite-editor-h', pct.toFixed(1) + '%');
        };
        const up = () => {
            document.body.classList.remove('ite-resizing-v');
            document.removeEventListener('pointermove', move);
            document.removeEventListener('pointerup', up);
            const cur = document.body.style.getPropertyValue('--ite-editor-h');
            try { localStorage.setItem(EDIT_KEY, String(parseFloat(cur))); } catch (_) { /* vacío */ }
        };
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
    }

    // Monta (una vez) los tiradores cuando existen las columnas de la lección.
    function mountResizers() {
        const grid = document.querySelector('.ite-body');
        if (grid && !grid.querySelector('.ite-resizer') && grid.querySelector('.ite-left')) {
            const rz = document.createElement('div');
            rz.className = 'ite-resizer';
            rz.setAttribute('role', 'separator');
            rz.setAttribute('aria-orientation', 'vertical');
            rz.title = tr('Arrastra para redimensionar', 'Drag to resize');
            grid.insertBefore(rz, column);
            rz.addEventListener('pointerdown', startCol);
            rz.addEventListener('dblclick', () => {
                document.body.style.removeProperty('--ite-split');
                try { localStorage.removeItem(COL_KEY); } catch (_) { /* vacío */ }
            });
        }
        const left = document.querySelector('.ite-left');
        const panel = left && left.querySelector('.bash-learn-panel');
        if (left && panel && !left.querySelector('.ite-resizer-h')) {
            const rh = document.createElement('div');
            rh.className = 'ite-resizer-h';
            rh.setAttribute('role', 'separator');
            rh.setAttribute('aria-orientation', 'horizontal');
            rh.title = tr('Arrastra para redimensionar', 'Drag to resize');
            left.insertBefore(rh, panel);
            rh.addEventListener('pointerdown', startEdit);
            rh.addEventListener('dblclick', () => {
                document.body.style.removeProperty('--ite-editor-h');
                try { localStorage.removeItem(EDIT_KEY); } catch (_) { /* vacío */ }
            });
        }
    }

    // La columna izquierda se crea al abrir cada lección: observamos el grid.
    const overlay = document.getElementById('ite-overlay') || document.body;
    const obs = new MutationObserver(() => mountResizers());
    obs.observe(overlay, { childList: true, subtree: true });
    mountResizers();
})();
