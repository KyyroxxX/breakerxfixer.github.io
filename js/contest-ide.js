/*
 * Editor del modo concurso de la terminal (terminal.html?contest=1):
 * numeración de líneas, posición del cursor, tabulación, estado de guardado,
 * «Probar» (ejecuta el script en la terminal sin enviarlo) y «Enviar».
 * Usa las funciones globales del script principal de terminal.html.
 */
(function () {
    const editor = document.getElementById('contest-script-editor');
    const gutter = document.getElementById('contest-ide-gutter');
    if (!editor || !gutter) return;

    const runBtn = document.getElementById('contest-run-btn');
    const sendBtn = document.getElementById('contest-send-btn');
    const stateEl = document.getElementById('contest-ide-state');
    const posEl = document.getElementById('contest-ide-pos');
    const SCRIPT_PATH = '/home/entity/ctf/contest_solution.sh';
    let saveTimer = null;
    let busy = false;

    const renderGutter = () => {
        const count = editor.value.split('\n').length;
        let out = '';
        for (let i = 1; i <= count; i++) out += i + '\n';
        gutter.textContent = out;
        gutter.scrollTop = editor.scrollTop;
    };

    const renderPosition = () => {
        if (!posEl) return;
        const before = editor.value.slice(0, editor.selectionStart).split('\n');
        posEl.textContent = 'Ln ' + before.length + ', Col ' + (before[before.length - 1].length + 1);
    };

    const setState = (text, kind) => {
        if (!stateEl) return;
        stateEl.textContent = text;
        stateEl.dataset.kind = kind || '';
    };

    /** Vuelca el editor al sistema de archivos virtual antes de ejecutar. */
    const flush = () => {
        try {
            if (typeof VFILES !== 'undefined') {
                VFILES[SCRIPT_PATH] = editor.value.split(/\r?\n/);
                if (typeof _saveVFiles === 'function') _saveVFiles();
            }
        } catch (_) { /* el guardado diferido del script principal lo cubrirá */ }
    };

    /**
     * Registro de actividad para la revisión de integridad del concurso
     * (supabase/README.md). Si la migración no está aplicada, la RPC falla en
     * silencio y el concurso funciona igual.
     */
    const logActivity = (event, detail, withScript) => {
        try {
            if (typeof contestSb === 'undefined' || !contestSb) return;
            if (typeof contestCtx === 'undefined' || !contestCtx || !contestCtx.contestId) return;
            contestSb.rpc('log_contest_activity', {
                p_contest_id: contestCtx.contestId,
                p_challenge_code: String(contestCtx.challengeCode || ''),
                p_event: event,
                p_detail: detail || {},
                p_script: withScript ? editor.value.slice(0, 20000) : null
            }).then(() => {}, () => {});
        } catch (_) { /* nunca debe romper el editor */ }
    };

    const BLANK_SCRIPT = '#!/bin/bash\n';
    const BIG_PASTE_CHARS = 150;
    let reviewTimer = null;
    let locked = false;

    const hasContest = () =>
        typeof contestSb !== 'undefined' && contestSb &&
        typeof contestCtx !== 'undefined' && contestCtx && contestCtx.contestId;

    const showNotice = (title, text, kind) => {
        let box = document.getElementById('contest-integrity-notice');
        if (!box) {
            box = document.createElement('div');
            box.id = 'contest-integrity-notice';
            box.className = 'contest-integrity-notice';
            box.setAttribute('role', 'alertdialog');
            box.setAttribute('aria-modal', 'true');
            box.innerHTML =
                '<div class="contest-integrity-notice__card">' +
                '<p class="contest-integrity-notice__kicker"></p>' +
                '<h3 class="contest-integrity-notice__title"></h3>' +
                '<p class="contest-integrity-notice__text"></p>' +
                '<button type="button" class="contest-integrity-notice__btn">Entendido</button>' +
                '</div>';
            document.body.appendChild(box);
            box.querySelector('button').addEventListener('click', () => box.classList.remove('is-open'));
        }
        box.dataset.kind = kind;
        box.querySelector('.contest-integrity-notice__kicker').textContent =
            kind === 'out' ? 'descalificación' : 'aviso de integridad';
        box.querySelector('.contest-integrity-notice__title').textContent = title;
        box.querySelector('.contest-integrity-notice__text').textContent = text;
        box.classList.add('is-open');
        box.querySelector('button').focus();
    };

    const showStrikes = (count) => {
        const foot = document.querySelector('.contest-ide__foot');
        if (!foot || !count) return;
        let badge = document.getElementById('contest-ide-strikes');
        if (!badge) {
            badge = document.createElement('span');
            badge.id = 'contest-ide-strikes';
            badge.className = 'contest-ide__strikes';
            foot.insertBefore(badge, foot.firstChild);
        }
        badge.textContent = 'Avisos: ' + Math.min(3, count) + ' / 3';
    };

    const lockEditor = () => {
        locked = true;
        editor.readOnly = true;
        editor.classList.add('is-locked');
        if (runBtn) runBtn.disabled = true;
        if (sendBtn) sendBtn.disabled = true;
        const topSubmit = document.getElementById('contest-submit-btn');
        if (topSubmit) topSubmit.disabled = true;
        setState('descalificado', 'err');
    };

    const wipeEditor = () => {
        editor.value = BLANK_SCRIPT;
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        flush();
    };

    /** Aplica en pantalla lo que ha decidido la revisión del servidor. */
    const applyReview = (result) => {
        if (!result) return;
        if (result.strike) {
            wipeEditor();
            showStrikes(result.strikes);
        }
        if (result.disqualified) {
            lockEditor();
            showStrikes(3);
            showNotice(
                'Quedas fuera de este concurso',
                'Has acumulado tres avisos por copia. Tus envíos se han anulado y ya no puedes puntuar aquí. Si crees que es un error, escribe a soporte desde tu panel de cuenta.',
                'out'
            );
        } else if (result.strike) {
            showNotice(
                'Aviso ' + result.strikes + ' de 3',
                (result.summary ? result.summary + ' ' : '') +
                    'Se ha borrado tu trabajo en este reto. Escribe la solución en el editor: al tercer aviso quedas descalificado.',
                'strike'
            );
        }
    };

    const requestReview = () => {
        if (locked || !hasContest() || !contestSb.functions) return;
        contestSb.functions
            .invoke('contest-integrity', {
                body: {
                    contest_id: contestCtx.contestId,
                    challenge_code: String(contestCtx.challengeCode || ''),
                    script: editor.value.slice(0, 20000)
                }
            })
            .then((res) => applyReview(res && res.data), () => {});
    };

    const scheduleReview = (delay) => {
        clearTimeout(reviewTimer);
        reviewTimer = setTimeout(requestReview, delay);
    };

    /** Al abrir el reto: avisos acumulados y descalificación previa. */
    const loadStanding = () => {
        if (!hasContest()) return;
        contestSb
            .from('contest_integrity_reviews')
            .select('id', { count: 'exact', head: true })
            .eq('contest_id', contestCtx.contestId)
            .eq('action', 'strike')
            .then((res) => { if (res && res.count) showStrikes(res.count); }, () => {});
        contestSb
            .from('contest_disqualifications')
            .select('user_id')
            .eq('contest_id', contestCtx.contestId)
            .then((res) => { if (res && res.data && res.data.length) { lockEditor(); showStrikes(3); } }, () => {});
    };

    const setBusy = (value) => {
        busy = value;
        if (runBtn) runBtn.disabled = value || locked;
        if (sendBtn) sendBtn.disabled = value || locked;
    };

    const runScript = async () => {
        if (busy || locked || typeof runCommand !== 'function') return;
        flush();
        setBusy(true);
        setState('ejecutando…', 'run');
        logActivity('run', { lines: editor.value.split('\n').length }, true);
        try {
            if (typeof term !== 'undefined' && term) {
                term.write('\r\n\x1b[38;5;183m▶ bash ~/ctf/contest_solution.sh\x1b[0m\r\n');
                term.focus();
            }
            await runCommand('bash ~/ctf/contest_solution.sh');
            setState('prueba terminada', 'ok');
        } catch (err) {
            setState('error al ejecutar', 'err');
        } finally {
            setBusy(false);
        }
    };

    const submitScript = async () => {
        if (busy || locked || typeof termContestSubmit !== 'function') return;
        flush();
        setBusy(true);
        setState('validando…', 'run');
        logActivity('submit', { lines: editor.value.split('\n').length }, true);
        try {
            await termContestSubmit(['contest_submit', '@contest_solution.sh']);
            setState('envío procesado', 'ok');
            scheduleReview(400);
        } catch (err) {
            setState('error al enviar', 'err');
        } finally {
            setBusy(false);
        }
    };

    editor.addEventListener('input', () => {
        renderGutter();
        renderPosition();
        setState('guardando…', 'run');
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => setState('guardado', ''), 450);
    });
    editor.addEventListener('scroll', () => { gutter.scrollTop = editor.scrollTop; });
    ['keyup', 'click', 'focus'].forEach((evt) => editor.addEventListener(evt, renderPosition));

    editor.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (e.shiftKey) submitScript();
            else runScript();
            return;
        }
        if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            editor.setRangeText('    ', start, end, 'end');
            editor.dispatchEvent(new Event('input', { bubbles: true }));
        }
    });

    editor.addEventListener('paste', (e) => {
        const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
        logActivity('paste', { chars: text.length, lines: text.split('\n').length });
        if (text.length >= BIG_PASTE_CHARS) scheduleReview(1800);
    });
    window.addEventListener('blur', () => logActivity('blur'));
    window.addEventListener('focus', () => logActivity('focus'));
    setTimeout(() => { logActivity('open'); loadStanding(); }, 1500);

    if (runBtn) runBtn.addEventListener('click', runScript);
    if (sendBtn) sendBtn.addEventListener('click', submitScript);

    // El script principal rellena el editor al iniciar el modo concurso.
    const sync = () => { renderGutter(); renderPosition(); };
    sync();
    setTimeout(sync, 300);
    setTimeout(sync, 1200);
})();
