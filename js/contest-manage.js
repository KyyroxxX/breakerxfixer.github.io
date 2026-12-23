/*
 * Gestión de concursos desde la página de Concursos (contests.html).
 *
 * Solo para profesores y administradores: añade «Nuevo concurso» al catálogo
 * y «Editar» / «Borrar» al concurso abierto. Usa las mismas funciones de la
 * base de datos que el panel del profesor (teacher_create_contest,
 * teacher_update_contest, teacher_delete_contest), que son las que deciden
 * los permisos: un profesor gestiona los suyos y un administrador, todos.
 * Las plantillas solo las edita o borra un administrador.
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const esc = (s) => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    let sb = null;
    let isAdmin = false;
    let myContestIds = new Set();
    let templates = [];
    let dialog = null;

    const ERRORS = {
        FORBIDDEN: ['No tienes permiso para gestionar concursos.', 'You are not allowed to manage contests.'],
        INVALID_DATES: ['El final tiene que ser posterior al inicio.', 'The end must be after the start.'],
        TITLE_TOO_SHORT: ['El título es demasiado corto.', 'The title is too short.'],
        TEMPLATE_NOT_FOUND: ['Esa plantilla ya no existe.', 'That template no longer exists.'],
        CONTEST_NOT_FOUND: ['No puedes modificar este concurso: no es tuyo o es una plantilla.', 'You cannot change this contest: it is not yours or it is a template.']
    };
    const errorText = (error) => {
        const msg = String((error && error.message) || '');
        const key = Object.keys(ERRORS).find((k) => msg.includes(k));
        return key ? tr(ERRORS[key][0], ERRORS[key][1]) : tr('No se ha podido completar: ', 'Could not complete: ') + (msg || '?');
    };

    /** Fecha ISO → valor de un <input type="datetime-local"> en hora local. */
    const toLocalInput = (iso) => {
        const d = iso ? new Date(iso) : new Date();
        if (Number.isNaN(d.getTime())) return '';
        const pad = (n) => String(n).padStart(2, '0');
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    };

    const activeContestId = () => {
        const el = document.querySelector('#contests-list .contest-list-item.is-active');
        return el ? el.getAttribute('data-contest-id') : null;
    };

    // ---------- Diálogo de crear / editar ----------
    function ensureDialog() {
        if (dialog) return dialog;
        // Modal propio (capa fija con z-index) en lugar de <dialog>: no depende de
        // cómo apile el navegador la capa superior.
        dialog = document.createElement('div');
        dialog.className = 'contest-form-overlay';
        dialog.hidden = true;
        dialog.innerHTML =
            '<form class="contest-form contest-form__body" id="cm-form" role="dialog" aria-modal="true" aria-labelledby="cm-title" novalidate>' +
            '<header class="contest-form__head"><h2 id="cm-title"></h2>' +
            '<button type="button" class="contest-form__close" id="cm-close" aria-label="' + esc(tr('Cerrar', 'Close')) + '">×</button></header>' +
            '<label class="field" id="cm-template-field"><span>' + esc(tr('Plantilla', 'Template')) + '</span>' +
            '<select class="select" id="cm-template"></select>' +
            '<small id="cm-template-hint"></small></label>' +
            '<label class="field"><span>' + esc(tr('Título', 'Title')) + '</span>' +
            '<input class="input" id="cm-name" maxlength="120" required minlength="3" autocomplete="off"></label>' +
            '<label class="field"><span>' + esc(tr('Descripción', 'Description')) + '</span>' +
            '<textarea class="textarea" id="cm-desc" rows="3" maxlength="2000"></textarea></label>' +
            '<div class="contest-form__row" style="align-items:start">' +
            '<label class="field"><span>' + esc(tr('Empieza', 'Starts')) + '</span><input class="input" type="datetime-local" id="cm-start"></label>' +
            '<label class="field"><span>' + esc(tr('Termina', 'Ends')) + '</span><input class="input" type="datetime-local" id="cm-end">' +
            '<small id="cm-end-hint">' + esc(tr('Vacío: sin fecha de fin.', 'Empty: no end date.')) + '</small></label>' +
            '</div>' +
            '<label class="field" id="cm-scope-field"><span>' + esc(tr('Quién lo ve', 'Visibility')) + '</span>' +
            '<select class="select" id="cm-scope">' +
            '<option value="public">' + esc(tr('Cualquiera con cuenta', 'Anyone with an account')) + '</option>' +
            '<option value="internal">' + esc(tr('Solo uso interno', 'Internal only')) + '</option></select></label>' +
            '<label class="field" id="cm-status-field"><span>' + esc(tr('Estado', 'Status')) + '</span>' +
            '<select class="select" id="cm-status">' +
            '<option value="active">' + esc(tr('Abierto (según sus fechas)', 'Open (per its dates)')) + '</option>' +
            '<option value="closed">' + esc(tr('Cerrado: ya no admite envíos', 'Closed: no more submissions')) + '</option></select></label>' +
            '<p class="contest-form__error" id="cm-error" role="alert" hidden></p>' +
            '<footer class="contest-form__foot">' +
            '<button type="button" class="btn btn--quiet" id="cm-cancel">' + esc(tr('Cancelar', 'Cancel')) + '</button>' +
            '<button type="submit" class="btn btn--primary" id="cm-save"></button></footer>' +
            '</form>';
        document.body.appendChild(dialog);
        $('cm-close').addEventListener('click', closeForm);
        $('cm-cancel').addEventListener('click', closeForm);
        dialog.addEventListener('mousedown', (e) => { if (e.target === dialog) closeForm(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dialog.hidden) closeForm(); });
        $('cm-template').addEventListener('change', fillTemplateHint);
        return dialog;
    }

    function closeForm() {
        if (!dialog) return;
        dialog.hidden = true;
        document.documentElement.classList.remove('contest-form-open');
    }

    function fillTemplateHint() {
        const tpl = templates.find((t) => t.id === $('cm-template').value);
        $('cm-template-hint').textContent = tpl
            ? tr('Copia sus ', 'Copies its ') + tpl.challenges + tr(' retos y sus casos de prueba.', ' challenges and test cases.')
            : '';
    }

    function showError(text) {
        const el = $('cm-error');
        el.textContent = text;
        el.hidden = !text;
    }

    /** Abre el diálogo. Con `contest`, edita; sin él, crea. */
    function openForm(contest) {
        ensureDialog();
        const editing = !!contest;
        showError('');
        $('cm-title').textContent = editing ? tr('Editar concurso', 'Edit contest') : tr('Nuevo concurso', 'New contest');
        $('cm-save').textContent = editing ? tr('Guardar cambios', 'Save changes') : tr('Crear concurso', 'Create contest');
        $('cm-template-field').hidden = editing;
        $('cm-scope-field').hidden = editing;
        $('cm-status-field').hidden = !editing;

        if (editing) {
            $('cm-name').value = contest.title || '';
            $('cm-desc').value = contest.description || '';
            $('cm-start').value = contest.starts_at ? toLocalInput(contest.starts_at) : '';
            $('cm-end').value = contest.ends_at ? toLocalInput(contest.ends_at) : '';
            $('cm-status').value = contest.status === 'closed' ? 'closed' : 'active';
        } else {
            $('cm-template').innerHTML = templates.map((t) =>
                '<option value="' + esc(t.id) + '">' + esc(t.label || t.title) + '</option>').join('');
            fillTemplateHint();
            const start = new Date(Date.now() + 60 * 60 * 1000);
            start.setMinutes(0, 0, 0);
            $('cm-name').value = '';
            $('cm-desc').value = '';
            $('cm-start').value = toLocalInput(start.toISOString());
            $('cm-end').value = toLocalInput(new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString());
            $('cm-scope').value = 'public';
        }

        // Sin fecha de fin, el concurso queda abierto: al editar se respeta.
        $('cm-end-hint').hidden = !editing;
        const statusBefore = $('cm-status').value;

        $('cm-form').onsubmit = async (e) => {
            e.preventDefault();
            const start = $('cm-start').value ? new Date($('cm-start').value) : null;
            const end = $('cm-end').value ? new Date($('cm-end').value) : null;
            if ((!editing && (!start || !end)) || $('cm-start').validity.badInput || $('cm-end').validity.badInput) {
                return showError(tr('Rellena bien las dos fechas.', 'Fill in both dates.'));
            }
            if (start && end && end <= start) return showError(tr(ERRORS.INVALID_DATES[0], ERRORS.INVALID_DATES[1]));
            if ($('cm-name').value.trim().length < 3) return showError(tr(ERRORS.TITLE_TOO_SHORT[0], ERRORS.TITLE_TOO_SHORT[1]));
            const save = $('cm-save');
            save.disabled = true;
            showError('');
            const res = editing
                ? await sb.rpc('teacher_update_contest', {
                    p_id: contest.id,
                    p_title: $('cm-name').value.trim(),
                    p_description: $('cm-desc').value.trim(),
                    p_starts_at: start ? start.toISOString() : null,
                    p_ends_at: end ? end.toISOString() : null,
                    p_status: $('cm-status').value === statusBefore ? null : $('cm-status').value
                })
                : await sb.rpc('teacher_create_contest', {
                    p_template_id: $('cm-template').value,
                    p_title: $('cm-name').value.trim(),
                    p_description: $('cm-desc').value.trim(),
                    p_starts_at: start.toISOString(),
                    p_ends_at: end.toISOString(),
                    p_access_scope: $('cm-scope').value
                });
            save.disabled = false;
            if (res.error) return showError(errorText(res.error));
            const id = editing ? contest.id : res.data;
            window.location.href = '/contests.html?id=' + encodeURIComponent(id);
        };

        dialog.hidden = false;
        document.documentElement.classList.add('contest-form-open');
        $('cm-name').focus();
    }

    // ---------- Acciones sobre el concurso abierto ----------
    async function fetchContest(id) {
        const { data } = await sb.from('contests')
            .select('id,title,description,status,starts_at,ends_at,is_template')
            .eq('id', id).maybeSingle();
        return data || null;
    }

    async function editActive() {
        const id = activeContestId();
        if (!id) return;
        const contest = await fetchContest(id);
        if (contest) openForm(contest);
    }

    async function deleteActive() {
        const id = activeContestId();
        if (!id) return;
        const contest = await fetchContest(id);
        if (!contest) return;
        const last = contest.is_template && templates.length <= 1;
        const ok = window.confirm(tr(
            '¿Borrar «' + contest.title + '»?\n\n' +
            (contest.is_template ? 'Es una PLANTILLA: ya no podrás crear concursos a partir de ella.' + (last ? ' Es la última que queda.' : '') + '\n\n' : '') + 'Se eliminan también sus retos, los envíos y el ranking de todos los participantes. No se puede deshacer.',
            'Delete "' + contest.title + '"?\n\n' +
            (contest.is_template ? 'It is a TEMPLATE: you will no longer be able to create contests from it.' + (last ? ' It is the last one.' : '') + '\n\n' : '') + 'Its challenges, submissions and ranking for every participant are deleted too. This cannot be undone.'
        ));
        if (!ok) return;
        const { error } = await sb.rpc('teacher_delete_contest', { p_id: id });
        if (error) return window.alert(errorText(error));
        window.location.href = '/contests.html';
    }

    /** Enseña Editar / Borrar solo si el concurso abierto se puede gestionar. */
    async function syncActions() {
        const bar = $('contest-manage-actions');
        if (!bar) return;
        const id = activeContestId();
        let can = !!id && (isAdmin || myContestIds.has(id));
        if (can) {
            const contest = await fetchContest(id);
            can = !!contest && (isAdmin || !contest.is_template);
            bar.dataset.template = contest && contest.is_template ? '1' : '';
        }
        if (id !== activeContestId()) return; // el usuario ha cambiado de concurso mientras tanto
        bar.hidden = !can;
    }

    function mount() {
        const head = document.querySelector('.contests-list-pane__head');
        if (head && !$('contest-new-btn')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'contest-new-btn';
            btn.className = 'btn btn--sm contest-new-btn';
            btn.textContent = tr('+ Nuevo', '+ New');
            btn.title = tr('Crear un concurso a partir de una plantilla', 'Create a contest from a template');
            btn.addEventListener('click', () => {
                if (!templates.length) return window.alert(tr('No hay ninguna plantilla de concurso disponible.', 'There is no contest template available.'));
                openForm(null);
            });
            head.appendChild(btn);
        }

        const header = document.querySelector('.contest-detail__header');
        if (header && !$('contest-manage-actions')) {
            const bar = document.createElement('div');
            bar.id = 'contest-manage-actions';
            bar.className = 'contest-manage';
            bar.hidden = true;
            bar.innerHTML =
                '<button type="button" class="btn btn--sm" id="contest-edit-btn">' + esc(tr('Editar', 'Edit')) + '</button>' +
                '<button type="button" class="btn btn--sm btn--danger" id="contest-delete-btn">' + esc(tr('Borrar', 'Delete')) + '</button>';
            header.appendChild(bar);
            $('contest-edit-btn').addEventListener('click', editActive);
            $('contest-delete-btn').addEventListener('click', deleteActive);
        }

        const list = $('contests-list');
        if (list) {
            new MutationObserver(syncActions).observe(list, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
        }
        syncActions();
    }

    async function init() {
        let tries = 0;
        while (!window._sbClient && tries++ < 60) await new Promise((r) => setTimeout(r, 100));
        sb = window._sbClient;
        if (!sb) return;
        const { data: sess } = await sb.auth.getSession();
        if (!sess || !sess.session) return;

        const { data: teacher, error } = await sb.rpc('is_teacher');
        if (error || !teacher) return;

        const [admin, mine, tpl] = await Promise.all([
            sb.rpc('is_admin'),
            sb.rpc('teacher_list_my_contests'),
            sb.rpc('teacher_list_templates')
        ]);
        isAdmin = !!(admin && admin.data);
        myContestIds = new Set(((mine && mine.data) || []).map((c) => c.id));
        templates = (tpl && tpl.data) || [];
        mount();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
