/*
 * Panel del profesor (profesor.html): crear un concurso desde una plantilla,
 * con día, hora de inicio y de fin, y gestionar los concursos propios.
 * Usa las funciones teacher_* de supabase/migrations/20261222_teacher_role.sql.
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const pad = (n) => String(n).padStart(2, '0');
    let sb = null;
    let templates = [];

    const waitForSupabase = (cb, tries = 0) => {
        if (window._sbClient) return cb(window._sbClient);
        if (tries > 120) return setGate('No se ha podido conectar con el servidor. Recarga la página.', true);
        setTimeout(() => waitForSupabase(cb, tries + 1), 50);
    };

    const setGate = (text, isError) => {
        const gate = $('teacher-gate');
        gate.textContent = text;
        gate.hidden = false;
        gate.classList.toggle('is-breaker', !!isError);
    };

    const esc = (s) => {
        const d = document.createElement('div');
        d.textContent = s == null ? '' : String(s);
        return d.innerHTML;
    };

    const fmtDateTime = (iso) =>
        new Date(iso).toLocaleString('es-ES', {
            weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
        });

    const fmtDuration = (ms) => {
        const min = Math.round(ms / 60000);
        const h = Math.floor(min / 60);
        const m = min % 60;
        return (h ? h + ' h' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' min' : '');
    };

    const toLocalInput = (date) => ({
        date: date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()),
        time: pad(date.getHours()) + ':' + pad(date.getMinutes())
    });

    /** Lee el formulario. Si la hora de fin es anterior a la de inicio, se entiende que acaba al día siguiente. */
    const readDates = (dateEl, startEl, endEl) => {
        if (!dateEl.value || !startEl.value || !endEl.value) return null;
        const start = new Date(dateEl.value + 'T' + startEl.value);
        const end = new Date(dateEl.value + 'T' + endEl.value);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
        if (end <= start) end.setDate(end.getDate() + 1);
        return { start, end };
    };

    const statusOf = (c) => {
        const now = Date.now();
        if (c.status === 'closed' || c.status === 'archived') return { label: 'Cerrado', cls: '' };
        if (c.starts_at && new Date(c.starts_at).getTime() > now) return { label: 'Programado', cls: 'teacher-status--soon' };
        if (c.ends_at && new Date(c.ends_at).getTime() <= now) return { label: 'Terminado', cls: '' };
        return { label: 'En curso', cls: 'teacher-status--live' };
    };

    const rpcError = (error) => {
        const known = {
            FORBIDDEN: 'No tienes permiso de profesor.',
            INVALID_DATES: 'La hora de fin tiene que ser posterior a la de inicio.',
            TITLE_TOO_SHORT: 'El título es demasiado corto.',
            TEMPLATE_NOT_FOUND: 'Esa plantilla ya no existe.',
            CONTEST_NOT_FOUND: 'No se ha encontrado el concurso.'
        };
        const key = Object.keys(known).find((k) => String(error && error.message).includes(k));
        return key ? known[key] : 'No se ha podido completar: ' + ((error && error.message) || 'error desconocido');
    };

    // ---------- Formulario de creación ----------
    const updateSummary = () => {
        const summary = $('t-summary');
        const dates = readDates($('t-date'), $('t-start'), $('t-end'));
        summary.classList.remove('is-error');
        if (!dates) {
            summary.textContent = '';
            return;
        }
        if (dates.end.getTime() <= Date.now()) {
            summary.textContent = 'Esa franja ya ha pasado.';
            summary.classList.add('is-error');
            return;
        }
        summary.textContent =
            'Empieza el ' + fmtDateTime(dates.start) + ' y dura ' + fmtDuration(dates.end - dates.start) + '.';
    };

    const suggestTitle = () => {
        const tpl = templates.find((t) => t.id === selectedTemplate());
        const dateEl = $('t-date');
        const titleEl = $('t-title');
        if (!tpl || !dateEl.value || titleEl.dataset.touched === '1') return;
        const [y, m, d] = dateEl.value.split('-');
        titleEl.value = tpl.label + ' — ' + d + '/' + m + '/' + y;
    };

    const selectedTemplate = () => {
        const checked = document.querySelector('input[name="t-template"]:checked');
        return checked ? checked.value : null;
    };

    const renderTemplates = () => {
        const host = $('teacher-templates');
        if (!templates.length) {
            host.innerHTML = '<p class="teacher-empty">Todavía no hay plantillas. Un administrador tiene que marcar un concurso como plantilla.</p>';
            return;
        }
        host.innerHTML = templates
            .map((t, i) =>
                '<label class="teacher-template">' +
                '<input type="radio" name="t-template" value="' + esc(t.id) + '"' + (i === 0 ? ' checked' : '') + '>' +
                '<b>' + esc(t.label) + '</b>' +
                '<span>' + esc(t.challenges) + (Number(t.challenges) === 1 ? ' reto' : ' retos') + '</span>' +
                '</label>')
            .join('');
        host.querySelectorAll('input').forEach((el) => el.addEventListener('change', suggestTitle));
    };

    const initForm = () => {
        const dateEl = $('t-date');
        const startEl = $('t-start');
        const endEl = $('t-end');
        const titleEl = $('t-title');

        // Por defecto: mañana, de 11:10 a 13:00.
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        dateEl.value = toLocalInput(tomorrow).date;
        startEl.value = '11:10';
        endEl.value = '13:00';

        [dateEl, startEl, endEl].forEach((el) => el.addEventListener('input', () => { updateSummary(); suggestTitle(); }));
        titleEl.addEventListener('input', () => { titleEl.dataset.touched = '1'; });

        document.querySelectorAll('.teacher-quick [data-minutes]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!dateEl.value || !startEl.value) return;
                const end = new Date(new Date(dateEl.value + 'T' + startEl.value).getTime() + Number(btn.dataset.minutes) * 60000);
                endEl.value = toLocalInput(end).time;
                updateSummary();
            });
        });
        document.querySelector('.teacher-quick [data-start-now]').addEventListener('click', () => {
            const now = new Date();
            const local = toLocalInput(now);
            dateEl.value = local.date;
            startEl.value = local.time;
            endEl.value = toLocalInput(new Date(now.getTime() + 60 * 60000)).time;
            updateSummary();
            suggestTitle();
        });

        $('teacher-create-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const feedback = $('t-feedback');
            const submit = $('t-submit');
            feedback.classList.remove('is-error');
            const dates = readDates(dateEl, startEl, endEl);
            const fail = (msg) => { feedback.textContent = msg; feedback.classList.add('is-error'); };
            if (!selectedTemplate()) return fail('Elige una plantilla.');
            if (!dates) return fail('Rellena el día y las dos horas.');
            if (dates.end.getTime() <= Date.now()) return fail('Esa franja ya ha pasado.');
            if (titleEl.value.trim().length < 3) return fail('Pon un título.');

            submit.disabled = true;
            feedback.textContent = 'Creando…';
            const { error } = await sb.rpc('teacher_create_contest', {
                p_template_id: selectedTemplate(),
                p_title: titleEl.value.trim(),
                p_description: $('t-desc').value.trim(),
                p_starts_at: dates.start.toISOString(),
                p_ends_at: dates.end.toISOString(),
                p_access_scope: $('t-internal').checked ? 'internal' : 'public'
            });
            submit.disabled = false;
            if (error) return fail(rpcError(error));
            feedback.textContent = 'Concurso creado. Lo tienes abajo, en «Mis concursos».';
            titleEl.dataset.touched = '';
            $('t-desc').value = '';
            await loadContests();
        });

        updateSummary();
    };

    // ---------- Mis concursos ----------
    const contestUrl = (id) => window.location.origin + '/contests.html?id=' + encodeURIComponent(id);

    const renderContests = (rows) => {
        const host = $('teacher-contests');
        if (!rows.length) {
            host.innerHTML = '<p class="teacher-empty">Aún no has creado ningún concurso.</p>';
            return;
        }
        host.innerHTML = rows
            .map((c) => {
                const st = statusOf(c);
                const duration = c.starts_at && c.ends_at ? fmtDuration(new Date(c.ends_at) - new Date(c.starts_at)) : '—';
                return (
                    '<article class="teacher-contest" data-id="' + esc(c.id) + '">' +
                    '<div class="teacher-contest__top">' +
                    '<h3>' + esc(c.title) + '</h3>' +
                    '<span class="chip ' + st.cls + '">' + st.label + '</span>' +
                    '</div>' +
                    '<div class="teacher-contest__meta">' +
                    '<span>inicio <b>' + (c.starts_at ? esc(fmtDateTime(c.starts_at)) : '—') + '</b></span>' +
                    '<span>duración <b>' + esc(duration) + '</b></span>' +
                    '<span>retos <b>' + esc(c.challenges) + '</b></span>' +
                    '<span>participantes con puntos <b>' + esc(c.participants) + '</b></span>' +
                    (c.access_scope === 'internal' ? '<span><b>solo pruebas</b></span>' : '') +
                    '</div>' +
                    '<div class="teacher-contest__actions">' +
                    '<a class="btn btn--sm" href="/contests.html?id=' + encodeURIComponent(c.id) + '">Ver</a>' +
                    '<a class="btn btn--sm" href="/contest-leaderboard.html?id=' + encodeURIComponent(c.id) + '">Ranking</a>' +
                    '<button type="button" class="btn btn--sm" data-act="copy">Copiar enlace</button>' +
                    '<button type="button" class="btn btn--sm" data-act="edit">Cambiar fechas</button>' +
                    (st.label === 'En curso' || st.label === 'Programado'
                        ? '<button type="button" class="btn btn--sm" data-act="close">Cerrar ahora</button>'
                        : '') +
                    '<button type="button" class="btn btn--sm btn--danger" data-act="delete">Borrar</button>' +
                    '</div>' +
                    '</article>'
                );
            })
            .join('');

        host.querySelectorAll('.teacher-contest').forEach((card) => {
            const contest = rows.find((r) => r.id === card.dataset.id);
            card.querySelectorAll('[data-act]').forEach((btn) =>
                btn.addEventListener('click', () => onAction(btn.dataset.act, contest, card, btn)));
        });
    };

    const saveContest = async (contest, start, end, status) => {
        const { error } = await sb.rpc('teacher_update_contest', {
            p_id: contest.id,
            p_title: contest.title,
            p_description: contest.description || '',
            p_starts_at: start.toISOString(),
            p_ends_at: end.toISOString(),
            p_status: status || null
        });
        if (error) window.alert(rpcError(error));
        await loadContests();
    };

    const onAction = async (act, contest, card, btn) => {
        if (act === 'copy') {
            try {
                await navigator.clipboard.writeText(contestUrl(contest.id));
                btn.textContent = 'Enlace copiado';
            } catch (_) {
                window.prompt('Copia el enlace:', contestUrl(contest.id));
            }
            return;
        }
        if (act === 'close') {
            if (!window.confirm('¿Cerrar «' + contest.title + '» ahora? Nadie podrá enviar más soluciones.')) return;
            const start = contest.starts_at ? new Date(contest.starts_at) : new Date(Date.now() - 60000);
            const now = new Date();
            return saveContest(contest, start < now ? start : new Date(now.getTime() - 60000), now, 'closed');
        }
        if (act === 'delete') {
            if (!window.confirm('¿Borrar «' + contest.title + '»? Se eliminan también sus resultados. No se puede deshacer.')) return;
            const { error } = await sb.rpc('teacher_delete_contest', { p_id: contest.id });
            if (error) window.alert(rpcError(error));
            return loadContests();
        }
        if (act === 'edit') {
            if (card.querySelector('.teacher-contest__edit')) return;
            const start = toLocalInput(new Date(contest.starts_at || Date.now()));
            const end = toLocalInput(new Date(contest.ends_at || Date.now() + 3600000));
            const box = document.createElement('div');
            box.className = 'teacher-contest__edit';
            box.innerHTML =
                '<label class="field"><span>Día</span><input class="input" type="date" value="' + start.date + '"></label>' +
                '<label class="field"><span>Inicio</span><input class="input" type="time" value="' + start.time + '"></label>' +
                '<label class="field"><span>Fin</span><input class="input" type="time" value="' + end.time + '"></label>' +
                '<button type="button" class="btn btn--primary">Guardar</button>';
            card.appendChild(box);
            const [dateEl, startEl, endEl] = box.querySelectorAll('input');
            box.querySelector('button').addEventListener('click', () => {
                const dates = readDates(dateEl, startEl, endEl);
                if (!dates) return window.alert('Rellena el día y las dos horas.');
                saveContest(contest, dates.start, dates.end, 'active');
            });
        }
    };

    const loadContests = async () => {
        const { data, error } = await sb.rpc('teacher_list_my_contests');
        if (error) {
            $('teacher-contests').innerHTML = '<p class="teacher-empty">' + esc(rpcError(error)) + '</p>';
            return;
        }
        renderContests(data || []);
    };

    // ---------- Arranque ----------
    const start = async (client) => {
        sb = client;
        const { data: sessionData } = await sb.auth.getSession();
        if (!sessionData || !sessionData.session) {
            return setGate('Entra con tu cuenta de profesor para usar este panel (botón «Entrar», arriba a la derecha).');
        }
        const { data: isTeacher, error } = await sb.rpc('is_teacher');
        if (error) return setGate('El panel del profesor todavía no está activado en el servidor.', true);
        if (!isTeacher) return setGate('Esta zona es solo para profesores.', true);

        const { data: tpl } = await sb.rpc('teacher_list_templates');
        templates = tpl || [];
        $('teacher-gate').hidden = true;
        $('teacher-app').hidden = false;
        renderTemplates();
        initForm();
        suggestTitle();
        await loadContests();
        $('teacher-refresh').addEventListener('click', loadContests);
    };

    document.addEventListener('DOMContentLoaded', () => waitForSupabase(start));
})();
