/*
 * Conexión con CiberRuta (https://kyyroxxx.github.io/ciberruta/), la ruta
 * guiada que comparte cuenta con esta web.
 *
 *  - linkFor(reto): enlace a la sesión de CiberRuta que enseña ese reto.
 *  - Perfil público: bloque con el progreso que el usuario haya publicado.
 *  - «Continúa en CiberRuta» para quien tiene sesión iniciada.
 *  - Clasificación de CiberRuta, aparte de la de esta web.
 *
 * Los datos de ciberruta_public los escribe el navegador de cada usuario:
 * no están verificados. Aquí solo se MUESTRAN, siempre escapados; nunca
 * suman puntos ni entran en el ranking de Breaker x Fixer. Si la tabla no
 * existe o no responde, la página sigue igual, sin el bloque.
 */
(function () {
    'use strict';
    const APP = 'https://kyyroxxx.github.io/ciberruta/';
    const step = (id) => APP + '#/paso/' + id;
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const num = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

    // ---------- De un reto a la sesión que lo enseña ----------
    // Primero por etiqueta (lo más concreto); si no, por categoría.
    const BY_TAG = [
        [/sqli|sql/i, 'w-sqli'], [/xss/i, 'w-xss'], [/idor|autorizaci|acceso/i, 'w-access'], [/csrf/i, 'w-csrf'],
        [/ssrf/i, 'w-ssrf'], [/subida|upload/i, 'w-upload'], [/lfi|traversal/i, 'w-lfi'], [/comandos|command/i, 'w-cmdi'],
        [/ssti|plantilla/i, 'w-ssti'], [/jwt|api/i, 'w-api'],
        [/phishing/i, 's20'], [/beaconing|c2/i, 't-beacon'], [/ransomware/i, 't-ransom-resp'],
        [/^hash$|diccionario|^sal$/i, 'p-passwords'], [/^regex$/i, 't-py-regex'], [/^bash$/i, 't-bash'],
        [/^logs$|sudo/i, 't-linux-logs']
    ];
    const BY_CAT = { Web: 'w-owasp', Crypto: 't-hash', Forensics: 't-forensic-light', SOC: 's19', OSINT: 't-osint', Programming: 's30', Rev: 's30' };

    function linkFor(ch) {
        if (!ch) return null;
        const tags = ch.tags || [];
        for (const [re, id] of BY_TAG) if (tags.some((t) => re.test(String(t)))) return step(id);
        const id = BY_CAT[ch.category];
        return id ? step(id) : null;
    }

    // ---------- Lectura de la tabla pública ----------
    async function client() {
        for (let i = 0; i < 40 && !window._sbClient; i++) await new Promise((r) => setTimeout(r, 150));
        return window._sbClient || null;
    }
    async function publicRow(userId) {
        const sb = await client();
        if (!sb || !userId) return null;
        try {
            const { data, error } = await sb.from('ciberruta_public').select('*').eq('user_id', userId).maybeSingle();
            return error ? null : data;
        } catch (_) { return null; }
    }
    function clean(r) {
        const certs = Array.isArray(r.certs) ? r.certs.filter((c) => typeof c === 'string').slice(0, 12).map((c) => c.slice(0, 60)) : [];
        return {
            username: String(r.username || '').slice(0, 40), route: String(r.route || '').slice(0, 80),
            percent: num(r.percent, 100), level: num(r.level, 999), xp: num(r.xp, 9999999), sessions: num(r.sessions, 9999),
            cases: num(r.cases, 9999), investigations: num(r.investigations, 9999), streak: num(r.streak, 9999), certs
        };
    }
    const note = () => tr('Progreso publicado por el propio usuario desde CiberRuta. No suma puntos aquí.', 'Progress published by the user from CiberRuta. It adds no points here.');

    // ---------- Bloque en el perfil público ----------
    function statsHtml(d) {
        const cell = (v, a, b) => '<div class="cr-stat"><b>' + esc(v) + '</b><span>' + tr(a, b) + '</span></div>';
        return '<div class="cr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + d.percent + '"><div style="width:' + d.percent + '%"></div></div>' +
            '<div class="cr-stats">' + cell(d.percent + '%', 'de la ruta', 'of the route') + cell(d.level, 'nivel', 'level') +
            cell(d.cases, 'casos', 'cases') + cell(d.investigations, 'investigaciones', 'investigations') +
            cell(d.streak, 'días de racha', 'day streak') + '</div>' +
            (d.certs.length ? '<div class="cr-certs">' + d.certs.map((c) => '<span class="badge">' + esc(c) + '</span>').join('') + '</div>' : '');
    }
    async function paintProfile(userId) {
        const panel = document.getElementById('bxf-pp-tab-overview');
        if (!panel) return;
        const old = panel.querySelector('.cr-profile');
        if (old) old.remove();
        const row = await publicRow(userId);
        if (!row) return;
        // El perfil pudo cambiar mientras llegaba la respuesta.
        if (panel.dataset.crUser !== String(userId)) return;
        const d = clean(row);
        const sec = document.createElement('div');
        sec.className = 'bxf-pp-section cr-profile';
        sec.innerHTML = '<h3 class="bxf-pp-section-title">CiberRuta</h3>' +
            (d.route ? '<p class="cr-route">' + esc(d.route) + '</p>' : '') + statsHtml(d) +
            '<p class="cr-note">' + note() + ' <a href="' + APP + '" target="_blank" rel="noopener">' + tr('Abrir CiberRuta', 'Open CiberRuta') + '</a></p>';
        panel.appendChild(sec);
    }
    window.addEventListener('bxf-profile-open', (e) => {
        const id = e.detail && e.detail.userId;
        const panel = document.getElementById('bxf-pp-tab-overview');
        if (panel) panel.dataset.crUser = String(id || '');
        paintProfile(id);
    });

    // ---------- «Continúa en CiberRuta» (usuario con sesión) ----------
    async function paintContinue() {
        const box = document.querySelector('[data-ciberruta-continue]');
        if (!box) return;
        const sb = await client();
        if (!sb) return;
        try {
            const { data: s } = await sb.auth.getSession();
            const uid = s && s.session && s.session.user.id;
            if (!uid) return;
            const pub = await publicRow(uid);
            let text = '';
            if (pub) {
                const d = clean(pub);
                text = tr('Llevas el ' + d.percent + '% de tu ruta' + (d.route ? ' (' + esc(d.route) + ')' : '') + '.', 'You are ' + d.percent + '% through your route' + (d.route ? ' (' + esc(d.route) + ')' : '') + '.');
            } else {
                // Sin resumen publicado: se cuenta lo hecho en su propia fila privada.
                const { data, error } = await sb.from('ciberruta_state').select('data').eq('user_id', uid).maybeSingle();
                const prog = !error && data && data.data && data.data.progress;
                const done = prog ? Object.values(prog).filter((p) => p && p.done).length : 0;
                if (!done) return;
                text = tr('Llevas ' + done + (done === 1 ? ' sesión completada.' : ' sesiones completadas.'), 'You have completed ' + done + (done === 1 ? ' session.' : ' sessions.'));
            }
            box.innerHTML = '<span>' + text + '</span> <a class="btn btn--tone btn--sm" href="' + APP + '" target="_blank" rel="noopener">' + tr('Continúa en CiberRuta', 'Continue in CiberRuta') + '</a>';
            box.hidden = false;
        } catch (_) { /* sin red o sin tablas: no se muestra */ }
    }

    // ---------- Clasificación de CiberRuta (aparte) ----------
    async function paintBoard() {
        const box = document.getElementById('ciberruta-board');
        if (!box) return;
        const sb = await client();
        if (!sb) return;
        try {
            const { data, error } = await sb.from('ciberruta_public')
                .select('user_id, username, route, percent, level, cases, investigations, streak')
                .order('percent', { ascending: false }).order('level', { ascending: false }).limit(25);
            if (error || !data || !data.length) return;
            // Foto y alias de verdad: salen del perfil de esta web, no de lo que declare la fila.
            const profs = {};
            try {
                const { data: pr } = await sb.from('profiles').select('id, username, avatar_url').in('id', data.map((r) => r.user_id));
                (pr || []).forEach((p) => { profs[p.id] = p; });
            } catch (_) { /* sin fotos */ }
            const avatar = (p, name) => {
                const url = p && typeof p.avatar_url === 'string' && /^https:\/\//i.test(p.avatar_url) ? p.avatar_url : '';
                const letter = '<span class="cr-avatar__letter">' + esc((name || '?').charAt(0).toUpperCase()) + '</span>';
                return '<span class="cr-avatar">' + letter + (url ? '<img src="' + esc(url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' : '') + '</span>';
            };
            const chip = (v, a, b) => '<span class="cr-chip"><b>' + v + '</b> ' + tr(a, b) + '</span>';
            const rows = data.map((r, i) => {
                const d = clean(r);
                const p = profs[r.user_id];
                const name = (p && p.username) || d.username || '—';
                return '<li class="cr-row" data-user-id="' + esc(r.user_id) + '" role="button" tabindex="0">' +
                    '<span class="cr-row__pos">' + (i + 1) + '</span>' + avatar(p, name) +
                    '<span class="cr-row__who"><b>' + esc(name) + '</b><small>' + esc(d.route || tr('Sin ruta elegida', 'No route chosen')) + '</small></span>' +
                    '<span class="cr-row__progress"><span class="cr-bar"><span style="width:' + d.percent + '%"></span></span><b>' + d.percent + '%</b></span>' +
                    '<span class="cr-row__chips">' + chip(d.level, 'nivel', 'level') + chip(d.cases, 'casos', 'cases') +
                    chip(d.investigations, 'investig.', 'investig.') + chip(d.streak, 'días racha', 'day streak') + '</span></li>';
            }).join('');
            box.innerHTML = '<div class="cr-board__head"><div><h2 class="cr-board__title">' + tr('Clasificación de CiberRuta', 'CiberRuta board') + '</h2>' +
                '<p class="cr-note">' + tr('Va aparte del ranking de esta web: es el progreso que cada usuario ha decidido publicar desde CiberRuta, sin verificar, y no da puntos.', 'Separate from this site\'s ranking: it is the progress each user chose to publish from CiberRuta, unverified, and it gives no points.') + '</p></div>' +
                '<a class="btn btn--tone btn--sm" href="' + APP + '" target="_blank" rel="noopener">' + tr('Abrir CiberRuta', 'Open CiberRuta') + '</a></div>' +
                '<ol class="cr-list">' + rows + '</ol>';
            const open = (el) => window.dispatchEvent(new CustomEvent('bxf-open-profile', { detail: { userId: el.dataset.userId } }));
            box.querySelectorAll('.cr-row').forEach((el) => {
                el.addEventListener('click', () => open(el));
                el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(el); } });
            });
            box.hidden = false;
        } catch (_) { /* no se muestra */ }
    }

    function init() { paintContinue(); paintBoard(); }
    window.addEventListener('bxf-lang-changed', init);
    window.BXFCiberRuta = { APP, step, linkFor };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
