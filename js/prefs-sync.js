/*
 * Ajustes que viajan con la cuenta.
 *
 * Con sesión iniciada, copia a tu perfil (profiles.prefs, vía bxf_set_pref)
 * lo que antes vivía solo en este navegador, y lo recupera al entrar desde
 * otro equipo:
 *   - ui:     idioma, tamaños de letra de las terminales, reparto de paneles
 *   - notes:  las notas de cada lección de Learn
 *   - drafts: el borrador del editor de cada lección de Bash
 *
 * localStorage sigue siendo la copia inmediata y la única sin sesión. Al
 * cargar, lo de la cuenta manda; lo que solo exista aquí se sube.
 */
(function () {
    'use strict';
    const UI_KEYS = ['lang', 'bxf_sound', 'bxf_tty_font', 'bxf_learn_font', 'bxf_learn_split', 'bxf_learn_edit_h'];
    const GROUPS = [
        { pref: 'notes', prefix: 'scratch_', max: 4000 },
        { pref: 'drafts', prefix: 'bash_draft_', max: 6000 }
    ];
    const proto = Storage.prototype;
    const rawSet = proto.setItem;
    const rawRemove = proto.removeItem;
    let ready = false;      // hay sesión y ya se hizo la primera carga
    const dirty = new Set(); // prefs pendientes de subir: 'ui' | 'notes' | 'drafts'
    let timer = null;

    function prefFor(key) {
        if (UI_KEYS.includes(key)) return 'ui';
        const g = GROUPS.find((x) => String(key).startsWith(x.prefix));
        return g ? g.pref : null;
    }

    function collect(pref) {
        const out = {};
        if (pref === 'ui') {
            UI_KEYS.forEach((k) => { const v = localStorage.getItem(k); if (v != null) out[k] = v; });
            return out;
        }
        const g = GROUPS.find((x) => x.pref === pref);
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || !k.startsWith(g.prefix)) continue;
            const v = localStorage.getItem(k);
            if (v) out[k.slice(g.prefix.length)] = v.slice(0, g.max);
        }
        return out;
    }

    function schedule(pref) {
        dirty.add(pref);
        if (!ready) return;
        clearTimeout(timer);
        timer = setTimeout(flush, 1500);
    }

    async function flush() {
        if (!ready || !window._sbClient) return;
        const todo = [...dirty];
        dirty.clear();
        for (const pref of todo) {
            try { await window._sbClient.rpc('bxf_set_pref', { p_key: pref, p_value: collect(pref) }); }
            catch (_) { dirty.add(pref); }
        }
    }

    // Cualquier escritura en una clave sincronizada marca su grupo para subir.
    proto.setItem = function (key, value) {
        rawSet.call(this, key, value);
        if (this === window.localStorage) { const p = prefFor(key); if (p) schedule(p); }
    };
    proto.removeItem = function (key) {
        rawRemove.call(this, key);
        if (this === window.localStorage) { const p = prefFor(key); if (p) schedule(p); }
    };

    function applyUi(remote) {
        const before = localStorage.getItem('lang');
        Object.keys(remote).forEach((k) => {
            if (UI_KEYS.includes(k) && typeof remote[k] === 'string') rawSet.call(localStorage, k, remote[k]);
        });
        const lang = localStorage.getItem('lang');
        if (lang && lang !== before && typeof window.setLanguage === 'function') window.setLanguage(lang);
        const split = Number(localStorage.getItem('bxf_learn_split'));
        if (split >= 25 && split <= 75) document.body.style.setProperty('--ite-split', split + '%');
        const edit = Number(localStorage.getItem('bxf_learn_edit_h'));
        if (edit >= 20 && edit <= 80) document.body.style.setProperty('--ite-editor-h', edit + '%');
        window.dispatchEvent(new Event('bxf-prefs-synced'));
    }

    async function start() {
        let sb = null;
        for (let i = 0; i < 40 && !(sb = window._sbClient); i++) await new Promise((r) => setTimeout(r, 150));
        if (!sb) return;
        try {
            const { data: sess } = await sb.auth.getSession();
            if (!sess || !sess.session) return;
            const { data, error } = await sb.rpc('bxf_get_prefs');
            if (error) return; // la función aún no existe en la base de datos
            const prefs = data || {};
            // Lo local que la cuenta no tiene se sube; lo demás lo manda la cuenta.
            const localUi = collect('ui');
            const remoteUi = prefs.ui || {};
            if (Object.keys(localUi).some((k) => !(k in remoteUi))) dirty.add('ui');
            applyUi(remoteUi);
            GROUPS.forEach((g) => {
                const remote = prefs[g.pref] || {};
                const local = collect(g.pref);
                if (Object.keys(local).some((k) => !(k in remote))) dirty.add(g.pref);
                Object.keys(remote).forEach((id) => {
                    if (typeof remote[id] === 'string') rawSet.call(localStorage, g.prefix + id, remote[id]);
                });
            });
            ready = true;
            if (dirty.size) flush();
        } catch (_) { /* sin red: se queda la copia local */ }
    }

    window.addEventListener('pagehide', () => { if (dirty.size) flush(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
