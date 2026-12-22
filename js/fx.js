/*
 * Sonidos y pequeñas celebraciones.
 *
 *  - Sonidos generados con WebAudio (sin archivos), a volumen bajo. El
 *    contexto de audio se crea con el primer clic o tecla, nunca al cargar,
 *    y nada suena al pasar el ratón.
 *  - Interruptor en la cabecera; se recuerda en `bxf_sound` (y en la cuenta,
 *    vía prefs-sync.js).
 *  - Aciertos y fallos se detectan mirando lo que la página ya pinta (el
 *    estado de la flag, el veredicto del concurso, el mensaje de la lección),
 *    sin tocar esa lógica.
 *  - Con prefers-reduced-motion no hay confeti ni contadores animados; las
 *    animaciones CSS ya las anula base.css.
 */
(function () {
    'use strict';
    const KEY = 'bxf_sound';
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    let ctx = null;

    const enabled = () => localStorage.getItem(KEY) !== '0';

    // ---------- Sonido ----------
    function audio() {
        if (!enabled()) return null;
        try {
            if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
            if (ctx.state === 'suspended') ctx.resume();
            return ctx;
        } catch (_) { return null; }
    }
    /** Una nota: frecuencia en Hz, inicio y duración en segundos, volumen de 0 a 1. */
    function note(freq, start, dur, vol, type) {
        const ac = audio();
        if (!ac) return;
        const t = ac.currentTime + start;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ac.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
    }
    const SOUNDS = {
        tick: () => note(660, 0, 0.05, 0.04, 'triangle'),
        nav: () => note(520, 0, 0.06, 0.04, 'triangle'),
        toggle: () => { note(440, 0, 0.05, 0.05, 'triangle'); note(660, 0.05, 0.07, 0.05, 'triangle'); },
        ok: () => { note(523, 0, 0.1, 0.09); note(659, 0.08, 0.1, 0.09); note(784, 0.16, 0.2, 0.1); },
        fail: () => { note(220, 0, 0.12, 0.08, 'sawtooth'); note(165, 0.1, 0.2, 0.07, 'sawtooth'); },
        big: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.09, i === 4 ? 0.4 : 0.14, 0.1)),
        warn: () => { note(392, 0, 0.12, 0.07, 'square'); note(392, 0.16, 0.12, 0.07, 'square'); }
    };
    function play(name) { if (SOUNDS[name]) try { SOUNDS[name](); } catch (_) { /* sin audio */ } }

    // ---------- Confeti ----------
    function confetti(amount) {
        if (calm) return;
        const cv = document.createElement('canvas');
        cv.className = 'fx-confetti';
        cv.width = window.innerWidth; cv.height = window.innerHeight;
        document.body.appendChild(cv);
        const g = cv.getContext('2d');
        const colors = ['#cba6f7', '#89b4fa', '#a6e3a1', '#f9e2af', '#f38ba8'];
        const n = Math.min(amount || 60, window.innerWidth < 700 ? 40 : 120);
        const parts = Array.from({ length: n }, () => ({
            x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.35,
            vx: (Math.random() - 0.5) * 11, vy: -Math.random() * 9 - 3, s: 4 + Math.random() * 5,
            r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[Math.floor(Math.random() * colors.length)]
        }));
        const t0 = performance.now();
        (function frame(now) {
            const life = (now - t0) / 1600;
            g.clearRect(0, 0, cv.width, cv.height);
            if (life >= 1) { cv.remove(); return; }
            g.globalAlpha = life < 0.7 ? 1 : (1 - life) / 0.3;
            parts.forEach((p) => {
                p.vy += 0.28; p.x += p.vx; p.y += p.vy; p.r += p.vr;
                g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); g.restore();
            });
            requestAnimationFrame(frame);
        })(t0);
    }

    function celebrate(kind) {
        if (kind === 'big') { play('big'); confetti(120); return; }
        if (kind === 'ok') { play('ok'); confetti(45); return; }
        if (kind === 'fail') play('fail');
        if (kind === 'warn') play('warn');
    }

    // ---------- Qué dispara cada cosa ----------
    // Clics: menú, botones principales y casillas. Nunca el paso del ratón.
    document.addEventListener('click', (e) => {
        const t = e.target.closest && e.target.closest('a, button, input[type=checkbox], [role=tab], .module-item, .cr-row');
        if (!t || t.classList.contains('fx-sound-btn')) return;
        if (t.matches('.site-nav a, [role=tab], .lb-tab-btn, .learn-level-pill, .ctf-side-cat')) play('nav');
        else if (t.matches('.btn--primary, .btn--tone, input[type=checkbox], .module-item, .cr-row, .ctf-card-open')) play('tick');
    }, true);

    // Flags del CTF: main.js pinta el resultado en .solve-status.
    // Veredicto de los concursos: contest-room.js lo pinta en #verdict[data-kind].
    const seen = new WeakMap();
    const obs = new MutationObserver((muts) => {
        muts.forEach((m) => {
            const el = m.target;
            if (!el || el.nodeType !== 1) return;
            if (el.classList.contains('solve-status')) {
                const state = el.classList.contains('solve-status--first-blood') ? 'big' : el.classList.contains('success') ? 'ok' : el.classList.contains('error') ? 'fail' : '';
                const text = state + '|' + el.textContent;
                if (!state || seen.get(el) === text) return;
                seen.set(el, text);
                celebrate(state);
            } else if (el.id === 'verdict' && m.attributeName === 'data-kind') {
                const k = el.dataset.kind;
                celebrate(k === 'pass' ? 'big' : k === 'fail' ? 'fail' : (k === 'strike' || k === 'out') ? 'warn' : '');
            }
        });
    });
    function watch() {
        obs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'data-kind'] });
    }

    // Lecciones de Learn: la terminal avisa a learn.html con un mensaje.
    window.addEventListener('message', (e) => {
        if (e.origin !== window.location.origin) return;
        const d = e.data || {};
        if (d.type === 'CHALLENGE_SUCCESS') {
            const before = document.querySelectorAll('.learn-level-head.is-complete').length;
            celebrate('ok');
            // Si con esta lección se completa un nivel, la celebración es mayor.
            setTimeout(() => { if (document.querySelectorAll('.learn-level-head.is-complete').length > before) celebrate('big'); }, 900);
        } else if (d.type === 'BASH_LEARN_RESULT' && d.ok === false) {
            celebrate('fail');
        }
    });

    // ---------- Cifras que cuentan hasta su valor ----------
    function countUp(el) {
        const m = el.textContent.trim().match(/^(\d{1,6})$/);
        if (!m || el.dataset.fxCounted) return;
        el.dataset.fxCounted = '1';
        const end = Number(m[1]);
        if (calm || end < 2) return;
        const t0 = performance.now();
        (function step(now) {
            const p = Math.min(1, (now - t0) / 700);
            el.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
            if (p < 1) requestAnimationFrame(step);
        })(t0);
    }
    function counters() {
        document.querySelectorAll('.home-hero dd, .page-head b, .learn-stats b, .cr-stat b').forEach(countUp);
    }

    // ---------- Interruptor de sonido ----------
    const ICON_ON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const ICON_OFF = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    function paintButton(btn) {
        const on = enabled();
        btn.innerHTML = on ? ICON_ON : ICON_OFF;
        btn.setAttribute('aria-pressed', String(on));
        const label = on ? (es() ? 'Sonido activado. Pulsa para silenciar.' : 'Sound on. Click to mute.') : (es() ? 'Sonido silenciado. Pulsa para activar.' : 'Sound muted. Click to turn on.');
        btn.title = label;
        btn.setAttribute('aria-label', label);
    }
    function mountButton() {
        const tools = document.querySelector('.site-header__tools');
        if (!tools || tools.querySelector('.fx-sound-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fx-sound-btn';
        paintButton(btn);
        btn.addEventListener('click', () => {
            localStorage.setItem(KEY, enabled() ? '0' : '1');
            paintButton(btn);
            play('toggle');
        });
        tools.insertBefore(btn, tools.firstChild);
        window.addEventListener('bxf-lang-changed', () => paintButton(btn));
        window.addEventListener('storage', (e) => { if (e.key === KEY) paintButton(btn); });
        window.addEventListener('bxf-prefs-synced', () => paintButton(btn));
    }

    // La entrada escalonada solo vale para la primera carga de la página.
    function intro() {
        if (calm) return;
        document.body.classList.add('fx-intro');
        setTimeout(() => document.body.classList.remove('fx-intro'), 3200);
    }

    function init() { intro(); mountButton(); watch(); counters(); }
    window.BXFfx = { play, celebrate, confetti };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
