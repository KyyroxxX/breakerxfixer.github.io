/*
 * Visita guiada.
 *
 * Nunca se lanza sola: empieza cuando alguien pulsa «Visita guiada de esta
 * página» en el pie (window.replayTutorial) o justo después de registrarse
 * (main.js deja la marca `show_tutorial` en localStorage).
 * Cada paso resalta un elemento de la página; si no existe, se salta.
 */
(function () {
    const FLAG = 'show_tutorial';

    const TOURS = {
        home: {
            es: [
                { title: 'Bienvenido', desc: 'Breaker x Fixer es un laboratorio para practicar ciberseguridad. Te enseño lo básico en medio minuto.' },
                { title: 'El menú', desc: 'Desde aquí llegas a los retos CTF, las lecciones de Learn, los writeups, los concursos y el ranking.', target: '.top-nav' },
                { title: 'Dos caminos', desc: 'Breaker es la parte ofensiva (CTF) y Fixer la defensiva (Linux y Bash). Los dos suman al mismo perfil.', target: '.home-tracks__grid' },
                { title: 'Idioma', desc: 'Puedes cambiar entre español e inglés cuando quieras.', target: '#lang-toggle' },
                { title: 'Tu cuenta', desc: 'Entra o crea una cuenta con un alias para guardar tu progreso. No pedimos email.', target: '.nav-profile' }
            ],
            en: [
                { title: 'Welcome', desc: 'Breaker x Fixer is a lab to practise cybersecurity. Here is the basics in half a minute.' },
                { title: 'The menu', desc: 'From here you reach the CTF challenges, the Learn lessons, writeups, contests and the leaderboard.', target: '.top-nav' },
                { title: 'Two tracks', desc: 'Breaker is the offensive side (CTF) and Fixer the defensive one (Linux and Bash). Both feed the same profile.', target: '.home-tracks__grid' },
                { title: 'Language', desc: 'Switch between Spanish and English at any time.', target: '#lang-toggle' },
                { title: 'Your account', desc: 'Sign in or create an account with an alias to keep your progress. We do not ask for email.', target: '.nav-profile' }
            ]
        },
        ctf: {
            es: [
                { title: 'Retos CTF', desc: 'Aquí están todos los retos, agrupados por categoría.' },
                { title: 'Filtros', desc: 'Busca por título o etiqueta y acota por dificultad y categoría.', target: '.ctf-dashboard__aside' },
                { title: 'API objetivo', desc: 'Los retos web apuntan a esta API. Úsala con curl, tus scripts o la terminal de la web.', target: '.api-target-info' },
                { title: 'Un reto', desc: 'Abre una tarjeta para ver la historia, el objetivo, una guía de arranque y el campo para enviar la flag.', target: '#ctf-list-container' }
            ],
            en: [
                { title: 'CTF challenges', desc: 'Every challenge is here, grouped by category.' },
                { title: 'Filters', desc: 'Search by title or tag and narrow by difficulty and category.', target: '.ctf-dashboard__aside' },
                { title: 'Target API', desc: 'Web challenges point at this API. Use it with curl, your scripts or the site terminal.', target: '.api-target-info' },
                { title: 'A challenge', desc: 'Open a card to see the story, the goal, a starter guide and the field to submit the flag.', target: '#ctf-list-container' }
            ]
        },
        learn: {
            es: [
                { title: 'Learn', desc: 'Lecciones cortas de Linux y Bash que se resuelven en una terminal dentro de la página.' },
                { title: 'Linux o Bash', desc: 'Elige el bloque y filtra por título si buscas algo concreto.', target: '.learn-toolbar' },
                { title: 'Lecciones', desc: 'Abre una lección: a la izquierda tienes qué hacer y a la derecha la terminal. Cuando termines, pulsa «Comprobar objetivo».', target: '.learn-tracks' },
                { title: 'Tu progreso', desc: 'Aquí ves cuántas llevas completadas.', target: '#learn-stats' }
            ],
            en: [
                { title: 'Learn', desc: 'Short Linux and Bash lessons solved in a terminal inside the page.' },
                { title: 'Linux or Bash', desc: 'Pick the track and filter by title if you are after something specific.', target: '.learn-toolbar' },
                { title: 'Lessons', desc: 'Open a lesson: what to do is on the left and the terminal on the right. When done, press “Check objective”.', target: '.learn-tracks' },
                { title: 'Your progress', desc: 'Here you see how many you have completed.', target: '#learn-stats' }
            ]
        },
        leaderboard: {
            es: [
                { title: 'Ranking', desc: 'La clasificación por puntos de retos CTF.' },
                { title: 'Filtros', desc: 'Busca a un jugador, cambia de temporada o mira solo a tus amigos. En «Vista» tienes también Learn y clanes.', target: '.lb-toolbar' },
                { title: 'Podio', desc: 'Los tres primeros. Pulsa en cualquiera para ver su perfil.', target: '#lb-podium' },
                { title: 'Tabla', desc: 'El resto de posiciones, con rango, puntos y flags.', target: '.lb-table-wrapper' }
            ],
            en: [
                { title: 'Leaderboard', desc: 'The ranking by CTF challenge points.' },
                { title: 'Filters', desc: 'Search for a player, switch season or see only your friends. “View” also has Learn and clans.', target: '.lb-toolbar' },
                { title: 'Podium', desc: 'The top three. Click any of them to see their profile.', target: '#lb-podium' },
                { title: 'Table', desc: 'Everyone else, with rank, points and flags.', target: '.lb-table-wrapper' }
            ]
        },
        writeups: {
            es: [
                { title: 'Writeups', desc: 'Máquinas y retos resueltos paso a paso.' },
                { title: 'Buscar y filtrar', desc: 'Busca por máquina o técnica y filtra por plataforma.', target: '.wu-tools' },
                { title: 'Comunidad', desc: 'Con una cuenta puedes enviar el tuyo en Markdown. Se publica cuando un moderador lo aprueba.', target: '#bxf-community-writeups' }
            ],
            en: [
                { title: 'Writeups', desc: 'Machines and challenges solved step by step.' },
                { title: 'Search and filter', desc: 'Search by machine or technique and filter by platform.', target: '.wu-tools' },
                { title: 'Community', desc: 'With an account you can submit yours in Markdown. It is published once a moderator approves it.', target: '#bxf-community-writeups' }
            ]
        },
        terminal: {
            es: [
                { title: 'Terminal', desc: 'Esto es un Linux de verdad funcionando dentro de tu navegador: núcleo real, shell real. Nada sale de tu ordenador.' },
                { title: 'La ventana', desc: 'Desde la barra cambias el tamaño de letra, limpias la pantalla, reinicias la máquina o la pones a pantalla completa.', target: '.terminal-topbar' },
                { title: 'Aquí se escribe', desc: 'Escribe como en cualquier Linux. Tabulador autocompleta y las flechas recorren el historial.', target: '#terminal-wrapper' },
                { title: 'Ideas para empezar', desc: 'Pulsa cualquiera de estos comandos para ejecutarlo.', target: '#tty-try' }
            ],
            en: [
                { title: 'Terminal', desc: 'This is a real Linux running inside your browser: real kernel, real shell. Nothing leaves your computer.' },
                { title: 'The window', desc: 'From the bar you change the font size, clear the screen, restart the machine or go full screen.', target: '.terminal-topbar' },
                { title: 'Type here', desc: 'Type as on any Linux. Tab autocompletes and the arrows walk the history.', target: '#terminal-wrapper' },
                { title: 'Ideas to start', desc: 'Click any of these commands to run it.', target: '#tty-try' }
            ]
        }
    };

    const tourForPath = (pathname) => {
        const p = (pathname || '/').toLowerCase();
        if (p.includes('sandbox.html')) return null; // entorno incrustado de Learn y concursos
        if (p.includes('terminal.html')) return 'terminal';
        if (p.includes('contest')) return null; // concursos tiene su propia guía (js/contests.js)
        if (p.includes('leaderboard.html')) return 'leaderboard';
        if (p.includes('learn.html')) return 'learn';
        if (p.includes('ctf.html')) return 'ctf';
        if (p.includes('writeup')) return 'writeups';
        if (p === '/' || p.endsWith('/index.html')) return 'home';
        return null;
    };

    const readFlag = () => {
        try { return localStorage.getItem(FLAG) === 'true'; } catch (_) { return false; }
    };
    const clearFlag = () => {
        try { localStorage.removeItem(FLAG); } catch (_) { /* sin almacenamiento */ }
    };

    class TutorialEngine {
        constructor() {
            this.lang = 'es';
            this.steps = [];
            this.index = 0;
            this.overlay = null;
            this.highlight = null;
            this.card = null;
            this.reposition = () => this.place();
        }

        build() {
            if (this.card) return;
            this.overlay = document.createElement('div');
            this.overlay.id = 'tutorial-overlay';
            this.highlight = document.createElement('div');
            this.highlight.className = 'tutorial-highlight';
            this.highlight.style.display = 'none';
            this.card = document.createElement('div');
            this.card.id = 'tutorial-card';
            this.card.setAttribute('role', 'dialog');
            this.card.setAttribute('aria-live', 'polite');
            document.body.append(this.overlay, this.highlight, this.card);
            this.overlay.addEventListener('click', () => this.finish());
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.card.classList.contains('active')) this.finish();
            });
        }

        start() {
            const key = tourForPath(window.location.pathname);
            clearFlag();
            if (!key) return;
            try { this.lang = localStorage.getItem('lang') === 'en' ? 'en' : 'es'; } catch (_) { /* es */ }
            this.steps = (TOURS[key][this.lang] || TOURS[key].es).filter((s) => !s.target || document.querySelector(s.target));
            if (!this.steps.length) return;
            this.build();
            this.index = 0;
            this.overlay.classList.add('active');
            this.card.classList.add('active');
            window.addEventListener('resize', this.reposition);
            this.render();
        }

        render() {
            const step = this.steps[this.index];
            const last = this.index === this.steps.length - 1;
            const t = this.lang === 'en'
                ? { next: 'Next', done: 'Done', skip: 'Skip', of: 'of' }
                : { next: 'Siguiente', done: 'Entendido', skip: 'Saltar', of: 'de' };
            this.card.innerHTML = '';
            const h = document.createElement('h3');
            h.textContent = step.title;
            const p = document.createElement('p');
            p.textContent = step.desc;
            const btns = document.createElement('div');
            btns.className = 'tutorial-btns';
            const next = document.createElement('button');
            next.type = 'button';
            next.className = 'tutorial-btn primary';
            next.id = 'tut-next';
            next.textContent = last ? t.done : t.next;
            next.addEventListener('click', () => (last ? this.finish() : this.go(this.index + 1)));
            btns.appendChild(next);
            if (!last) {
                const skip = document.createElement('button');
                skip.type = 'button';
                skip.className = 'tutorial-btn';
                skip.id = 'tut-skip';
                skip.textContent = t.skip;
                skip.addEventListener('click', () => this.finish());
                btns.appendChild(skip);
            }
            const count = document.createElement('div');
            count.className = 'tutorial-step-indicator';
            count.textContent = (this.index + 1) + ' ' + t.of + ' ' + this.steps.length;
            this.card.append(h, p, btns, count);

            const el = step.target ? document.querySelector(step.target) : null;
            if (el) {
                el.scrollIntoView({ block: 'center', behavior: 'auto' });
                this.overlay.style.background = 'transparent';
            } else {
                this.overlay.style.background = '';
            }
            this.place();
            next.focus();
        }

        place() {
            if (!this.card || !this.card.classList.contains('active')) return;
            const step = this.steps[this.index];
            const el = step && step.target ? document.querySelector(step.target) : null;
            if (!el) {
                this.highlight.style.display = 'none';
                this.card.style.top = '50%';
                this.card.style.left = '50%';
                this.card.style.transform = 'translate(-50%, -50%)';
                return;
            }
            const r = el.getBoundingClientRect();
            const pad = 6;
            const top = Math.max(4, r.top - pad);
            const height = Math.min(window.innerHeight - top - 4, r.height + pad * 2);
            Object.assign(this.highlight.style, {
                display: 'block',
                top: top + 'px',
                left: Math.max(4, r.left - pad) + 'px',
                width: Math.min(window.innerWidth - 8, r.width + pad * 2) + 'px',
                height: height + 'px'
            });
            const cardW = this.card.offsetWidth;
            const cardH = this.card.offsetHeight;
            let cardTop = top + height + 14;
            if (cardTop + cardH > window.innerHeight - 12) cardTop = top - cardH - 14;
            if (cardTop < 12) cardTop = Math.max(12, window.innerHeight - cardH - 12);
            let cardLeft = r.left + r.width / 2 - cardW / 2;
            cardLeft = Math.min(Math.max(12, cardLeft), window.innerWidth - cardW - 12);
            this.card.style.transform = 'none';
            this.card.style.top = cardTop + 'px';
            this.card.style.left = cardLeft + 'px';
        }

        go(i) {
            this.index = i;
            this.render();
        }

        finish() {
            if (!this.card) return;
            this.overlay.classList.remove('active');
            this.card.classList.remove('active');
            this.highlight.style.display = 'none';
            window.removeEventListener('resize', this.reposition);
        }
    }

    const engine = new TutorialEngine();
    window._tutEngine = engine;

    const startIfRequested = () => {
        if (readFlag()) setTimeout(() => engine.start(), 500);
    };

    /** main.js y terminal.html la llaman al resolver la sesión. */
    window.checkAndShowTutorial = startIfRequested;
    /** Compatibilidad: ya no hay aviso automático para invitados. */
    window.startGuestPrompt = () => {};

    window.replayTutorial = () => {
        if (tourForPath(window.location.pathname)) {
            engine.start();
            return;
        }
        try { localStorage.setItem(FLAG, 'true'); } catch (_) { /* sin almacenamiento */ }
        window.location.reload();
    };

    window.replayTutorialForPath = (href) => {
        try { localStorage.setItem(FLAG, 'true'); } catch (_) { /* sin almacenamiento */ }
        window.location.href = new URL(typeof href === 'string' ? href : '/', window.location.origin).href;
    };

    window.BXF_TUTORIAL_ROUTES = [
        { path: '/', labelEn: 'Home', labelEs: 'Inicio' },
        { path: '/ctf.html', labelEn: 'CTF', labelEs: 'CTF' },
        { path: '/learn.html', labelEn: 'Learn', labelEs: 'Learn' },
        { path: '/writeups.html', labelEn: 'Writeups', labelEs: 'Writeups' },
        { path: '/leaderboard.html', labelEn: 'Leaderboard', labelEs: 'Ranking' },
        { path: '/terminal.html', labelEn: 'Terminal', labelEs: 'Terminal' }
    ];

    // Invitados: la marca la pone el enlace del pie al recargar.
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startIfRequested);
    else startIfRequested();
})();
