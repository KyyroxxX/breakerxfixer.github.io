/*
 * Sala de un reto de concurso (reto.html).
 *
 * El participante escribe su script en el editor, lo prueba en un Linux real
 * con Bash (js/linux-vm.js) y lo envía. Cada envío lo evalúa la Edge Function
 * `contest-judge` (Claude ejecuta el script contra el enunciado) y la función
 * `contest-integrity` vigila las copias. Ver supabase/README.md.
 *
 * El reto llega desde contests.html en localStorage (bxf_contest_terminal_ctx).
 */
(function () {
    const CTX_KEY = 'bxf_contest_terminal_ctx';
    const BLANK = '#!/bin/bash\n\n';
    const BIG_PASTE_CHARS = 150;
    const $ = (id) => document.getElementById(id);

    let ctx = null;
    try {
        ctx = JSON.parse(localStorage.getItem(CTX_KEY) || 'null');
    } catch (_) {
        ctx = null;
    }
    if (!ctx || !ctx.contestId || !ctx.challengeCode) {
        window.location.replace('/contests.html');
        return;
    }
    if (!window.BXFLinux) return;

    const code = $('ide-code');
    const gutter = $('ide-gutter');
    const stateEl = $('ide-state');
    const runBtn = $('ide-run');
    const sendBtn = $('ide-send');
    const verdictEl = $('verdict');
    const draftKey = 'bxf_room_draft_' + ctx.contestId + '_' + ctx.challengeCode;
    const returnUrl = ctx.returnUrl || '/contests.html?id=' + encodeURIComponent(ctx.contestId);

    let sb = null;
    let busy = false;
    let locked = false;   // descalificado: ni escribir, ni probar, ni enviar
    let solved = false;   // resuelto: ya no se envía, pero se puede seguir probando
    let reviewTimer = null;
    let vm = null;
    let gated = false;    // falta compartir la pantalla (concursos con screen_required)
    let screenRec = null;

    const es = () => document.documentElement.lang !== 'en';
    const tr = (a, b) => (es() ? a : b);

    // ---------- Enunciado ----------
    $('room-code').textContent = ctx.challengeCode;
    $('room-points').textContent = (ctx.challengePoints || '0') + ' pts';
    $('room-title').textContent = ctx.challengeTitle || ctx.challengeCode;
    $('room-text').textContent = (ctx.challengeDescription || '').trim();
    $('room-contest').textContent = ctx.contestTitle || '';
    $('room-back').href = returnUrl;
    $('verdict-back').href = returnUrl;
    $('screen-gate-back').href = returnUrl;
    document.title = ctx.challengeCode + ' · ' + (ctx.contestTitle || 'Concurso') + ' — Breaker x Fixer';

    // ---------- Tiempo que queda ----------
    const endMs = ctx.endsAt ? new Date(ctx.endsAt).getTime() : NaN;
    const clock = $('room-clock');
    if (clock && !Number.isNaN(endMs)) {
        const tick = () => {
            const left = Math.floor((endMs - Date.now()) / 1000);
            clock.hidden = false;
            if (left <= 0) {
                clock.textContent = tr('Terminado', 'Over');
                clock.dataset.kind = 'over';
                clearInterval(clockTimer);
                return;
            }
            const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
            const two = (n) => String(n).padStart(2, '0');
            clock.textContent = h >= 24 ? tr('Quedan ', 'Ends in ') + Math.floor(h / 24) + ' d' : (h ? h + ':' : '') + two(m) + ':' + two(s);
            clock.dataset.kind = left <= 300 ? 'soon' : '';
        };
        const clockTimer = setInterval(tick, 1000);
        tick();
    }

    // ---------- Editor ----------
    const setState = (text, kind) => {
        stateEl.textContent = text;
        stateEl.dataset.kind = kind || '';
    };

    const renderGutter = () => {
        const lines = code.value.split('\n').length;
        let out = '';
        for (let i = 1; i <= lines; i++) out += i + '\n';
        gutter.textContent = out;
        gutter.scrollTop = code.scrollTop;
    };

    const renderPos = () => {
        const before = code.value.slice(0, code.selectionStart).split('\n');
        $('ide-pos').textContent = 'Ln ' + before.length + ', Col ' + (before[before.length - 1].length + 1);
    };

    let saveTimer = null;
    const saveDraft = () => {
        try { localStorage.setItem(draftKey, code.value); } catch (_) { /* sin almacenamiento */ }
        setState(tr('guardado', 'saved'), '');
    };

    try { code.value = localStorage.getItem(draftKey) || BLANK; } catch (_) { code.value = BLANK; }
    renderGutter();

    code.addEventListener('input', () => {
        renderGutter();
        renderPos();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveDraft, 400);
    });
    code.addEventListener('scroll', () => { gutter.scrollTop = code.scrollTop; });
    ['keyup', 'click', 'focus'].forEach((evt) => code.addEventListener(evt, renderPos));
    code.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (e.shiftKey) submit();
            else runScript();
        } else if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            code.setRangeText('    ', code.selectionStart, code.selectionEnd, 'end');
            code.dispatchEvent(new Event('input', { bubbles: true }));
        }
    });

    const setBusy = (value) => {
        busy = value;
        // Probar necesita la máquina; enviar no: si Linux no arranca, el concurso sigue.
        runBtn.disabled = value || locked || gated || !vm || !vm.ready;
        sendBtn.disabled = value || locked || gated || solved;
    };

    // ---------- Máquina Linux ----------
    const bootEl = $('tty-boot');
    const ttyState = $('tty-state');
    const STEP = {
        emulator: ['descargando el emulador…', 'downloading the emulator…'],
        image: ['descargando Linux', 'downloading Linux'],
        kernel: ['iniciando el núcleo…', 'starting the kernel…'],
        shell: ['instalando Bash…', 'installing Bash…']
    };
    const setTty = (state, label) => {
        ttyState.dataset.state = state;
        ttyState.textContent = label;
    };

    vm = window.BXFLinux.create({
        termEl: $('tty-term'),
        fontSize: 13,
        welcome: tr(
            'Escribe tu solución a la izquierda. «Probar» la ejecuta aquí; «Enviar» la manda al juez.',
            'Write your solution on the left. "Test" runs it here; "Submit" sends it to the judge.'
        ),
        onProgress(pct, step, loaded, total) {
            $('tty-boot-fill').style.width = Math.round(pct) + '%';
            if (!STEP[step]) return;
            const text = tr(STEP[step][0], STEP[step][1]);
            $('tty-boot-step').textContent = step === 'image' && total
                ? text + ' · ' + (loaded / 1048576).toFixed(1) + ' / ' + (total / 1048576).toFixed(1) + ' MB'
                : text;
        },
        onReady() {
            setTty('ready', tr('encendida', 'running'));
            bootEl.classList.add('is-done');
            setBusy(busy);
        },
        onError(err) {
            setTty('error', 'error');
            bootEl.classList.add('is-error');
            $('tty-boot-title').textContent = tr('No ha podido arrancar', 'Could not boot');
            $('tty-boot-step').textContent = String((err && err.message) || err);
            $('tty-retry').hidden = false;
            setBusy(busy);
        }
    });

    const bootVm = (restart) => {
        $('tty-retry').hidden = true;
        bootEl.classList.remove('is-error', 'is-done');
        $('tty-boot-title').textContent = tr('Arrancando Linux', 'Booting Linux');
        setTty('booting', tr('arrancando', 'booting'));
        setBusy(busy);
        runBtn.disabled = true;
        return restart ? vm.restart() : vm.boot();
    };
    $('tty-clear').addEventListener('click', () => { vm.clear(); vm.focus(); });
    $('tty-restart').addEventListener('click', () => bootVm(true));
    $('tty-retry').addEventListener('click', () => bootVm(true));

    // ---------- Veredicto y avisos ----------
    const showVerdict = (kind, kicker, title, text, tests, closable) => {
        verdictEl.dataset.kind = kind;
        $('verdict-kicker').textContent = kicker;
        $('verdict-title').textContent = title;
        $('verdict-text').textContent = text;
        const list = $('verdict-tests');
        list.innerHTML = '';
        (tests || []).forEach((t) => {
            const li = document.createElement('li');
            const mark = document.createElement('span');
            // Un caso extra no lo pide el enunciado: si falla es una mejora, no un fallo.
            const tip = !t.passed && t.extra;
            mark.className = t.passed ? 'is-ok' : tip ? 'is-tip' : 'is-ko';
            mark.textContent = t.passed ? '✓' : tip ? '+' : '✗';
            const body = document.createElement('span');
            const name = document.createElement('b');
            name.textContent = (tip ? tr('Para mejorar: ', 'To improve: ') : '') + t.name;
            body.append(name, document.createTextNode(t.detail ? ' — ' + t.detail : ''));
            li.append(mark, body);
            list.appendChild(li);
        });
        $('verdict-close').hidden = closable === false;
        $('verdict-back').hidden = kind !== 'pass' && kind !== 'out';
        verdictEl.hidden = false;
        if (closable !== false) $('verdict-close').focus();
    };
    $('verdict-close').addEventListener('click', () => { verdictEl.hidden = true; code.focus(); });

    const showStrikes = (n) => {
        if (!n) return;
        const el = $('ide-strikes');
        el.hidden = false;
        el.textContent = tr('Avisos: ', 'Warnings: ') + Math.min(3, n) + ' / 3';
    };

    const lock = (label) => {
        locked = true;
        code.readOnly = true;
        setBusy(false);
        setState(label, 'err');
    };

    const markSolved = () => {
        $('room-solved').hidden = false;
        sendBtn.textContent = tr('Resuelto', 'Solved');
        solved = true;
        setBusy(busy);
    };

    // ---------- Registro de actividad e integridad ----------
    const logActivity = (event, detail, withScript) => {
        if (!sb) return;
        sb.rpc('log_contest_activity', {
            p_contest_id: ctx.contestId,
            p_challenge_code: String(ctx.challengeCode),
            p_event: event,
            p_detail: detail || {},
            p_script: withScript ? code.value.slice(0, 20000) : null
        }).then(() => {}, () => {});
    };

    const applyReview = (result) => {
        if (!result || !result.strike) return;
        rec.typed = true; // lo borra la plataforma
        code.value = BLANK;
        code.dispatchEvent(new Event('input', { bubbles: true }));
        saveDraft();
        showStrikes(result.strikes);
        if (result.disqualified) {
            showStrikes(3);
            lock(tr('descalificado', 'disqualified'));
            showVerdict('out', tr('descalificación', 'disqualification'),
                tr('Quedas fuera de este concurso', 'You are out of this contest'),
                tr('Has acumulado tres avisos por copia. Tus envíos se han anulado y ya no puedes puntuar aquí. Si crees que es un error, escribe a soporte desde tu panel de cuenta.',
                    'You have three warnings for copying. Your submissions are void and you can no longer score here. If you think this is a mistake, contact support from your account panel.'));
        } else {
            showVerdict('strike', tr('aviso de integridad', 'integrity warning'),
                tr('Aviso ' + result.strikes + ' de 3', 'Warning ' + result.strikes + ' of 3'),
                (result.summary ? result.summary + ' ' : '') +
                tr('Se ha borrado tu trabajo en este reto. Escribe la solución en el editor: al tercer aviso quedas descalificado.',
                    'Your work on this challenge was deleted. Write the solution in the editor: the third warning disqualifies you.'));
        }
    };

    const requestReview = async () => {
        if (!sb || locked) return;
        await flushRecording();
        sb.functions
            .invoke('contest-integrity', {
                body: { contest_id: ctx.contestId, challenge_code: String(ctx.challengeCode), script: code.value.slice(0, 20000) }
            })
            .then((res) => applyReview(res && res.data), () => {});
    };
    const scheduleReview = (ms) => {
        clearTimeout(reviewTimer);
        reviewTimer = setTimeout(requestReview, ms);
    };

    // ---------- Grabación de la sesión ----------
    // Se guarda cada cambio del editor con su hora para poder repetir la sesión
    // si hay dudas (repeticion.html). Nunca la pantalla, la cámara ni nada de
    // fuera de esta página. El participante lo ve anunciado arriba y en las normas.
    // Eventos: [ms, tipo, …]
    //   i texto · e posición borrados insertado · p/d caracteres pegados/arrastrados
    //   x texto sin teclear · b/f sale/vuelve · c copia el enunciado
    //   w ancho de la ventana (% de la pantalla) · r prueba · s envía
    //   g empieza a compartir la pantalla · h deja de compartirla · m más de un monitor
    const rec = {
        session: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)),
        seq: 0, buffer: [], last: code.value, off: false, sending: false, typed: false, pastedAt: 0
    };
    const record = (kind, ...data) => { if (!rec.off) rec.buffer.push([Date.now(), kind, ...data]); };
    record('i', rec.last);
    const recordEdit = () => {
        const a = rec.last;
        const b = code.value;
        if (a === b) return;
        let start = 0;
        const max = Math.min(a.length, b.length);
        while (start < max && a[start] === b[start]) start++;
        let endA = a.length;
        let endB = b.length;
        while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
        const inserted = b.slice(start, endB);
        if (!rec.typed && Date.now() - rec.pastedAt > 500 && inserted.length > 20) record('x', inserted.length);
        record('e', start, endA - start, inserted.slice(0, 20000));
        rec.last = b;
        rec.typed = false;
    };
    const flushRecording = async () => {
        if (rec.off || rec.sending || !sb || !rec.buffer.length) return;
        rec.sending = true;
        const batch = rec.buffer.splice(0, 500);
        try {
            const res = await sb.rpc('log_contest_replay', {
                p_contest_id: ctx.contestId, p_challenge_code: String(ctx.challengeCode),
                p_session: rec.session, p_seq: rec.seq, p_events: batch
            });
            if (res.error) rec.buffer = batch.concat(rec.buffer).slice(0, 20000);
            else if (res.data === false) { rec.off = true; rec.buffer = []; } // concurso sin vigilancia o sin sesión
            else rec.seq += 1;
        } catch (_) {
            rec.buffer = batch.concat(rec.buffer).slice(0, 20000);
        }
        rec.sending = false;
        const chip = $('room-rec');
        if (chip) chip.hidden = rec.off;
    };
    setInterval(flushRecording, 10000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushRecording(); });

    code.addEventListener('beforeinput', (e) => {
        const type = e.inputType || '';
        // Teclear, borrar, deshacer y pegar son del participante; lo demás es texto que aparece solo.
        rec.typed = type !== 'insertText' || (e.data || '').length <= 20;
        if (type === 'insertFromDrop') record('d', ((e.dataTransfer && e.dataTransfer.getData('text')) || e.data || '').length);
    });
    code.addEventListener('input', recordEdit);
    document.addEventListener('copy', () => {
        const sel = String(window.getSelection() || '');
        const from = document.querySelector('.room__statement');
        const node = window.getSelection() && window.getSelection().anchorNode;
        if (sel.length > 20 && from && node && from.contains(node)) record('c', sel.length);
    });
    let lastWidth = 0;
    const recordWidth = () => {
        if (!screen.availWidth || screen.availWidth < 900) return; // en móvil no dice nada
        const pct = Math.min(100, Math.round((window.outerWidth / screen.availWidth) * 100));
        if (Math.abs(pct - lastWidth) >= 5) { lastWidth = pct; record('w', pct); }
    };
    recordWidth();
    window.addEventListener('resize', recordWidth);

    code.addEventListener('paste', (e) => {
        const text = (e.clipboardData && e.clipboardData.getData('text')) || '';
        rec.pastedAt = Date.now();
        record('p', text.length);
        logActivity('paste', { chars: text.length, lines: text.split('\n').length });
        if (text.length >= BIG_PASTE_CHARS) scheduleReview(1800);
    });
    window.addEventListener('blur', () => { record('b'); logActivity('blur'); if (screenRec) screenRec.setAway(true); });
    window.addEventListener('focus', () => { record('f'); logActivity('focus'); if (screenRec) screenRec.setAway(false); });

    // ---------- Pantalla compartida ----------
    // En los concursos con screen_required no se ve el reto hasta compartir la
    // pantalla entera, y si se deja de compartir la sala se tapa otra vez. La
    // norma la impone el juez en el servidor; esto es la parte visible.
    const gateEl = $('screen-gate');
    const gateMsg = (text) => { $('screen-gate-msg').textContent = text || ''; $('screen-gate-msg').hidden = !text; };
    const setGate = (on, stopped) => {
        gated = on;
        gateEl.hidden = !on;
        $('main').inert = on;
        code.readOnly = on || locked;
        setBusy(busy);
        if (!on) return;
        $('screen-gate-title').textContent = stopped
            ? tr('Has dejado de compartir la pantalla', 'You stopped sharing your screen')
            : tr('Este concurso graba tu pantalla', 'This contest records your screen');
        $('screen-gate-go').textContent = stopped ? tr('Volver a compartir', 'Share again') : tr('Aceptar y compartir pantalla', 'Accept and share my screen');
        $('screen-gate-go').focus();
    };
    const GATE_ERRORS = {
        denied: ['No has dado permiso. Sin compartir la pantalla no puedes hacer este concurso.', 'You did not give permission. You cannot take this contest without sharing your screen.'],
        'not-screen': ['Has elegido una ventana o una pestaña. Tiene que ser «Toda la pantalla».', 'You chose a window or a tab. It must be "Entire screen".'],
        unsupported: ['Este navegador no puede compartir la pantalla. Entra desde un ordenador con Chrome, Edge o Firefox.', 'This browser cannot share the screen. Use a computer with Chrome, Edge or Firefox.']
    };
    const setupScreen = async () => {
        // Si la columna todavía no existe o falla la red, el juez decide al enviar.
        const { data } = await sb.from('contests').select('screen_required').eq('id', ctx.contestId).maybeSingle();
        const required = data ? !!data.screen_required : !!ctx.screenRequired;
        document.querySelectorAll('[data-screen-rule]').forEach((li) => { li.hidden = (li.dataset.screenRule === 'on') !== required; });
        if (!required) { setGate(false); return; }
        setGate(true);
        const { data: s } = await sb.auth.getSession();
        const userId = s && s.session ? s.session.user.id : null;
        if (!userId) {
            gateMsg(tr('Entra con tu cuenta para hacer el concurso.', 'Sign in to take the contest.'));
            $('screen-gate-go').disabled = true;
            return;
        }
        if (!window.BXFScreen || !window.BXFScreen.supported()) {
            gateMsg(tr(GATE_ERRORS.unsupported[0], GATE_ERRORS.unsupported[1]));
            $('screen-gate-go').disabled = true;
            return;
        }
        const chip = $('room-rec');
        screenRec = window.BXFScreen.create({
            sb, userId, contestId: ctx.contestId, code: ctx.challengeCode, session: rec.session,
            onStop() {
                record('h');
                flushRecording();
                chip.dataset.kind = '';
                setGate(true, true);
            },
            onTrouble(bad) {
                chip.dataset.kind = bad ? 'bad' : 'screen';
                chip.textContent = bad ? tr('no se guarda la pantalla: revisa tu conexión', 'screen not being saved: check your connection') : tr('pantalla grabada', 'screen recorded');
            }
        });
        $('screen-gate-go').addEventListener('click', async () => {
            const go = $('screen-gate-go');
            go.disabled = true;
            gateMsg('');
            const res = await screenRec.start();
            go.disabled = false;
            if (res !== 'ok') { gateMsg(tr(GATE_ERRORS[res][0], GATE_ERRORS[res][1])); return; }
            record('g');
            if (window.screen.isExtended) record('m');
            chip.dataset.kind = 'screen';
            chip.textContent = tr('pantalla grabada', 'screen recorded');
            setGate(false);
            code.focus();
        });
    };

    // Ritmo de escritura: cada 30 s con actividad se manda un resumen de cómo se ha
    // escrito (recuentos, nunca el texto ni las teclas). Da contexto a la revisión:
    // quien escribe de verdad corrige, salta por el código y prueba.
    const TYPING_WINDOW_MS = 30000;
    const rhythm = { typed: 0, deleted: 0, jumps: 0, activeSecs: new Set(), lastEnd: null };
    code.addEventListener('beforeinput', (e) => {
        const type = e.inputType || '';
        if (type === 'insertFromPaste' || type === 'insertFromDrop') return; // ya se registra como pegado
        const start = code.selectionStart;
        const selected = code.selectionEnd - start;
        if (type.startsWith('insert')) rhythm.typed += type === 'insertText' ? (e.data || '').length : 1;
        if (type.startsWith('delete') || selected > 0) rhythm.deleted += Math.max(1, selected);
        // Un salto es escribir en un punto distinto de donde se dejó el cursor.
        if (rhythm.lastEnd !== null && Math.abs(start - rhythm.lastEnd) > 1) rhythm.jumps += 1;
        rhythm.activeSecs.add(Math.floor(Date.now() / 1000));
    });
    code.addEventListener('input', () => { rhythm.lastEnd = code.selectionEnd; });
    const flushRhythm = () => {
        if (!rhythm.typed && !rhythm.deleted) return;
        logActivity('typing', {
            window_secs: TYPING_WINDOW_MS / 1000,
            active_secs: rhythm.activeSecs.size,
            typed: rhythm.typed,
            deleted: rhythm.deleted,
            jumps: rhythm.jumps,
            script_chars: code.value.length
        });
        rhythm.typed = 0;
        rhythm.deleted = 0;
        rhythm.jumps = 0;
        rhythm.activeSecs.clear();
    };
    setInterval(flushRhythm, TYPING_WINDOW_MS);

    // ---------- Probar y enviar ----------
    async function runScript() {
        if (busy || locked || gated || !vm.ready) return;
        setBusy(true);
        setState(tr('ejecutando…', 'running…'), 'run');
        try {
            await vm.writeFile('solucion.sh', code.value);
            vm.run('bash /mnt/solucion.sh');
            record('r');
            flushRhythm();
            logActivity('run', { lines: code.value.split('\n').length }, true);
            setState(tr('en ejecución en la terminal', 'running in the terminal'), 'ok');
        } catch (_) {
            setState(tr('no se ha podido ejecutar', 'could not run'), 'err');
        } finally {
            setBusy(false);
        }
    }

    const JUDGE_ERRORS = {
        NOT_AUTHENTICATED: ['Entra con tu cuenta para enviar soluciones.', 'Sign in to submit solutions.'],
        CONTEST_NOT_ACTIVE: ['El concurso todavía no admite envíos.', 'The contest is not accepting submissions yet.'],
        CONTEST_ENDED: ['El concurso ha terminado: ya no se admiten envíos.', 'The contest is over: submissions are closed.'],
        CONTEST_DISQUALIFIED: ['Estás descalificado de este concurso.', 'You are disqualified from this contest.'],
        CONTEST_NOT_FOUND: ['No se ha encontrado el concurso.', 'Contest not found.'],
        CHALLENGE_NOT_FOUND: ['No se ha encontrado el reto.', 'Challenge not found.'],
        EMPTY_SCRIPT: ['El script está vacío.', 'The script is empty.'],
        SCRIPT_TOO_LONG: ['El script es demasiado largo.', 'The script is too long.'],
        SCREEN_REQUIRED: ['No nos llegan las capturas de tu pantalla. Comprueba que la sigues compartiendo y tu conexión, y vuelve a enviarlo.', 'We are not receiving your screen. Check that you are still sharing it and your connection, then submit again.'],
        TOO_FAST: ['Espera unos segundos antes de volver a enviar.', 'Wait a few seconds before submitting again.'],
        JUDGE_BUSY: ['El juez está ocupado. Vuelve a enviarlo en un momento.', 'The judge is busy. Try again in a moment.'],
        JUDGE_UNAVAILABLE: ['El juez no está disponible ahora mismo. Tu script no se ha evaluado.', 'The judge is unavailable right now. Your script was not graded.'],
        JUDGE_NO_VERDICT: ['El juez no ha llegado a un veredicto. Vuelve a enviarlo.', 'The judge did not reach a verdict. Please submit again.']
    };

    async function submit() {
        if (busy || locked || gated || solved) return;
        if (!sb) return;
        const { data: sessionData } = await sb.auth.getSession();
        if (!sessionData || !sessionData.session) {
            showVerdict('fail', tr('envío', 'submission'), tr('Hace falta una cuenta', 'You need an account'),
                tr(JUDGE_ERRORS.NOT_AUTHENTICATED[0], JUDGE_ERRORS.NOT_AUTHENTICATED[1]));
            return;
        }
        setBusy(true);
        setState(tr('el juez está evaluando…', 'the judge is grading…'), 'run');
        flushRhythm();
        logActivity('submit', { lines: code.value.split('\n').length }, true);
        record('s');
        await flushRecording(); // la revisión lee la grabación: que llegue antes que el envío
        if (screenRec) await screenRec.now('submit');
        showVerdict('wait', tr('juez', 'judge'), tr('Evaluando tu envío', 'Grading your submission'),
            tr('Claude está ejecutando tu script con varios casos de prueba. Suele tardar menos de un minuto.',
                'Claude is running your script against several test cases. It usually takes under a minute.'), [], false);
        $('verdict-title').insertAdjacentHTML('afterbegin', '<span class="verdict__spinner" aria-hidden="true"></span>');

        let data = null;
        let errorCode = null;
        let retryAfter = 0;
        try {
            const res = await sb.functions.invoke('contest-judge', {
                body: { contest_id: ctx.contestId, challenge_code: String(ctx.challengeCode), script: code.value }
            });
            data = res.data;
            if (res.error) {
                errorCode = 'JUDGE_UNAVAILABLE';
                try {
                    const body = await res.error.context.json();
                    if (body && body.error) errorCode = body.error;
                    retryAfter = Number(body && body.retry_after_seconds) || 0;
                } catch (_) { /* respuesta sin cuerpo JSON */ }
            } else if (data && data.error) {
                errorCode = data.error;
            }
        } catch (_) {
            errorCode = 'JUDGE_UNAVAILABLE';
        }
        setBusy(false);

        if (errorCode || !data) {
            const msg = JUDGE_ERRORS[errorCode] || JUDGE_ERRORS.JUDGE_UNAVAILABLE;
            setState(tr('sin evaluar', 'not graded'), 'err');
            const text = errorCode === 'TOO_FAST' && retryAfter
                ? tr('Espera ' + retryAfter + ' segundos antes de volver a enviar.', 'Wait ' + retryAfter + ' seconds before submitting again.')
                : tr(msg[0], msg[1]);
            showVerdict('fail', tr('envío', 'submission'), tr('No se ha podido evaluar', 'Could not be graded'), text);
            return;
        }

        if (data.passed) {
            setState(tr('reto superado', 'challenge solved'), 'ok');
            markSolved();
            showVerdict('pass', tr('reto superado', 'challenge solved'),
                data.already_solved ? tr('Ya lo tenías resuelto', 'Already solved') : '+' + (data.points || 0) + ' ' + tr('puntos', 'points'),
                data.feedback || '', data.tests);
        } else {
            setState(tr('no supera las pruebas', 'does not pass the tests'), 'err');
            showVerdict('fail', tr('todavía no', 'not yet'), tr('No supera las pruebas', 'It does not pass the tests'),
                data.feedback || '', data.tests);
        }
        // La revisión de copia la pide el juez desde el servidor; aquí solo se aplica.
        if (data.integrity) applyReview(data.integrity);
    }

    runBtn.addEventListener('click', runScript);
    sendBtn.addEventListener('click', submit);

    // ---------- Arranque ----------
    const loadStanding = async () => {
        logActivity('open');
        sb.from('contest_integrity_reviews').select('id', { count: 'exact', head: true })
            .eq('contest_id', ctx.contestId).eq('action', 'strike')
            .then((res) => { if (res && res.count) showStrikes(res.count); }, () => {});
        sb.from('contest_disqualifications').select('user_id').eq('contest_id', ctx.contestId)
            .then((res) => {
                if (res && res.data && res.data.length) {
                    showStrikes(3);
                    lock(tr('descalificado', 'disqualified'));
                }
            }, () => {});
        if (ctx.challengeId) {
            const { data: sessionData } = await sb.auth.getSession();
            const uid = sessionData && sessionData.session ? sessionData.session.user.id : null;
            if (!uid) return;
            sb.from('contest_solves').select('id').eq('challenge_id', ctx.challengeId).eq('user_id', uid).limit(1)
                .then((res) => { if (res && res.data && res.data.length) markSolved(); }, () => {});
        }
    };

    const waitForSupabase = (tries) => {
        if (sb) return; // se llama desde dos sitios: que arranque una sola vez
        if (window._sbClient) {
            sb = window._sbClient;
            loadStanding();
            setupScreen();
            return;
        }
        if (tries < 120) setTimeout(() => waitForSupabase(tries + 1), 50);
    };

    setState(tr('guardado', 'saved'), '');
    bootVm(false);
    if (ctx.screenRequired) setGate(true); // que el reto no se vea ni un momento
    document.addEventListener('DOMContentLoaded', () => waitForSupabase(0));
    if (document.readyState !== 'loading') waitForSupabase(0);
})();
