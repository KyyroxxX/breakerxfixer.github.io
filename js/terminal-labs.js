/*
 * Cargar retos de archivo dentro de la terminal.
 *
 * Añade a terminal.html un botón «Retos» que deja los archivos del reto
 * elegido dentro del Linux (en ~/reto/<ID>/), para resolverlo ahí mismo con
 * las herramientas de la máquina (base64, xxd, md5sum, awk, gzip, tar…).
 *
 * Solo los retos con archivos: los web se resuelven online desde tu equipo,
 * porque esta terminal es un emulador sin internet.
 */
(function () {
    'use strict';
    const es = () => (localStorage.getItem('lang') || 'es') !== 'en';
    const tr = (a, b) => (es() ? a : b);
    const challenges = (window.BXF_CTF_ALL_CHALLENGES || []).filter((c) => c.assets && c.assets.length && !c.endpoint);
    if (!challenges.length) return;

    const CAT_ORDER = ['SOC', 'Crypto', 'Forensics', 'Rev', 'Programming', 'OSINT', 'Hardware'];
    let dialog = null;
    let busy = false;

    function vm() { return window.bxfTerminal || null; }

    async function waitReady() {
        // La máquina puede no existir aún (carga por URL) o estar arrancando: hasta ~90 s.
        for (let i = 0; i < 300; i++) {
            const v = vm();
            if (v && v.ready) return v;
            await new Promise((r) => setTimeout(r, 300));
        }
        return null;
    }

    function say(text, color) {
        const v = vm();
        if (v && v.term) v.term.write('\r\n\x1b[' + (color || '36') + 'm' + text + '\x1b[0m\r\n');
    }

    async function load(ch) {
        if (busy) return;
        busy = true;
        close();
        say(tr('Cargando el reto ' + ch.id + '…', 'Loading challenge ' + ch.id + '…'), '33');
        const v = await waitReady();
        if (!v) { say(tr('La máquina todavía está arrancando. Prueba en un momento.', 'The machine is still booting. Try again shortly.'), '31'); busy = false; return; }
        try {
            const dir = '/root/reto/' + ch.id;
            await v.exec('mkdir -p ' + dir, 15000);
            for (const a of ch.assets) {
                const res = await fetch(a.path);
                if (!res.ok) throw new Error(a.name + ': HTTP ' + res.status);
                const bytes = new Uint8Array(await res.arrayBuffer());
                await v.writeFile('.bxf_lab', bytes);
                // Nombre saneado: solo el archivo, nunca rutas hacia arriba.
                const safe = String(a.name).replace(/[^\w.\-]/g, '_');
                await v.exec('cp /mnt/.bxf_lab ' + dir + '/' + safe + '; rm -f /mnt/.bxf_lab', 15000);
            }
            v.run('cd ' + dir + ' && ls -la');
            say(tr('Listo. Los archivos del reto ' + ch.id + ' están en ~/reto/' + ch.id + '/. Resuélvelo aquí; la flag tiene la forma bxf{...}.',
                'Done. The files for ' + ch.id + ' are in ~/reto/' + ch.id + '/. Solve it here; the flag looks like bxf{...}.'), '32');
        } catch (err) {
            say(tr('No se pudo cargar: ', 'Could not load: ') + ((err && err.message) || err), '31');
        }
        busy = false;
    }

    function buildDialog() {
        if (dialog) return dialog;
        dialog = document.createElement('div');
        dialog.className = 'labs-overlay';
        dialog.hidden = true;
        const groups = {};
        challenges.forEach((c) => { (groups[c.category] = groups[c.category] || []).push(c); });
        const cats = CAT_ORDER.filter((c) => groups[c]).concat(Object.keys(groups).filter((c) => !CAT_ORDER.includes(c)));
        let html = '<div class="labs" role="dialog" aria-modal="true" aria-labelledby="labs-title">' +
            '<header class="labs__head"><h2 id="labs-title">' + tr('Cargar un reto', 'Load a challenge') + '</h2>' +
            '<button type="button" class="labs__close" aria-label="' + tr('Cerrar', 'Close') + '">×</button></header>' +
            '<p class="labs__note">' + tr('Deja los archivos del reto en ~/reto/&lt;ID&gt;/ para resolverlo aquí. Los retos web se hacen online, desde tu equipo.',
                'Drops the challenge files in ~/reto/&lt;ID&gt;/ to solve it here. Web challenges are done online, from your own machine.') + '</p>' +
            '<div class="labs__list">';
        cats.forEach((cat) => {
            html += '<div class="labs__cat">' + esc(cat) + '</div>';
            groups[cat].forEach((c) => {
                html += '<button type="button" class="labs__item" data-id="' + esc(c.id) + '">' +
                    '<span class="labs__id">' + esc(c.id) + '</span>' +
                    '<span class="labs__name">' + esc(es() ? c.titleES : c.titleEN) + '</span>' +
                    '<span class="labs__diff badge ' + esc(c.diffClass) + '">' + esc(c.difficulty) + '</span></button>';
            });
        });
        html += '</div></div>';
        dialog.innerHTML = html;
        document.body.appendChild(dialog);
        dialog.querySelector('.labs__close').addEventListener('click', close);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dialog.hidden) close(); });
        dialog.querySelectorAll('.labs__item').forEach((b) => {
            b.addEventListener('click', () => {
                const ch = challenges.find((c) => c.id === b.dataset.id);
                if (ch) load(ch);
            });
        });
        return dialog;
    }

    function open() { buildDialog(); dialog.hidden = false; }
    function close() { if (dialog) dialog.hidden = true; }

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function mount() {
        const bar = document.querySelector('.tty__bar .tty__actions');
        if (!bar || bar.querySelector('.labs-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tty__btn labs-btn';
        btn.textContent = tr('Retos', 'Challenges');
        btn.title = tr('Cargar los archivos de un reto en esta terminal', 'Load a challenge\'s files into this terminal');
        btn.addEventListener('click', open);
        bar.insertBefore(btn, bar.firstChild);
    }

    // terminal.html?reto=ID carga ese reto al arrancar (enlace desde la ficha del CTF).
    function autoload() {
        const id = new URLSearchParams(location.search).get('reto');
        const ch = id && challenges.find((c) => c.id === id.toUpperCase());
        if (ch) load(ch);
    }

    window.BXFTermLabs = { open };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoload);
    else autoload();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
})();
