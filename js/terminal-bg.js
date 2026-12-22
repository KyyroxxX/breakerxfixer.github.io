/*
 * Fondo de la terminal.
 *
 * Pone una imagen o un degradado detrás del texto de todas las terminales de
 * la web (portada, terminal, Learn y sala de reto). Cada persona puede elegir
 * un fondo de la galería o subir su propia imagen; la elección se guarda en
 * este navegador (localStorage) y vale para todas sus terminales.
 *
 * La imagen va en la variable CSS --term-bg-image y un velo oscuro por encima
 * (--term-bg-dim) mantiene el texto legible; de eso se encarga el CSS.
 */
(function () {
    'use strict';
    const KEY = 'bxf_term_bg';
    const root = document.documentElement;
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);

    // Galería: degradados cuidados listos para usar, sin subir nada.
    const PRESETS = {
        aurora: ['Aurora', 'radial-gradient(120% 120% at 15% 0%, rgba(203,166,247,0.30), transparent 55%), radial-gradient(120% 120% at 100% 100%, rgba(137,180,250,0.28), transparent 55%), linear-gradient(135deg, #12101c, #0a0a0f)'],
        rojo: ['Breaker', 'radial-gradient(130% 120% at 0% 0%, rgba(243,139,168,0.30), transparent 55%), radial-gradient(120% 120% at 100% 90%, rgba(203,166,247,0.20), transparent 60%), linear-gradient(140deg, #180f14, #0a0a0f)'],
        azul: ['Fixer', 'radial-gradient(130% 120% at 100% 0%, rgba(137,180,250,0.32), transparent 55%), radial-gradient(120% 120% at 0% 100%, rgba(148,226,213,0.18), transparent 60%), linear-gradient(140deg, #0e1420, #0a0a0f)'],
        matrix: ['Matrix', 'repeating-linear-gradient(0deg, rgba(166,227,161,0.06) 0 2px, transparent 2px 4px), radial-gradient(120% 120% at 50% 0%, rgba(166,227,161,0.16), transparent 60%), linear-gradient(180deg, #0a120c, #070a08)'],
        rejilla: ['Rejilla', 'linear-gradient(rgba(203,166,247,0.08) 1px, transparent 1px) 0 0/26px 26px, linear-gradient(90deg, rgba(203,166,247,0.08) 1px, transparent 1px) 0 0/26px 26px, linear-gradient(160deg, #12101a, #0a0a0f)'],
        atardecer: ['Atardecer', 'radial-gradient(130% 130% at 50% 120%, rgba(250,179,135,0.30), transparent 55%), radial-gradient(120% 120% at 20% 0%, rgba(245,194,231,0.22), transparent 55%), linear-gradient(160deg, #1a1016, #0a0a0f)']
    };
    const DEFAULT = 'aurora';

    function read() {
        try {
            const raw = localStorage.getItem(KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) { /* vacío o inválido */ }
        return { type: 'preset', value: DEFAULT, dim: 0.82 };
    }

    function apply(cfg) {
        const c = cfg || read();
        const image = c.type === 'image' && c.value
            ? 'url("' + c.value + '")'
            : (PRESETS[c.value] || PRESETS[DEFAULT])[1];
        root.style.setProperty('--term-bg-image', image);
        root.style.setProperty('--term-bg-dim', String(c.dim == null ? 0.82 : c.dim));
        root.classList.toggle('has-term-image', c.type === 'image' && !!c.value);
    }

    function save(cfg) {
        try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* almacenamiento lleno */ }
        apply(cfg);
        pushToAccount(cfg);
    }

    // ---------- Sincronización con la cuenta ----------
    // Con sesión iniciada, el fondo se guarda también en el perfil para que no
    // se pierda al cambiar de equipo. localStorage sigue siendo la copia local
    // inmediata y la que vale sin sesión.
    let accountReady = false;
    async function sbClient() {
        for (let i = 0; i < 40 && !window._sbClient; i++) await new Promise((r) => setTimeout(r, 150));
        return window._sbClient || null;
    }
    async function syncFromAccount() {
        const sb = await sbClient();
        if (!sb) return;
        try {
            const { data: sess } = await sb.auth.getSession();
            if (!sess || !sess.session) return;
            accountReady = true;
            const { data } = await sb.rpc('bxf_get_prefs');
            const cfg = data && data.term_bg;
            if (cfg && cfg.type) {
                try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* vacío */ }
                apply(cfg);
                markActive();
            }
        } catch (_) { /* sin red o sin la función aún: se queda la copia local */ }
    }
    async function pushToAccount(cfg) {
        if (!accountReady || !window._sbClient) return;
        try { await window._sbClient.rpc('bxf_set_pref', { p_key: 'term_bg', p_value: cfg }); } catch (_) { /* se reintenta al próximo cambio */ }
    }

    // Reduce la imagen subida para que quepa en localStorage y cargue rápida.
    function shrink(file, cb) {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const max = 1600;
                let { width: w, height: h } = img;
                if (w > max || h > max) { const r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
                const cv = document.createElement('canvas');
                cv.width = w; cv.height = h;
                cv.getContext('2d').drawImage(img, 0, 0, w, h);
                cb(cv.toDataURL('image/jpeg', 0.82));
            };
            img.onerror = () => cb(null);
            img.src = reader.result;
        };
        reader.onerror = () => cb(null);
        reader.readAsDataURL(file);
    }

    // ---------- Selector ----------
    let dialog = null;
    function buildDialog() {
        if (dialog) return dialog;
        dialog = document.createElement('div');
        dialog.className = 'termbg-overlay';
        dialog.hidden = true;
        dialog.innerHTML =
            '<div class="termbg" role="dialog" aria-modal="true" aria-labelledby="termbg-title">' +
            '<header class="termbg__head"><h2 id="termbg-title">' + tr('Fondo de la terminal', 'Terminal background') + '</h2>' +
            '<button type="button" class="termbg__close" aria-label="' + tr('Cerrar', 'Close') + '">×</button></header>' +
            '<div class="termbg__grid" id="termbg-grid"></div>' +
            '<div class="termbg__row">' +
            '<label class="btn btn--sm termbg__upload">' + tr('Subir imagen', 'Upload image') +
            '<input type="file" accept="image/*" hidden id="termbg-file"></label>' +
            '<button type="button" class="btn btn--sm btn--quiet" id="termbg-reset">' + tr('Quitar imagen', 'Remove image') + '</button>' +
            '</div>' +
            '<label class="termbg__dim"><span>' + tr('Oscurecer el fondo', 'Darken background') + '</span>' +
            '<input type="range" id="termbg-dim" min="0.3" max="0.95" step="0.01"></label>' +
            '<p class="termbg__note">' + tr('Se guarda en este navegador.', 'Saved in this browser.') + '</p>' +
            '</div>';
        document.body.appendChild(dialog);

        const grid = dialog.querySelector('#termbg-grid');
        Object.entries(PRESETS).forEach(([k, [name, css]]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'termbg__opt';
            b.dataset.preset = k;
            b.style.background = css;
            b.title = name;
            b.innerHTML = '<span>' + name + '</span>';
            b.addEventListener('click', () => {
                const cur = read();
                save({ type: 'preset', value: k, dim: cur.dim });
                markActive();
            });
            grid.appendChild(b);
        });

        dialog.querySelector('.termbg__close').addEventListener('click', close);
        dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dialog.hidden) close(); });

        dialog.querySelector('#termbg-file').addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            if (file.size > 8 * 1024 * 1024) { window.alert(tr('La imagen es muy grande (máximo 8 MB).', 'Image too large (8 MB max).')); return; }
            shrink(file, (dataUrl) => {
                if (!dataUrl) { window.alert(tr('No se ha podido leer la imagen.', 'Could not read the image.')); return; }
                try {
                    save({ type: 'image', value: dataUrl, dim: read().dim });
                    markActive();
                } catch (_) {
                    window.alert(tr('No hay espacio para guardar una imagen tan grande. Prueba con una más pequeña.', 'Not enough space to store such a large image. Try a smaller one.'));
                }
            });
            e.target.value = '';
        });

        dialog.querySelector('#termbg-reset').addEventListener('click', () => {
            save({ type: 'preset', value: DEFAULT, dim: read().dim });
            markActive();
        });

        const dim = dialog.querySelector('#termbg-dim');
        dim.addEventListener('input', () => {
            const cur = read();
            save({ type: cur.type, value: cur.value, dim: Number(dim.value) });
        });

        return dialog;
    }

    function markActive() {
        if (!dialog) return;
        const cur = read();
        dialog.querySelectorAll('.termbg__opt').forEach((b) => {
            b.classList.toggle('is-active', cur.type === 'preset' && b.dataset.preset === cur.value);
        });
        dialog.querySelector('#termbg-dim').value = String(cur.dim == null ? 0.82 : cur.dim);
    }

    function open() {
        buildDialog();
        markActive();
        dialog.hidden = false;
    }
    function close() { if (dialog) dialog.hidden = true; }

    // Botón automático en las barras de terminal que lo tengan.
    function mountButton() {
        document.querySelectorAll('.tty__topbar, .terminal-topbar, .tty__bar').forEach((bar) => {
            if (bar.querySelector('.termbg-btn')) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'termbg-btn';
            btn.textContent = tr('Fondo', 'Background');
            btn.title = tr('Cambiar el fondo de la terminal', 'Change the terminal background');
            btn.addEventListener('click', open);
            const actions = bar.querySelector('.tty__actions, .terminal-topbar__actions') || bar;
            actions.appendChild(btn);
        });
    }

    window.BXFTermBG = { apply, open, read };
    apply();
    syncFromAccount();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountButton);
    else mountButton();
    // Si cambia en otra pestaña o en la página contenedora, se refleja aquí.
    window.addEventListener('storage', (e) => { if (e.key === KEY) apply(); });
})();
