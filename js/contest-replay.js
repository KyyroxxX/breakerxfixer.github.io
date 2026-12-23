/*
 * Repetición de la sesión de un participante (repeticion.html).
 *
 *   /repeticion.html          lista de avisos
 *   /repeticion.html?r=ID     repetición de una revisión concreta
 *
 * Los datos salen de contest_integrity_reviews y contest_replays. Quién puede
 * leerlos lo decide la base de datos (administradores y el profesor del
 * concurso); esta página no comprueba nada por su cuenta. Todo lo que escribió
 * el participante se pinta como texto, nunca como HTML.
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const MAX_GAP = 3000;
    const VERDICT = { clean: ['Solo indicios', 'Signs only'], suspicious: ['Sospechoso', 'Suspicious'], violation: ['Copia probable', 'Likely copy'] };
    const ACTION = {
        none: ['Sin medidas', 'No action'], warned: ['Pendiente de mirar', 'To be reviewed'], pending_admin: ['Pendiente de mirar', 'To be reviewed'],
        strike: ['Aviso puesto', 'Warning given'], wiped: ['Participación borrada', 'Participation deleted'], dismissed: ['Descartado', 'Dismissed']
    };
    const el = (tag, cls, text) => {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    };
    const msg = (text) => { $('rp-msg').textContent = text || ''; $('rp-msg').hidden = !text; };
    const clock = (ms) => {
        const s = Math.max(0, Math.floor(ms / 1000));
        const h = Math.floor(s / 3600);
        const two = (n) => String(n).padStart(2, '0');
        return (h ? h + ':' + two(Math.floor((s % 3600) / 60)) : Math.floor(s / 60)) + ':' + two(s % 60);
    };
    const when = (iso) => new Date(iso).toLocaleString(es() ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const listOf = (items) => { const ul = el('ul'); (items || []).forEach((x) => ul.append(el('li', '', String(x)))); return ul; };

    let sb = null;

    // ---------- Lista ----------
    async function names(ids) {
        const { data } = await sb.from('profiles').select('id, username').in('id', [...new Set(ids)]);
        return Object.fromEntries((data || []).map((p) => [p.id, p.username]));
    }
    async function showList() {
        // ?todas=1 enseña también los envíos sin nada raro, para poder repasar a cualquiera.
        const all = new URLSearchParams(window.location.search).get('todas') === '1';
        const more = $('rp-all');
        more.hidden = false;
        more.href = all ? '/repeticion.html' : '/repeticion.html?todas=1';
        more.textContent = all ? tr('Ver solo los avisos', 'Show alerts only') : tr('Ver todos los envíos', 'Show every submission');
        let query = sb.from('contest_integrity_reviews')
            .select('id, contest_id, user_id, challenge_code, verdict, summary, action, created_at, signals, alerted_at');
        if (!all) query = query.or('verdict.neq.clean,alerted_at.not.is.null');
        const { data, error } = await query.order('created_at', { ascending: false }).limit(200);
        if (error) return msg(tr('No se han podido leer los avisos.', 'Alerts could not be read.'));
        if (!data.length) return msg(tr('No hay avisos que puedas ver. Si eres administrador, es que no ha saltado ninguno.', 'No alerts you can see. If you are an administrator, none has been raised.'));
        const who = await names(data.map((r) => r.user_id));
        const { data: cs } = await sb.from('contests').select('id, title').in('id', [...new Set(data.map((r) => r.contest_id))]);
        const titles = Object.fromEntries((cs || []).map((c) => [c.id, c.title]));
        const box = $('rp-list');
        box.replaceChildren(...data.map((r) => {
            const a = el('a', 'rp__card');
            a.href = '/repeticion.html?r=' + r.id;
            const top = el('div', 'rp__card-top');
            top.append(el('b', '', who[r.user_id] || '—'), el('span', 'badge', r.challenge_code || '—'), pill(r), el('time', '', when(r.created_at)));
            a.append(top, el('p', '', r.summary), el('small', '', (titles[r.contest_id] || '') + ' · ' + tr(...(ACTION[r.action] || ACTION.none))));
            return a;
        }));
        box.hidden = false;
        msg('');
    }
    function pill(r) {
        const p = el('span', 'rp__pill', tr(...(VERDICT[r.verdict] || VERDICT.clean)));
        p.dataset.kind = r.verdict;
        return p;
    }

    // ---------- Repetición ----------
    async function showReview(id) {
        const { data: r } = await sb.from('contest_integrity_reviews').select('*').eq('id', id).maybeSingle();
        if (!r) return msg(tr('No existe ese aviso o tu cuenta no puede verlo.', 'That alert does not exist or your account cannot see it.'));
        const who = await names([r.user_id]);
        const { data: c } = await sb.from('contests').select('title').eq('id', r.contest_id).maybeSingle();
        const chunks = [];
        for (let from = 0; from < 3000; from += 500) {
            const { data } = await sb.from('contest_replays').select('session, events')
                .eq('contest_id', r.contest_id).eq('user_id', r.user_id).eq('challenge_code', r.challenge_code)
                .order('id', { ascending: true }).range(from, from + 499);
            chunks.push(...(data || []));
            if (!data || data.length < 500) break;
        }
        const events = chunks.flatMap((x) => (Array.isArray(x.events) ? x.events : []))
            .filter((e) => Array.isArray(e) && Number.isFinite(e[0]));
        // Capturas de pantalla: entran en la película como un evento más ('shot').
        const { data: shots } = await sb.rpc('contest_screens', { p_contest_id: r.contest_id, p_user_id: r.user_id, p_challenge_code: r.challenge_code || '' });
        (Array.isArray(shots) ? shots : []).forEach((x) => {
            const m = /\/(\d{13})-([a-z]+)\./.exec(String(x[0]));
            if (m) events.push([Number(m[1]), 'shot', String(x[0]), m[2]]);
        });
        events.sort((a, b) => a[0] - b[0]);

        const why = $('rp-why');
        const head = el('div', 'rp__who');
        head.append(el('b', '', who[r.user_id] || '—'), el('span', 'badge', r.challenge_code || '—'), pill(r));
        why.replaceChildren(head, el('p', 'muted', ((c && c.title) || '') + ' · ' + when(r.created_at) + ' · ' + tr(...(ACTION[r.action] || ACTION.none))), el('p', '', r.summary));
        const block = (a, b, items) => { if (items && items.length) why.append(el('h2', '', tr(a, b)), listOf(items)); };
        block('Indicios medidos', 'Measured signs', r.signals && r.signals.flags);
        block('Por qué ha saltado', 'Why it was raised', (r.evidence || []).filter((x) => !/^base: /.test(x)));
        block('Qué preguntarle', 'What to ask', r.questions);

        $('rp-view').hidden = false;
        if (!events.length) return msg(tr('De esta sesión no hay grabación: es anterior a la repetición o ya se ha borrado (60 días).', 'There is no recording of this session: it predates replays or was already deleted (60 days).'));
        msg('');
        player(events);
    }

    function player(events) {
        // Tiempo de película: igual que el real, pero con las pausas acortadas.
        const film = [0];
        for (let i = 1; i < events.length; i++) film.push(film[i - 1] + Math.min(MAX_GAP, Math.max(0, events[i][0] - events[i - 1][0])));
        const total = Math.max(1, film[film.length - 1]);
        const t0 = events[0][0];
        const realTotal = events[events.length - 1][0] - t0;
        let text = '';
        let cursor = 0;
        let away = false;
        let shot = null;
        let idx = -1;
        let pos = 0;
        let playing = false;
        let lastFrame = 0;

        const apply = (e) => {
            const k = e[1];
            if (k === 'i') { text = String(e[2] || ''); cursor = text.length; away = false; }
            else if (k === 'e') {
                const at = Math.max(0, Math.min(text.length, Number(e[2]) || 0));
                const ins = String(e[4] || '');
                text = text.slice(0, at) + ins + text.slice(at + (Number(e[3]) || 0));
                cursor = at + ins.length;
            } else if (k === 'b') away = true;
            else if (k === 'f') away = false;
            else if (k === 'shot') shot = e[2];
        };

        // Las capturas son privadas: se pide un enlace temporal para cada una, y las
        // siguientes se van pidiendo por adelantado para que no haya parpadeos.
        const shotList = events.filter((e) => e[1] === 'shot');
        const links = new Map();
        const linkFor = (path) => {
            if (!links.has(path)) {
                links.set(path, sb.storage.from('contest-screens').createSignedUrl(path, 3600).then((res) => {
                    const url = res && res.data ? res.data.signedUrl : null;
                    if (!url) { links.delete(path); return null; }
                    new Image().src = url;
                    return url;
                }, () => { links.delete(path); return null; }));
            }
            return links.get(path);
        };
        const shotBox = $('rp-shot');
        shotBox.hidden = !shotList.length;
        shotBox.parentElement.classList.toggle('has-shots', shotList.length > 0);
        let shown = null;
        const paintShot = () => {
            if (shot === shown) return;
            shown = shot;
            const n = shotList.findIndex((e) => e[2] === shot);
            $('rp-shot-when').textContent = shot ? clock(shotList[n][0] - t0) + ' · ' + (n + 1) + ' / ' + shotList.length : '';
            if (!shot) { $('rp-shot-img').removeAttribute('src'); return; }
            const want = shot;
            linkFor(want).then((url) => {
                if (!url || shown !== want) return;
                $('rp-shot-img').src = url;
                $('rp-shot-link').href = url;
            });
            shotList.slice(n + 1, n + 6).forEach((e) => linkFor(e[2]));
        };
        const moveTo = (film_ms) => {
            pos = Math.max(0, Math.min(total, film_ms));
            let target = idx;
            if (idx < 0 || film[idx] > pos) { text = ''; cursor = 0; away = false; shot = null; idx = -1; target = -1; }
            while (target + 1 < events.length && film[target + 1] <= pos) { target++; apply(events[target]); }
            idx = target;
            paint();
        };
        const codeEl = $('rp-code');
        const paint = () => {
            const mark = el('span', 'rp__cursor');
            codeEl.replaceChildren(document.createTextNode(text.slice(0, cursor)), mark, document.createTextNode(text.slice(cursor)));
            $('rp-away').hidden = !away;
            paintShot();
            $('rp-seek').value = String(Math.round((pos / total) * 1000));
            const real = idx >= 0 ? events[idx][0] - t0 : 0;
            $('rp-time').textContent = clock(real) + ' / ' + clock(realTotal);
            if (playing) mark.scrollIntoView({ block: 'nearest' });
            log.querySelectorAll('li').forEach((li) => li.classList.toggle('is-past', Number(li.dataset.i) <= idx));
        };

        // Registro y marcas de la barra
        const log = $('rp-log');
        const marks = $('rp-marks');
        const add = (i, kind, textLine) => {
            const li = el('li');
            li.dataset.i = i;
            li.dataset.kind = kind;
            const b = el('button', '', clock(events[i][0] - t0) + '  ' + textLine);
            b.type = 'button';
            b.addEventListener('click', () => { moveTo(film[i]); });
            li.append(b);
            log.append(li);
            const m = el('i');
            m.dataset.kind = kind;
            m.style.left = (film[i] / total) * 100 + '%';
            marks.append(m);
        };
        log.replaceChildren();
        marks.replaceChildren();
        let left = null;
        events.forEach((e, i) => {
            const n = Number(e[2]) || 0;
            if (e[1] === 'p') add(i, 'paste', tr('Pega ' + n + ' caracteres', 'Pastes ' + n + ' characters'));
            if (e[1] === 'd') add(i, 'paste', tr('Arrastra ' + n + ' caracteres', 'Drops ' + n + ' characters'));
            if (e[1] === 'x') add(i, 'paste', tr('Aparecen ' + n + ' caracteres sin teclear', n + ' characters appear without typing'));
            if (e[1] === 'c') add(i, 'copy', tr('Copia el enunciado', 'Copies the statement'));
            if (e[1] === 'r') add(i, 'run', tr('Prueba el script', 'Runs the script'));
            if (e[1] === 's') add(i, 'submit', tr('Envía', 'Submits'));
            if (e[1] === 'g') add(i, 'open', tr('Comparte la pantalla', 'Shares the screen'));
            if (e[1] === 'h') add(i, 'away', tr('Deja de compartir la pantalla', 'Stops sharing the screen'));
            if (e[1] === 'i' && events.slice(0, i).some((x) => x[1] === 'i')) add(i, 'open', tr('Vuelve a abrir el reto', 'Opens the challenge again'));
            if (e[1] === 'b' && left === null) left = i;
            if (e[1] === 'f' && left !== null) {
                const secs = Math.round((e[0] - events[left][0]) / 1000);
                if (secs >= 2) add(left, 'away', tr('Sale de la ventana ' + clock(secs * 1000), 'Leaves the window ' + clock(secs * 1000)));
                left = null;
            }
        });

        const btn = $('rp-play');
        const label = () => { btn.textContent = playing ? tr('Pausa', 'Pause') : tr('Reproducir', 'Play'); };
        const frame = (now) => {
            if (!playing) return;
            const next = pos + (now - lastFrame) * Number($('rp-speed').value);
            lastFrame = now;
            if (next >= total) playing = false;
            moveTo(next);
            label();
            if (playing) requestAnimationFrame(frame);
        };
        btn.addEventListener('click', () => {
            playing = !playing;
            if (playing) {
                if (pos >= total) moveTo(0);
                lastFrame = performance.now();
                requestAnimationFrame(frame);
            }
            label();
        });
        $('rp-seek').addEventListener('input', () => moveTo((Number($('rp-seek').value) / 1000) * total));
        label();
        moveTo(0);
        window.BXFReplay = { moveTo, total, text: () => text };
    }

    async function start() {
        for (let i = 0; i < 80 && !window._sbClient; i++) await new Promise((r) => setTimeout(r, 100));
        sb = window._sbClient;
        if (!sb) return msg(tr('No se ha podido conectar.', 'Could not connect.'));
        const { data } = await sb.auth.getSession();
        if (!data || !data.session) return msg(tr('Entra con tu cuenta de administrador para ver las repeticiones.', 'Sign in with your administrator account to see replays.'));
        const id = Number(new URLSearchParams(window.location.search).get('r'));
        if (id) await showReview(id); else await showList();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
