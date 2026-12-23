document.addEventListener("DOMContentLoaded", () => {
    // ---------------------------------
    // Menú de navegación en móvil
    // ---------------------------------
    const siteHeader = document.getElementById('site-header');
    const navToggle = document.getElementById('nav-toggle');
    if (siteHeader && navToggle) {
        const setNavOpen = (open) => {
            siteHeader.classList.toggle('is-nav-open', open);
            navToggle.setAttribute('aria-expanded', String(open));
        };
        navToggle.addEventListener('click', () => {
            setNavOpen(!siteHeader.classList.contains('is-nav-open'));
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') setNavOpen(false);
        });
        document.addEventListener('click', (e) => {
            if (!siteHeader.contains(e.target)) setNavOpen(false);
        });
    }

    // ---------------------------------
    // Idioma (ES / EN)
    // ---------------------------------
    const detectLanguage = () => {
        const saved = localStorage.getItem('lang');
        if (saved === 'es' || saved === 'en') return saved;
        return (navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en';
    };

    const setLanguage = (lang) => {
        window.setLanguage = setLanguage; // lo usa prefs-sync.js al recuperar el idioma de la cuenta
        localStorage.setItem('lang', lang);
        document.documentElement.lang = lang;

        document.querySelectorAll('[data-en][data-es]').forEach(el => {
            if (el.getAttribute('data-bxf-skip-i18n')) return;
            if (el.getAttribute(`data-${lang}`)) {
                el.innerHTML = el.getAttribute(`data-${lang}`);
            }
        });

        document.querySelectorAll('[data-en-placeholder][data-es-placeholder]').forEach(el => {
            if (el.getAttribute(`data-${lang}-placeholder`)) {
                el.setAttribute('placeholder', el.getAttribute(`data-${lang}-placeholder`));
            }
        });

        document.querySelectorAll('[data-en-label][data-es-label]').forEach(el => {
            el.setAttribute('aria-label', el.getAttribute(`data-${lang}-label`));
            // Si además lleva title (el texto que sale al pasar el ratón), va en el mismo idioma.
            if (el.hasAttribute('title')) el.setAttribute('title', el.getAttribute(`data-${lang}-label`));
        });

        if (window._tutEngine) window._tutEngine.lang = lang;


        // Writeups page filtering
        applyWriteupFilters(lang);
        if (window._socialSyncLeaderboard) window._socialSyncLeaderboard();

        const lbSeasonSel = document.getElementById('lb-season-select');
        if (lbSeasonSel && lbSeasonSel.options.length && lbSeasonSel.options[0].value === '-1') {
            lbSeasonSel.options[0].textContent = lang === 'es' ? 'GLOBAL' : 'ALL TIME';
        }
        const lbHeroSeason = document.getElementById('lb-hero-season-name');
        if (lbHeroSeason && lbSeasonSel && lbSeasonSel.options[lbSeasonSel.selectedIndex]) {
            lbHeroSeason.textContent = lbSeasonSel.options[lbSeasonSel.selectedIndex].textContent.trim();
        }

        // Aviso para las páginas que pintan su contenido con JS (Learn, CTF): deben
        // repintarse en el idioma nuevo, porque no usan data-en/data-es en cada tarjeta.
        window.dispatchEvent(new CustomEvent('bxf-lang-changed', { detail: { lang } }));
    };

    /** Re-applies data-en/data-es to all elements (e.g. UI injected after first paint). */
    window.refreshBxfI18n = () => {
        const lang = localStorage.getItem('lang') || 'es';
        document.querySelectorAll('[data-en][data-es]').forEach((el) => {
            if (el.getAttribute('data-bxf-skip-i18n')) return;
            const v = el.getAttribute(`data-${lang}`);
            if (v) el.innerHTML = v;
        });
        document.querySelectorAll('[data-en-placeholder][data-es-placeholder]').forEach((el) => {
            const v = el.getAttribute(`data-${lang}-placeholder`);
            if (v) el.setAttribute('placeholder', v);
        });
        const lbSeasonSel = document.getElementById('lb-season-select');
        if (lbSeasonSel && lbSeasonSel.options.length && lbSeasonSel.options[0].value === '-1') {
            lbSeasonSel.options[0].textContent = lang === 'es' ? 'GLOBAL' : 'ALL TIME';
        }
        const lbHeroSeason = document.getElementById('lb-hero-season-name');
        if (lbHeroSeason && lbSeasonSel && lbSeasonSel.options[lbSeasonSel.selectedIndex]) {
            lbHeroSeason.textContent = lbSeasonSel.options[lbSeasonSel.selectedIndex].textContent.trim();
        }
        if (window._socialSyncLeaderboard) window._socialSyncLeaderboard();
    };

    const applyWriteupFilters = (currentLang) => {
        const lang = currentLang || document.documentElement.lang || 'es';
        const searchInput = document.getElementById('searchInput');
        const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

        // Lista estática (pares ES/EN por máquina): idioma UI + búsqueda
        const plat = window._bxfWriteupHubPlatform || 'all';
        const mainItems = document.querySelectorAll('#writeupsList .writeup-item[data-postlang]');
        if (mainItems.length > 0) {
            mainItems.forEach((item) => {
                const itemLang = item.getAttribute('data-postlang');
                const searchContent = item.getAttribute('data-search') || '';
                const itemPlat = item.getAttribute('data-platform') || 'other';
                const matchesLang = itemLang === lang;
                const matchesSearch = searchTerm === '' || searchContent.includes(searchTerm);
                const matchesPlatform = plat === 'all' || itemPlat === plat;

                if (matchesLang && matchesSearch && matchesPlatform) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        }

        const emptyNote = document.getElementById('wu-empty');
        if (emptyNote) {
            emptyNote.hidden = Array.from(mainItems).some((item) => item.style.display !== 'none');
        }

        // Comunidad: el buscador superior filtra solo el archivo estático (#writeupsList). Si también
        // filtráramos aquí, un término de búsqueda anterior podría ocultar todos los writeups aprobados.
        const communityItems = document.querySelectorAll('#communityWriteupsList .writeup-item[data-postlang]');
        if (communityItems.length > 0) {
            communityItems.forEach((item) => {
                item.style.display = '';
            });
        }
    };

    window.applyWriteupFilters = applyWriteupFilters;

    const initLanguageSystem = () => {
        setLanguage(detectLanguage());

        document.body.addEventListener('click', (e) => {
            const toggle = e.target.closest ? e.target.closest('#lang-toggle') : null;
            if (!toggle) return;
            e.preventDefault();
            setLanguage(document.documentElement.lang === 'en' ? 'es' : 'en');
        });

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => applyWriteupFilters(document.documentElement.lang));
        }
    };

    initLanguageSystem();

    // Las imágenes sin atributo loading se cargan en diferido.
    document.querySelectorAll('img:not([loading])').forEach((img) => img.setAttribute('loading', 'lazy'));

    // ---------------------------------
    // Supabase Backend System
    // ---------------------------------
    // CONFIGURATION
    // Supabase solo admite CORS desde el dominio real; en local scripts/serve.ps1 hace de pasarela.
    const IS_LOCAL_DEV = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const SUPABASE_URL = IS_LOCAL_DEV
        ? `${window.location.origin}/__supabase`
        : 'https://qkeiajxyynvpybctxxuv.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrZWlhanh5eW52cHliY3R4eHV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjgxODQsImV4cCI6MjA5MTcwNDE4NH0.JTeODgp_ho_XamO-2oR1h0HT-Sv-v9Fe2vpn4KFgOpE';
    const BACKEND_URL = 'https://breakerxfixer-api.onrender.com/api/v1';


    // ─── Ranks & Levels Configuration (HTB Inspired) ────────────────────────
    const RANKS = [
        { name: 'SCRIPT_KIDDIE', min: 0, color: '#888' },
        { name: 'GHOST_USER', min: 100, color: '#00ffff' },
        { name: 'NETWORK_WANDERER', min: 500, color: '#7b2cbf' },
        { name: 'CYBER_ENTITY', min: 1500, color: '#f38ba8' },
        { name: 'DATA_BREACHER', min: 3000, color: '#ff8c00' },
        { name: 'VOID_WALKER', min: 6000, color: '#9ef01a' },
        { name: 'OMNISCIENT_BREAKER', min: 10000, color: '#ffffff' }
    ];

    const getRankInfo = (pts) => {
        let current = RANKS[0];
        let next = null;
        for (let i = 0; i < RANKS.length; i++) {
            if (pts >= RANKS[i].min) {
                current = RANKS[i];
                next = RANKS[i + 1] || null;
            } else break;
        }
        
        let progress = 100;
        if (next) {
            const range = next.min - current.min;
            const currentLevelPts = pts - current.min;
            progress = Math.min(100, (currentLevelPts / range) * 100);
        }
        
        return { ...current, next, progress };
    };

    /** Misma escala que `js/contest-leaderboard.js` (puntos = suma en contest_solves, máx. 100k). */
    const CONTEST_RANKS = [
        { name: 'LOBBY_SCOUT', min: 0, color: '#6b7280' },
        { name: 'PING_CRAWLER', min: 20, color: '#64748b' },
        { name: 'TRACE_STALKER', min: 60, color: '#b8a8d8' },
        { name: 'GRID_WALKER', min: 150, color: '#a8b8dc' },
        { name: 'SECTOR_PASS', min: 400, color: '#c4a8f0' },
        { name: 'RIFT_PUSHER', min: 1000, color: '#e2d4fc' },
        { name: 'TRENCH_CARRIER', min: 2500, color: '#a78bfa' },
        { name: 'CORE_INTRUDER', min: 6000, color: '#c084fc' },
        { name: 'SIEGE_PILOT', min: 12000, color: '#d946ef' },
        { name: 'ARENA_DEMON', min: 20000, color: '#e879f9' },
        { name: 'FLAG_MAGNET', min: 30000, color: '#f472b6' },
        { name: 'CHAMPION_CIRCUIT', min: 42000, color: '#fb7185' },
        { name: 'LEGION_SOVEREIGN', min: 55000, color: '#fb923c' },
        { name: 'ECLIPSE_RUNNER', min: 68000, color: '#fbbf24' },
        { name: 'MYTH_CREST', min: 80000, color: '#facc15' },
        { name: 'STELLAR_CROWN', min: 90000, color: '#fef3c7' },
        { name: 'CROWN_SINGULARITY', min: 96000, color: '#f8fafc' },
        { name: 'CONTEST_OMNISCIENT', min: 100000, color: '#ffffff' }
    ];

    const getContestRankInfo = (contestPts) => {
        const pts = Math.max(0, Number(contestPts) || 0);
        let current = CONTEST_RANKS[0];
        let next = null;
        for (let i = 0; i < CONTEST_RANKS.length; i++) {
            if (pts >= CONTEST_RANKS[i].min) {
                current = CONTEST_RANKS[i];
                next = CONTEST_RANKS[i + 1] || null;
            } else break;
        }
        let progress = 100;
        if (next) {
            const range = next.min - current.min;
            const currentLevelPts = pts - current.min;
            progress = range > 0 ? Math.min(100, (currentLevelPts / range) * 100) : 100;
        }
        return { ...current, next, progress };
    };

    // Sync API URL in UI
    const apiBaseEl = document.getElementById('api-base-url');
    if (apiBaseEl) apiBaseEl.textContent = BACKEND_URL;

    let supabase = null;
    if (SUPABASE_URL !== 'YOUR_SUPABASE_URL') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        window._sbClient = supabase; // shared with social.js
    }

    /** Map challenge id → { username, at } for CTF cards (Season 0/1). */
    window.bxfLoadFirstBloodsMap = async () => {
        window.__bxfFbMap = new Map();
        if (!supabase) return window.__bxfFbMap;
        const { data, error } = await supabase
            .from('challenges')
            .select('id, first_blood_at, first_blood_user_id')
            .not('first_blood_user_id', 'is', null);
        if (error || !data?.length) return window.__bxfFbMap;
        const uids = [...new Set(data.map((r) => r.first_blood_user_id))];
        const { data: profs } = await supabase.from('profiles').select('id, username').in('id', uids);
        const un = new Map((profs || []).map((p) => [p.id, p.username]));
        data.forEach((r) => {
            window.__bxfFbMap.set(r.id, {
                username: un.get(r.first_blood_user_id) || '—',
                at: r.first_blood_at,
            });
        });
        return window.__bxfFbMap;
    };

    window._hasSession = null; // null = pending, false = guest, true = logged in
    let _bxfIsAdmin = false;
    const markActiveNavLink = (nav) => {
        if (!nav) return;
        const path = (window.location.pathname || '/').toLowerCase();
        nav.querySelectorAll('a').forEach((a) => {
            const href = (a.getAttribute('href') || '').toLowerCase();
            if (!href.startsWith('/')) return;
            const isHome = (href === '/index.html' || href === '/');
            const active = isHome
                ? (path === '/' || path === '/index.html')
                : path === href;
            a.classList.toggle('active', active);
            if (active) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
    };

    /** Marca el enlace activo y añade «Admin» al menú si la sesión es de administrador. */
    const ensureNavLinks = async (session) => {
        const nav = document.querySelector('.top-nav');
        if (!nav) return;

        _bxfIsAdmin = false;
        if (session && supabase) {
            try {
                const { data: ok } = await supabase.rpc('is_admin');
                _bxfIsAdmin = !!ok;
            } catch (_) {
                _bxfIsAdmin = false;
            }
        }

        let adminLink = nav.querySelector('a[href="/admin.html"]');
        if (_bxfIsAdmin && !adminLink) {
            adminLink = document.createElement('a');
            adminLink.href = '/admin.html';
            adminLink.textContent = 'Admin';
            nav.insertBefore(adminLink, nav.querySelector('.site-nav__terminal'));
        } else if (!_bxfIsAdmin && adminLink) {
            adminLink.remove();
        }

        // Enlace al panel del profesor (si la migración del rol está aplicada).
        let isTeacher = false;
        if (session && supabase) {
            try {
                const { data: ok, error } = await supabase.rpc('is_teacher');
                isTeacher = !error && !!ok;
            } catch (_) {
                isTeacher = false;
            }
        }
        let teacherLink = nav.querySelector('a[href="/profesor.html"]');
        if (isTeacher && !teacherLink) {
            teacherLink = document.createElement('a');
            teacherLink.href = '/profesor.html';
            teacherLink.textContent = 'Profesor';
            nav.insertBefore(teacherLink, nav.querySelector('.site-nav__terminal'));
        } else if (!isTeacher && teacherLink) {
            teacherLink.remove();
        }

        markActiveNavLink(nav);
    };

    const ensureSharedUiScaffold = () => {
        const hasAuthTrigger = !!document.getElementById('auth-btn');
        if (!hasAuthTrigger) return;

        if (!document.getElementById('auth-modal-overlay')) {
            const authHost = document.createElement('div');
            authHost.innerHTML = `
                <div class="modal-overlay" id="auth-modal-overlay">
                    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
                        <button type="button" class="auth-modal-close" id="auth-close" aria-label="Cerrar" data-en-label="Close" data-es-label="Cerrar">&times;</button>
                        <div id="auth-login-view">
                            <h2 id="auth-title" data-en="Sign in" data-es="Entrar">Entrar</h2>
                            <p class="auth-modal__sub" data-en="Use your alias. No email or real name needed." data-es="Usa tu alias. No hace falta email ni nombre real.">Usa tu alias. No hace falta email ni nombre real.</p>
                            <div class="auth-tabs">
                                <button type="button" class="auth-tab active" id="tab-login" data-en="Sign in" data-es="Entrar">Entrar</button>
                                <button type="button" class="auth-tab" id="tab-signup" data-en="Create account" data-es="Crear cuenta">Crear cuenta</button>
                            </div>
                            <form class="auth-form" id="login-form">
                                <label><span data-en="Username" data-es="Usuario">Usuario</span>
                                    <input type="text" id="login-username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
                                <label><span data-en="Password" data-es="Contraseña">Contraseña</span>
                                    <input type="password" id="login-password" autocomplete="current-password" required></label>
                                <button type="submit" class="auth-modal-btn" data-en="Sign in" data-es="Entrar">Entrar</button>
                            </form>
                        </div>
                        <div id="auth-signup-view" style="display:none;">
                            <h2 data-en="Create account" data-es="Crear cuenta">Crear cuenta</h2>
                            <p class="auth-modal__sub" data-en="Pick an alias: we don't ask for email or personal data." data-es="Elige un alias: no pedimos email ni datos personales.">Elige un alias: no pedimos email ni datos personales.</p>
                            <div class="auth-tabs">
                                <button type="button" class="auth-tab" id="tab-login-back" data-en="Sign in" data-es="Entrar">Entrar</button>
                                <button type="button" class="auth-tab active" data-en="Create account" data-es="Crear cuenta">Crear cuenta</button>
                            </div>
                            <form class="auth-form" id="signup-form">
                                <label><span data-en="Username" data-es="Usuario">Usuario</span>
                                    <input type="text" id="signup-username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
                                <label><span data-en="Password" data-es="Contraseña">Contraseña</span>
                                    <input type="password" id="signup-password" autocomplete="new-password" required></label>
                                <button type="submit" class="auth-modal-btn" data-en="Create account" data-es="Crear cuenta">Crear cuenta</button>
                                <div id="auth-debug-log" class="auth-debug-log" style="display:none;"></div>
                                <p class="auth-form__legal" data-en="By signing up you accept that your alias and points are public. See the &lt;a href=&quot;/privacy.html&quot;&gt;privacy policy&lt;/a&gt;." data-es="Al registrarte aceptas que tu alias y tus puntos sean públicos. Consulta la &lt;a href=&quot;/privacy.html&quot;&gt;política de privacidad&lt;/a&gt;.">Al registrarte aceptas que tu alias y tus puntos sean públicos. Consulta la <a href="/privacy.html">política de privacidad</a>.</p>
                            </form>
                        </div>
                        <div id="user-profile-view" style="display:none;">
                            <h2 data-en="Your account" data-es="Tu cuenta">Tu cuenta</h2>
                            <p data-en="Deleting your account removes your points and solves. It cannot be undone." data-es="Borrar la cuenta elimina tus puntos y retos resueltos. No se puede deshacer.">Borrar la cuenta elimina tus puntos y retos resueltos. No se puede deshacer.</p>
                            <button type="button" id="delete-account-btn" class="btn btn--danger btn--block" data-en="Delete account" data-es="Borrar cuenta">Borrar cuenta</button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(authHost.firstElementChild);
        }

        if (!document.getElementById('account-panel')) {
            const panelHost = document.createElement('div');
            panelHost.innerHTML = `
                <div id="account-panel-overlay"></div>
                <aside id="account-panel" class="account-panel" aria-labelledby="panel-username">
                    <div class="lb-account-panel__chrome">
                        <span class="lb-account-panel__brand" data-en="your account" data-es="tu cuenta">tu cuenta</span>
                        <button type="button" class="account-panel-close" id="account-panel-close" aria-label="Cerrar" data-en-label="Close" data-es-label="Cerrar">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"/></svg>
                        </button>
                    </div>
                    <div class="account-panel-header lb-account-panel__hero">
                        <div class="account-panel-avatar-wrap">
                            <div class="account-panel-avatar" id="panel-avatar"><span class="avatar-fallback">BX</span></div>
                            <label for="avatar-upload" class="avatar-upload-btn" title="Cambiar foto">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                            </label>
                            <input type="file" id="avatar-upload" accept="image/*" hidden>
                        </div>
                        <div class="lb-account-panel__identity">
                            <div class="account-panel-username" id="panel-username">—</div>
                            <div class="account-panel-stats" id="panel-stats"></div>
                        </div>
                    </div>
                    <div class="account-panel-body">
                        <div id="avatar-preview-wrap" class="account-avatar-preview-wrap account-panel-block" style="display:none;">
                            <div id="avatar-preview" class="account-avatar-preview"></div>
                            <button type="button" class="account-action-btn account-action-btn--success" id="avatar-apply-btn">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>
                                <span data-en="Use this photo" data-es="Usar esta foto">Usar esta foto</span>
                            </button>
                            <button type="button" class="account-action-btn" id="avatar-cancel-btn">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"/></svg>
                                <span data-en="Cancel" data-es="Cancelar">Cancelar</span>
                            </button>
                        </div>
                        <button type="button" class="account-action-btn" id="signout-btn"></button>
                        <button type="button" class="account-action-btn danger" id="delete-account-btn-panel"></button>
                    </div>
                </aside>`;
            document.body.appendChild(panelHost.firstElementChild);
            document.body.appendChild(panelHost.firstElementChild);
        }

        if (!document.getElementById('social-widget')) {
            const socialHost = document.createElement('div');
            socialHost.innerHTML = `
                <div id="social-widget" style="display:none;">
                    <button type="button" class="social-toggle-btn" id="social-toggle-btn" title="Amigos" aria-label="Amigos y chat"><span class="bxf-ico bxf-ico--chat bxf-ico--lg" aria-hidden="true"></span><span class="social-badge" id="social-badge">0</span></button>
                    <div class="social-panel" id="social-panel">
                        <div class="social-panel-header">
                            <button class="social-tab-btn active" id="tab-friends" data-en="Friends" data-es="Amigos">Friends</button>
                            <button class="social-tab-btn" id="tab-requests" data-en="Requests" data-es="Solicitudes">Requests <span class="social-tab-badge" id="tab-req-badge">0</span></button>
                        </div>
                        <div class="social-panel-body">
                            <div id="social-friends-view"><div id="social-friends-list"></div></div>
                            <div id="social-requests-view" style="display:none;"><div id="social-requests-list"></div></div>
                        </div>
                    </div>
                    <div class="chat-window" id="chat-window">
                        <div class="chat-header">
                            <button type="button" class="chat-back-btn" id="chat-back-btn" aria-label="Volver">←</button>
                            <div class="chat-peer-avatar" id="chat-peer-avatar"><span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span></div>
                            <span class="chat-peer-name" id="chat-peer-name"></span>
                            <button type="button" class="chat-close-btn" id="chat-close-btn" aria-label="Cerrar"><span class="bxf-ico bxf-ico--close" aria-hidden="true"></span></button>
                        </div>
                        <div class="chat-messages" id="chat-messages"></div>
                        <div class="chat-input-area">
                            <textarea class="chat-input chat-textarea" id="chat-textarea" rows="2" placeholder="Message..." data-en-placeholder="Message..." data-es-placeholder="Mensaje..." maxlength="2000" autocomplete="off"></textarea>
                            <button class="chat-send-btn" id="chat-send-btn" type="button" aria-label="Enviar"><span class="bxf-ico bxf-ico--send" aria-hidden="true"></span></button>
                        </div>
                    </div>
                </div>`;
            document.body.appendChild(socialHost.firstElementChild);
        }

        if (!document.getElementById('lb-support-modal')) {
            const sm = document.createElement('div');
            sm.innerHTML = `
    <div class="lb-support-modal-overlay" id="lb-support-modal" hidden>
        <div class="lb-support-modal" role="dialog" aria-modal="true" aria-labelledby="lb-support-modal-title">
            <button type="button" class="lb-support-modal-close" id="lb-support-modal-close" aria-label="Close">×</button>
            <h3 id="lb-support-modal-title" data-en="Support ticket" data-es="Ticket de soporte">Ticket de soporte</h3>
            <p class="lb-support-modal-sub" id="lb-support-modal-sub"></p>
            <form id="lb-support-form">
                <input type="hidden" id="lb-support-admin-id">
                <label for="lb-support-text" data-en="Message" data-es="Mensaje">Mensaje</label>
                <textarea id="lb-support-text" maxlength="2000" required data-en-placeholder="Describe your issue, report or request." data-es-placeholder="Describe tu problema, reporte o solicitud." placeholder="Describe tu problema, reporte o solicitud."></textarea>
                <div class="lb-support-modal-actions">
                    <span class="lb-support-char-count" id="lb-support-char-count">0 / 2000</span>
                    <div class="lb-support-action-buttons">
                        <button type="button" class="lb-support-cancel-btn" id="lb-support-cancel-btn" data-en="Cancel" data-es="Cancelar">Cancelar</button>
                        <button type="submit" class="lb-support-send-btn" id="lb-support-send-btn" data-en="Send ticket" data-es="Enviar ticket">Enviar ticket</button>
                    </div>
                </div>
                <p class="lb-support-feedback" id="lb-support-feedback" aria-live="polite"></p>
            </form>
        </div>
    </div>`;
            document.body.appendChild(sm.firstElementChild);
        }

        if (!document.getElementById('bxf-support-inbox-overlay')) {
            const ib = document.createElement('div');
            ib.innerHTML = `
    <div class="bxf-support-inbox-overlay" id="bxf-support-inbox-overlay" hidden>
        <div class="bxf-support-inbox-card" role="dialog" aria-labelledby="bxf-support-inbox-title">
            <button type="button" class="bxf-support-inbox-close" id="bxf-support-inbox-close" aria-label="Close">×</button>
            <h3 id="bxf-support-inbox-title" data-en="Support inbox" data-es="Bandeja de soporte">Bandeja de soporte</h3>
            <p class="bxf-support-inbox-lead" data-en="One thread with the whole support team — all staff see the same conversation." data-es="Un solo hilo con todo el equipo de soporte; el staff comparte la misma conversación.">Un solo hilo con todo el equipo de soporte; el staff comparte la misma conversación.</p>
            <div id="bxf-support-inbox-thread" class="bxf-support-inbox-thread" aria-live="polite"></div>
            <form id="bxf-support-inbox-reply-form" class="bxf-support-inbox-reply" autocomplete="off">
                <input type="hidden" id="bxf-support-inbox-admin-id" value="">
                <label for="bxf-support-inbox-reply-text" class="bxf-support-inbox-reply-label" data-en="Your reply" data-es="Tu respuesta">Tu respuesta</label>
                <textarea id="bxf-support-inbox-reply-text" class="bxf-support-inbox-reply-text" maxlength="2000" rows="3" data-en-placeholder="Write your message…" data-es-placeholder="Escribe tu mensaje…" placeholder="Escribe tu mensaje…"></textarea>
                <div class="bxf-support-inbox-reply-actions">
                    <span class="bxf-support-inbox-reply-count" id="bxf-support-inbox-reply-count">0 / 2000</span>
                    <button type="submit" class="bxf-support-inbox-send" id="bxf-support-inbox-send" data-en="Send" data-es="Enviar">Enviar</button>
                </div>
            </form>
            <p class="bxf-support-inbox-feedback" id="bxf-support-inbox-feedback"></p>
        </div>
    </div>`;
            document.body.appendChild(ib.firstElementChild);
        }

        if (!document.getElementById('bxf-report-user-overlay')) {
            const rp = document.createElement('div');
            rp.innerHTML = `
    <div class="bxf-report-user-overlay" id="bxf-report-user-overlay" hidden>
        <div class="bxf-report-user-card" role="dialog" aria-labelledby="bxf-report-user-title">
            <button type="button" class="bxf-report-user-close" id="bxf-report-user-close" aria-label="Close">×</button>
            <h3 id="bxf-report-user-title" data-en="Report user" data-es="Reportar usuario">Reportar usuario</h3>
            <p class="bxf-report-user-target" id="bxf-report-user-target"></p>
            <form id="bxf-report-user-form">
                <input type="hidden" id="bxf-report-user-id">
                <label for="bxf-report-user-reason" data-en="Reason (3–500 chars)" data-es="Motivo (3–500 caracteres)">Motivo</label>
                <textarea id="bxf-report-user-reason" minlength="3" maxlength="500" required rows="3"></textarea>
                <label for="bxf-report-user-details" data-en="Details (optional)" data-es="Detalles (opcional)">Detalles</label>
                <textarea id="bxf-report-user-details" maxlength="2000" rows="4"></textarea>
                <p class="bxf-report-user-feedback" id="bxf-report-user-feedback" aria-live="polite"></p>
                <div class="bxf-report-user-actions">
                    <button type="button" class="bxf-report-user-cancel" id="bxf-report-user-cancel" data-en="Cancel" data-es="Cancelar">Cancelar</button>
                    <button type="submit" class="bxf-report-user-submit" id="bxf-report-user-submit" data-en="Send report" data-es="Enviar reporte">Enviar</button>
                </div>
            </form>
        </div>
    </div>`;
            document.body.appendChild(rp.firstElementChild);
        }
    };

    ensureSharedUiScaffold();

    // UI Elements
    const authBtn = document.getElementById('auth-btn');
    const authModalOverlay = document.getElementById('auth-modal-overlay');
    const authClose = document.getElementById('auth-close');
    const userStats = document.getElementById('user-stats');
    const rankDisplay = userStats ? userStats.querySelector('.rank-pos') : null;
    const pointsDisplay = userStats ? userStats.querySelector('.pts') : null;

    const loginView = document.getElementById('auth-login-view');
    const signupView = document.getElementById('auth-signup-view');
    const profileView = document.getElementById('user-profile-view');
    const tabSignup = document.getElementById('tab-signup');
    const tabLoginBack = document.getElementById('tab-login-back');
    const deleteAccountBtn = document.getElementById('delete-account-btn');

    // Avatar & Account Panel elements
    const navAvatar = document.getElementById('nav-avatar');
    const avatarWrapper = document.getElementById('avatar-wrapper');
    const accountPanel = document.getElementById('account-panel');
    const accountPanelOverlay = document.getElementById('account-panel-overlay');
    const panelAvatar = document.getElementById('panel-avatar');
    const panelUsername = document.getElementById('panel-username');
    const panelStats = document.getElementById('panel-stats');
    const signoutBtn = document.getElementById('signout-btn');
    const deleteAccountBtnPanel = document.getElementById('delete-account-btn-panel');
    const avatarUploadInput = document.getElementById('avatar-upload');
    const avatarPreviewWrap = document.getElementById('avatar-preview-wrap');
    const avatarPreviewEl = document.getElementById('avatar-preview');
    const avatarApplyBtn = document.getElementById('avatar-apply-btn');
    const avatarCancelBtn = document.getElementById('avatar-cancel-btn');

    const harmonizeAccountPanelUi = () => {
        if (avatarPreviewWrap) avatarPreviewWrap.classList.add('account-avatar-preview-wrap');
        if (avatarPreviewEl) avatarPreviewEl.classList.add('account-avatar-preview');
        if (avatarApplyBtn) {
            avatarApplyBtn.classList.add('account-action-btn--success');
            avatarApplyBtn.removeAttribute('style');
        }
        if (avatarCancelBtn) avatarCancelBtn.removeAttribute('style');
    };
    harmonizeAccountPanelUi();

    const ensureLeaderboardAccountLayout = () => {
        if (!accountPanel) return;
        accountPanel.classList.add('lb-account-panel');
        const body = accountPanel.querySelector('.account-panel-body');
        if (!body) return;

        accountPanel.querySelector('#account-tut-menu')?.remove();
        accountPanel.querySelector('#replay-tut-btn')?.remove();

        const ensureSection = (cls, titleClass, titleText, titleEn, titleEs) => {
            let section = body.querySelector(`.${cls}`);
            if (!section) {
                section = document.createElement('div');
                section.className = `account-panel-block lb-account-section ${cls}`;
                const title = document.createElement('div');
                title.className = `lb-account-section-title ${titleClass}`.trim();
                title.setAttribute('data-en', titleEn);
                title.setAttribute('data-es', titleEs);
                title.textContent = titleText;
                section.appendChild(title);
                body.appendChild(section);
            }
            return section;
        };

        const mainSection = ensureSection('lb-account-section--main', '', 'CUENTA', 'ACCOUNT', 'CUENTA');
        const dangerSection = ensureSection('lb-account-section--danger', 'lb-account-section-title--danger', 'ZONA PELIGROSA', 'DANGER ZONE', 'ZONA PELIGROSA');

        const syncSectionTitle = (section, en, es) => {
            if (!section) return;
            const title = Array.from(section.children).find((child) => child.classList?.contains('lb-account-section-title'));
            if (!title) return;
            title.setAttribute('data-en', en);
            title.setAttribute('data-es', es);
            const lang = localStorage.getItem('lang') || 'es';
            title.textContent = lang === 'en' ? en : es;
        };
        syncSectionTitle(mainSection, 'ACCOUNT', 'CUENTA');
        syncSectionTitle(dangerSection, 'DANGER ZONE', 'ZONA PELIGROSA');

        const ensureNavLabel = (insertBefore, id, en, es) => {
            if (!insertBefore || !insertBefore.parentElement) return;
            if (document.getElementById(id)) return;
            const p = document.createElement('p');
            p.id = id;
            p.className = 'lb-account-panel__nav-label';
            p.setAttribute('data-en', en);
            p.setAttribute('data-es', es);
            const lang = localStorage.getItem('lang') || 'es';
            p.textContent = lang === 'en' ? en : es;
            insertBefore.parentElement.insertBefore(p, insertBefore);
        };

        const moveToMain = [
            body.querySelector('.account-full-profile-wrap'),
            document.getElementById('bxf-account-support-row'),
            signoutBtn
        ];
        moveToMain.forEach((el) => { if (el && el.parentElement !== mainSection) mainSection.appendChild(el); });
        if (deleteAccountBtnPanel && deleteAccountBtnPanel.parentElement !== dangerSection) dangerSection.appendChild(deleteAccountBtnPanel);

        const fpWrap0 = mainSection.querySelector('.account-full-profile-wrap');
        if (fpWrap0) ensureNavLabel(fpWrap0, 'lb-nav-label-profile', 'PROFILE', 'PERFIL');
        const supportRowEl = document.getElementById('bxf-account-support-row');
        if (supportRowEl) ensureNavLabel(supportRowEl, 'lb-nav-label-support', 'SUPPORT', 'SOPORTE');
        if (signoutBtn) ensureNavLabel(signoutBtn, 'lb-nav-label-session', 'SESSION', 'SESIÓN');

        const uiMark = '2';
        if (signoutBtn && signoutBtn.dataset.bxfPanelUi !== uiMark) {
            signoutBtn.dataset.bxfPanelUi = uiMark;
            signoutBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg><span data-en="Log out" data-es="Cerrar sesión">Cerrar sesión</span>`;
        }
        if (deleteAccountBtnPanel && deleteAccountBtnPanel.dataset.bxfPanelUi !== uiMark) {
            deleteAccountBtnPanel.dataset.bxfPanelUi = uiMark;
            deleteAccountBtnPanel.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg><span data-en="Delete account" data-es="Borrar cuenta">Borrar cuenta</span>`;
        }

        const oldFooter = body.querySelector('.lb-account-footer');
        if (oldFooter) oldFooter.remove();

        if (window.refreshBxfI18n) window.refreshBxfI18n();
    };
    try {
        ensureLeaderboardAccountLayout();
    } catch (err) {
        console.warn('[BXF] Account panel layout fallback:', err);
    }

    let pendingAvatarFile = null;
    let cropper = null; // Cropper.js instance
    const CROPPER_CDN_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.css';
    const CROPPER_CDN_JS = 'https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.js';
    let cropperLibPromise = null;

    const destroyAvatarCropper = () => {
        if (!cropper) return;
        try {
            cropper.destroy();
        } catch (_) {
            /* ignore */
        }
        cropper = null;
    };

    const ensureCropperLibrary = () => {
        if (typeof window.Cropper === 'function') return Promise.resolve();
        if (cropperLibPromise) return cropperLibPromise;
        cropperLibPromise = new Promise((resolve, reject) => {
            if (!document.querySelector(`link[href="${CROPPER_CDN_CSS}"]`)) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = CROPPER_CDN_CSS;
                document.head.appendChild(link);
            }
            const attach = (scriptEl) => {
                const done = () => {
                    if (typeof window.Cropper === 'function') resolve();
                    else reject(new Error('cropper_missing'));
                };
                const fail = () => reject(new Error('cropper_load'));
                if (scriptEl.getAttribute('data-bxf-cropper-ready') === '1') {
                    done();
                    return;
                }
                scriptEl.addEventListener('load', () => {
                    scriptEl.setAttribute('data-bxf-cropper-ready', '1');
                    done();
                }, { once: true });
                scriptEl.addEventListener('error', fail, { once: true });
            };
            const existing = Array.from(document.querySelectorAll('script[src]')).find((s) =>
                String(s.getAttribute('src') || '').includes('cropper')
            );
            if (existing) {
                attach(existing);
                return;
            }
            const s = document.createElement('script');
            s.src = CROPPER_CDN_JS;
            s.async = true;
            document.head.appendChild(s);
            attach(s);
        }).catch((err) => {
            cropperLibPromise = null;
            throw err;
        });
        return cropperLibPromise;
    };

    const applyAvatarWithoutInteractiveCrop = (dataUrl) =>
        new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => {
                try {
                    const w = image.naturalWidth || 1;
                    const h = image.naturalHeight || 1;
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(image, 0, 0);
                    const normalized = normalizeAvatarCanvas(canvas, AVATAR_STANDARD_SIZE);
                    normalized.toBlob(
                        (blob) => {
                            if (!blob) {
                                reject(new Error('avatar_blob'));
                                return;
                            }
                            pendingAvatarFile = new File([blob], 'avatar.png', { type: 'image/png' });
                            if (avatarPreviewEl) {
                                avatarPreviewEl.innerHTML = `<img src="${normalized.toDataURL('image/png')}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" alt="">`;
                            }
                            if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'block';
                            resolve();
                        },
                        'image/png'
                    );
                } catch (e) {
                    reject(e);
                }
            };
            image.onerror = () => reject(new Error('avatar_img'));
            image.src = dataUrl;
        });

    const tryInitAvatarCropper = (img) => {
        destroyAvatarCropper();
        if (typeof window.Cropper !== 'function') return false;
        try {
            cropper = new window.Cropper(img, {
                aspectRatio: 1,
                viewMode: 1,
                dragMode: 'move',
                autoCropArea: 0.92,
                responsive: true,
                restore: false,
                guides: true,
                highlight: true,
                background: false,
            });
            return true;
        } catch (err) {
            console.warn('[BXF] Cropper init failed:', err);
            destroyAvatarCropper();
            return false;
        }
    };

    // ─── Render avatar URL everywhere (with cache-busting) ────────────────────
    const setAvatarSrc = (url, username) => {
        // Append cache-buster so browsers always fetch the latest version
        const src = url ? url + '?t=' + Date.now() : null;
        const escaped = src ? src.replace(/"/g, '&quot;') : null;
        const rawName = String(username || panelUsername?.textContent || '').trim();
        const initials = (rawName.match(/[A-Za-z0-9]/g) || [])
            .slice(0, 2)
            .join('')
            .toUpperCase() || 'BX';
        const img = escaped
            ? `<img src="${escaped}" alt="" crossorigin="anonymous" onload="window._bxfNormalizeAvatar && window._bxfNormalizeAvatar(this)">`
            : `<span class="avatar-fallback" aria-hidden="true">${initials}</span>`;
        if (navAvatar) navAvatar.innerHTML = img;
        if (panelAvatar) panelAvatar.innerHTML = img;
    };

    // ─── Open / close panel ───────────────────────────────────────────────────
    const openAccountPanel = () => {
        if (accountPanel) accountPanel.classList.add('open');
        if (accountPanelOverlay) accountPanelOverlay.style.display = 'block';
    };
    const closeAccountPanel = () => {
        if (accountPanel) accountPanel.classList.remove('open');
        if (accountPanelOverlay) accountPanelOverlay.style.display = 'none';
        // Discard any pending upload
        pendingAvatarFile = null;
        if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'none';
        if (avatarUploadInput) avatarUploadInput.value = '';
        destroyAvatarCropper();
        const cropModal = document.getElementById('cropper-modal');
        if (cropModal) cropModal.style.display = 'none';
    };

    if (navAvatar) navAvatar.addEventListener('click', openAccountPanel);
    document.getElementById('account-panel-close')?.addEventListener('click', closeAccountPanel);
    document.getElementById('replay-tour-btn')?.addEventListener('click', () => {
        if (window.replayTutorial) window.replayTutorial();
    });
    if (accountPanelOverlay) accountPanelOverlay.addEventListener('click', (e) => {
        if (e.target === accountPanelOverlay) closeAccountPanel();
    });

    // ─── Step 1: user picks a file → show cropper modal ──────────────────────
    const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
    const MAX_SIZE_BYTES = 5 * 1024 * 1024; // Increased to 5MB for cropping
    const AVATAR_STANDARD_SIZE = 512;

    function trimTransparentCanvas(sourceCanvas) {
        try {
            const w = sourceCanvas.width;
            const h = sourceCanvas.height;
            if (!w || !h) return sourceCanvas;
            const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
            const img = ctx.getImageData(0, 0, w, h).data;
            let minX = w, minY = h, maxX = -1, maxY = -1;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const a = img[(y * w + x) * 4 + 3];
                    if (a > 12) {
                        if (x < minX) minX = x;
                        if (y < minY) minY = y;
                        if (x > maxX) maxX = x;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxX < 0 || maxY < 0) return sourceCanvas;
            const tw = Math.max(1, maxX - minX + 1);
            const th = Math.max(1, maxY - minY + 1);
            if (tw >= w * 0.98 && th >= h * 0.98) return sourceCanvas;
            const out = document.createElement('canvas');
            out.width = tw;
            out.height = th;
            out.getContext('2d').drawImage(sourceCanvas, minX, minY, tw, th, 0, 0, tw, th);
            return out;
        } catch (_) {
            return sourceCanvas;
        }
    }

    function cropCanvasToSquare(sourceCanvas) {
        const sw = sourceCanvas.width || 1;
        const sh = sourceCanvas.height || 1;
        if (!sw || !sh) return sourceCanvas;
        if (sw === sh) return sourceCanvas;
        const side = Math.min(sw, sh);
        const sx = Math.floor((sw - side) / 2);
        const sy = Math.floor((sh - side) / 2);
        const out = document.createElement('canvas');
        out.width = side;
        out.height = side;
        out.getContext('2d').drawImage(sourceCanvas, sx, sy, side, side, 0, 0, side, side);
        return out;
    }

    function getLbAvatarFallbackMarkup() {
        return `
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="width:60%;height:60%;opacity:0.4;">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                        <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                `;
    }

    function swapLbAvatarToFallback(imgEl) {
        try {
            if (!imgEl) return;
            const host = imgEl.parentElement;
            if (!host) return;
            host.innerHTML = getLbAvatarFallbackMarkup();
        } catch (_) {
            // Keep original node if replacement fails.
        }
    }

    function normalizeAvatarCanvas(sourceCanvas, targetSize) {
        const size = Number(targetSize) > 0 ? Number(targetSize) : AVATAR_STANDARD_SIZE;
        // 1) Trim transparent padding when present (PNG/GIF avatars).
        // 2) Force centered square crop to avoid extreme aspect-ratio strips.
        const trimmed = trimTransparentCanvas(sourceCanvas);
        const square = cropCanvasToSquare(trimmed);
        const out = document.createElement('canvas');
        out.width = size;
        out.height = size;
        const ctx = out.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        const sw = square.width || 1;
        const sh = square.height || 1;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(square, 0, 0, sw, sh, 0, 0, size, size);
        return out;
    }

    function isCollapsedAvatarShape(sourceCanvas) {
        try {
            if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return true;
            const sw = Math.max(1, sourceCanvas.width);
            const sh = Math.max(1, sourceCanvas.height);
            const trimmed = trimTransparentCanvas(sourceCanvas);
            const tw = Math.max(1, trimmed.width || 0);
            const th = Math.max(1, trimmed.height || 0);
            const edgeRatio = Math.min(tw, th) / Math.max(tw, th);
            const coverage = (tw * th) / (sw * sh);
            // Reject "flat strip" and ultra-thin transparent-edge remnants.
            return edgeRatio < 0.28 || coverage < 0.06;
        } catch (_) {
            return true;
        }
    }

    function isHorizontalBandAvatar(sourceCanvas) {
        try {
            const w = Math.max(1, sourceCanvas.width || 0);
            const h = Math.max(1, sourceCanvas.height || 0);
            if (w < 8 || h < 8) return true;
            const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
            const data = ctx.getImageData(0, 0, w, h).data;
            let totalOpaque = 0;
            const rowOpaque = new Array(h).fill(0);
            for (let y = 0; y < h; y++) {
                let rowCount = 0;
                for (let x = 0; x < w; x++) {
                    const a = data[(y * w + x) * 4 + 3];
                    if (a > 18) {
                        rowCount += 1;
                        totalOpaque += 1;
                    }
                }
                rowOpaque[y] = rowCount;
            }
            if (totalOpaque === 0) return true;
            const bandRows = Math.max(1, Math.floor(h * 0.22));
            const sorted = rowOpaque.slice().sort((a, b) => b - a);
            let bandOpaque = 0;
            for (let i = 0; i < bandRows; i++) bandOpaque += sorted[i] || 0;
            const concentration = bandOpaque / totalOpaque;
            // If most visible pixels are packed in a thin horizontal zone, it's the flattened bug.
            return concentration > 0.86;
        } catch (_) {
            return true;
        }
    }

    window._bxfNormalizeAvatar = function (imgEl) {
        try {
            if (!imgEl || imgEl.dataset.avatarNormalized === '1') return;
            if (!imgEl.naturalWidth || !imgEl.naturalHeight) return;
            const minSide = Math.min(imgEl.naturalWidth, imgEl.naturalHeight);
            const maxSide = Math.max(imgEl.naturalWidth, imgEl.naturalHeight);
            const ratio = maxSide / Math.max(1, minSide);
            // Reject corrupted/abnormal avatars to avoid "line/oval" rendering.
            if (minSide < 16 || ratio > 3) {
                swapLbAvatarToFallback(imgEl);
                return;
            }
            const base = document.createElement('canvas');
            base.width = Math.max(1, imgEl.naturalWidth);
            base.height = Math.max(1, imgEl.naturalHeight);
            base.getContext('2d', { willReadFrequently: true }).drawImage(imgEl, 0, 0, base.width, base.height);
            if (isCollapsedAvatarShape(base) || isHorizontalBandAvatar(base)) {
                swapLbAvatarToFallback(imgEl);
                return;
            }
            const fixed = normalizeAvatarCanvas(base, 256);
            if (isCollapsedAvatarShape(fixed) || isHorizontalBandAvatar(fixed)) {
                swapLbAvatarToFallback(imgEl);
                return;
            }
            imgEl.dataset.avatarNormalized = '1';
            imgEl.src = fixed.toDataURL('image/png');
        } catch (_) {
            // Ignore cross-origin/canvas issues and keep original image.
        }
    };

    window._bxfAvatarFallback = function (imgEl) {
        swapLbAvatarToFallback(imgEl);
    };

    window._bxfRepairPodiumAvatar = function (imgEl, rankNum) {
        try {
            if (!imgEl || Number(rankNum) !== 3) return;
            if (!imgEl.naturalWidth || !imgEl.naturalHeight) {
                swapLbAvatarToFallback(imgEl);
                return;
            }
            const ratio = imgEl.naturalWidth / Math.max(1, imgEl.naturalHeight);
            const base = document.createElement('canvas');
            base.width = Math.max(1, imgEl.naturalWidth);
            base.height = Math.max(1, imgEl.naturalHeight);
            base.getContext('2d', { willReadFrequently: true }).drawImage(imgEl, 0, 0, base.width, base.height);

            // Recraft strict for podium #3: invalid proportions/collapsed sources become fallback.
            if (ratio < 0.75 || ratio > 1.33 || isCollapsedAvatarShape(base) || isHorizontalBandAvatar(base)) {
                swapLbAvatarToFallback(imgEl);
                return;
            }

            const fixed = normalizeAvatarCanvas(base, 256);
            if (isCollapsedAvatarShape(fixed) || isHorizontalBandAvatar(fixed)) {
                swapLbAvatarToFallback(imgEl);
                return;
            }
            imgEl.dataset.avatarNormalized = '1';
            imgEl.src = fixed.toDataURL('image/png');
        } catch (_) {
            swapLbAvatarToFallback(imgEl);
        }
    };

    if (!window.__bxfAvatarErrorBound) {
        window.__bxfAvatarErrorBound = true;
        document.addEventListener('error', (ev) => {
            const t = ev && ev.target;
            if (t && t.tagName === 'IMG' && t.classList && t.classList.contains('lb-avatar-img')) {
                swapLbAvatarToFallback(t);
            }
        }, true);
    }

    const injectCropperModal = () => {
        if (document.getElementById('cropper-modal')) return;
        const modalHtml = `
            <div id="cropper-modal" class="modal-overlay">
                <div class="cropper-card" role="dialog" aria-modal="true" aria-labelledby="cropper-title">
                    <h3 id="cropper-title" data-en="Crop your photo" data-es="Recorta tu foto">Recorta tu foto</h3>
                    <div class="cropper-card__stage">
                        <img id="cropper-img" alt="" decoding="async">
                    </div>
                    <div class="cropper-card__actions">
                        <button type="button" id="crop-cancel-btn" class="btn btn--quiet" data-en="Cancel" data-es="Cancelar">Cancelar</button>
                        <button type="button" id="crop-confirm-btn" class="btn btn--primary" data-en="Crop" data-es="Recortar">Recortar</button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        document.getElementById('crop-cancel-btn').addEventListener('click', () => {
            document.getElementById('cropper-modal').style.display = 'none';
            destroyAvatarCropper();
            if (avatarUploadInput) avatarUploadInput.value = '';
        });

        document.getElementById('crop-confirm-btn').addEventListener('click', () => {
            if (!cropper) return;
            const canvas = cropper.getCroppedCanvas({
                width: AVATAR_STANDARD_SIZE,
                height: AVATAR_STANDARD_SIZE,
                imageSmoothingQuality: 'high'
            });
            const normalized = normalizeAvatarCanvas(canvas, AVATAR_STANDARD_SIZE);

            normalized.toBlob((blob) => {
                pendingAvatarFile = new File([blob], "avatar.png", { type: "image/png" });
                
                // Show local preview
                if (avatarPreviewEl) {
                    avatarPreviewEl.innerHTML = `<img src="${normalized.toDataURL()}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
                }
                if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'block';

                document.getElementById('cropper-modal').style.display = 'none';
                destroyAvatarCropper();
            }, 'image/png');
        });
    };

    if (avatarUploadInput) {
        injectCropperModal();
        avatarUploadInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            if (!ALLOWED_TYPES.has(file.type)) {
                alert('INVALID_FORMAT: JPEG, PNG, WebP o GIF.');
                avatarUploadInput.value = '';
                return;
            }
            if (file.size > MAX_SIZE_BYTES) {
                alert('ARCHIVO_MUY_GRANDE: Max 5MB.');
                avatarUploadInput.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = (ev) => {
                const dataUrl = ev.target.result;
                const modal = document.getElementById('cropper-modal');
                const img = document.getElementById('cropper-img');
                if (!modal || !img) return;

                const langErr = () =>
                    localStorage.getItem('lang') === 'en'
                        ? 'Could not process the image. Try another file or format.'
                        : 'No se pudo procesar la imagen. Prueba con otro archivo o formato.';

                modal.style.display = 'flex';
                modal.style.alignItems = 'center';
                modal.style.justifyContent = 'center';

                destroyAvatarCropper();
                img.onload = null;
                img.onerror = null;
                img.removeAttribute('data-bxf-crop-bound');
                img.removeAttribute('src');

                const closeModalOnly = () => {
                    modal.style.display = 'none';
                    destroyAvatarCropper();
                };

                const useFallbackCrop = () =>
                    applyAvatarWithoutInteractiveCrop(dataUrl)
                        .then(() => {
                            closeModalOnly();
                        })
                        .catch((err) => {
                            console.warn('[BXF] Avatar center-crop fallback failed:', err);
                            closeModalOnly();
                            alert(langErr());
                            avatarUploadInput.value = '';
                        });

                img.onload = () => {
                    if (img.dataset.bxfCropBound === '1') return;
                    img.dataset.bxfCropBound = '1';
                    void (async () => {
                        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                        try {
                            await ensureCropperLibrary();
                        } catch (libErr) {
                            console.warn('[BXF] Cropper library unavailable, using center crop:', libErr);
                            await useFallbackCrop();
                            return;
                        }
                        if (!tryInitAvatarCropper(img)) {
                            await useFallbackCrop();
                        }
                    })();
                };

                img.onerror = () => {
                    closeModalOnly();
                    alert(langErr());
                    avatarUploadInput.value = '';
                };

                img.src = dataUrl;
                if (img.complete && img.naturalWidth) {
                    img.onload();
                }
            };
            reader.readAsDataURL(file);
        });
    }

    // ─── Step 2: user clicks Apply → upload to Supabase ──────────────────────
    if (avatarApplyBtn) {
        avatarApplyBtn.addEventListener('click', async () => {
            if (!supabase || !pendingAvatarFile) return;

            const { data: { session } } = await supabase.auth.getSession();
            if (!session) { alert('No autenticado.'); return; }

            avatarApplyBtn.disabled = true;
            avatarApplyBtn.textContent = 'Subiendo…';

            const uid = session.user.id;

            // Use a unique filename with timestamp — defeats any CDN/browser cache
            const ext = pendingAvatarFile.type.split('/')[1].replace('jpeg', 'jpg');
            const newPath = `${uid}/avatar_${Date.now()}.${ext}`;

            // Step A: List and delete ALL old avatars for this user
            const { data: existing } = await supabase.storage.from('avatars').list(uid);
            if (existing && existing.length > 0) {
                const oldPaths = existing.map(f => `${uid}/${f.name}`);
                await supabase.storage.from('avatars').remove(oldPaths);
            }

            // Step B: Upload new file
            const { error: uploadErr } = await supabase.storage
                .from('avatars')
                .upload(newPath, pendingAvatarFile, {
                    cacheControl: '60', // short CDN cache since we use unique filenames
                    contentType: pendingAvatarFile.type,
                });

            if (uploadErr) {
                alert('Error al subir: ' + uploadErr.message);
                avatarApplyBtn.disabled = false;
                avatarApplyBtn.textContent = 'Usar esta foto';
                return;
            }

            // Step C: Get clean public URL (no cache-buster in DB — we add it at render time)
            const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(newPath);
            const publicUrl = urlData.publicUrl;

            // Step D: Persist URL to DB profile
            const { error: updateErr } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', uid);

            if (updateErr) {
                alert('Error al guardar en BD: ' + updateErr.message);
                avatarApplyBtn.disabled = false;
                avatarApplyBtn.textContent = 'Usar esta foto';
                return;
            }

            // Step E: Update all avatar elements with the new URL + cache-bust
            setAvatarSrc(publicUrl, panelUsername?.textContent);

            // Reset state
            pendingAvatarFile = null;
            if (avatarUploadInput) avatarUploadInput.value = '';
            if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'none';
            avatarApplyBtn.disabled = false;
            avatarApplyBtn.textContent = 'Usar esta foto';
        });
    }

    // Cancel preview
    if (avatarCancelBtn) {
        avatarCancelBtn.addEventListener('click', () => {
            pendingAvatarFile = null;
            if (avatarUploadInput) avatarUploadInput.value = '';
            if (avatarPreviewWrap) avatarPreviewWrap.style.display = 'none';
        });
    }
    // ─────────────────────────────────────────────────────────────────────────

    // Sign out via account panel
    if (signoutBtn) {
        signoutBtn.addEventListener('click', async () => {
            if (supabase) await supabase.auth.signOut();
            closeAccountPanel();
            window.location.reload();
        });
    }

    // Delete account via panel
    if (deleteAccountBtnPanel) {
        deleteAccountBtnPanel.addEventListener('click', async () => {
            if (confirm('¿Seguro? Esta acción borrará tu cuenta, puntos y avatar de forma permanente e irreversible.')) {
                const { data: { session } } = await supabase.auth.getSession();
                if (session) {
                    // Remove all avatar files from storage
                    const { data: existing } = await supabase.storage.from('avatars').list(session.user.id);
                    if (existing && existing.length > 0) {
                        const paths = existing.map(f => `${session.user.id}/${f.name}`);
                        await supabase.storage.from('avatars').remove(paths);
                    }
                }
                const { error } = await supabase.rpc('delete_user_data');
                if (error) alert('Error al borrar cuenta: ' + error.message);
                else {
                    await supabase.auth.signOut();
                    window.location.reload();
                }
            }
        });
    }

    // Auth UI Toggle – only triggers for guests (logged in users use avatar)
    if (authBtn) {
        authBtn.addEventListener('click', async () => {
            if (loginView) loginView.style.display = 'block';
            if (signupView) signupView.style.display = 'none';
            if (profileView) profileView.style.display = 'none';
            if (authModalOverlay) authModalOverlay.style.display = 'flex';
        });
    }

    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', async () => {
            if (confirm('CONFIRM_ENTITY_DELETION: This will permanently wipe your flags and ranking. Proceed?')) {
                const { error } = await supabase.rpc('delete_user_data');
                if (error) alert('DELETION_ERROR: ' + error.message);
                else {
                    await supabase.auth.signOut();
                    window.location.reload();
                }
            }
        });
    }

    const closeAuthModal = () => {
        if (authModalOverlay) authModalOverlay.style.display = 'none';
    };
    if (authClose) authClose.addEventListener('click', closeAuthModal);
    if (authModalOverlay) {
        authModalOverlay.addEventListener('mousedown', (e) => {
            if (e.target === authModalOverlay) closeAuthModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        closeAuthModal();
        if (accountPanel && accountPanel.classList.contains('open')) closeAccountPanel();
    });
    if (tabSignup) tabSignup.addEventListener('click', () => {
        loginView.style.display = 'none';
        signupView.style.display = 'block';
    });
    if (tabLoginBack) tabLoginBack.addEventListener('click', () => {
        signupView.style.display = 'none';
        loginView.style.display = 'block';
    });

    // Login brute-force guard (client-side fallback + optional server RPC sync)
    const LOGIN_GUARD_STORAGE_KEY = 'bxf_login_guard_v1';
    const LOGIN_GUARD_MAX_FAILS = 6;
    const LOGIN_GUARD_WINDOW_MS = 10 * 60 * 1000; // 10 min
    const LOGIN_GUARD_BASE_LOCK_MS = 15 * 60 * 1000; // 15 min

    function normalizeLoginHandle(v) {
        return String(v || '').trim().toLowerCase();
    }

    function readLoginGuardState() {
        try {
            const raw = localStorage.getItem(LOGIN_GUARD_STORAGE_KEY);
            if (!raw) return {};
            const obj = JSON.parse(raw);
            return obj && typeof obj === 'object' ? obj : {};
        } catch (_) {
            return {};
        }
    }

    function writeLoginGuardState(state) {
        try {
            localStorage.setItem(LOGIN_GUARD_STORAGE_KEY, JSON.stringify(state || {}));
        } catch (_) {
            // Ignore storage failures and keep flow alive.
        }
    }

    function getGuardEntry(state, handle) {
        if (!state || !handle) return null;
        const row = state[handle];
        return row && typeof row === 'object' ? row : null;
    }

    function getClientLoginLockInfo(handle) {
        const now = Date.now();
        const state = readLoginGuardState();
        const row = getGuardEntry(state, handle);
        if (!row) return { allowed: true, retryAfterMs: 0, attemptsLeft: LOGIN_GUARD_MAX_FAILS };
        const lockedUntil = Number(row.lockedUntil || 0);
        if (lockedUntil > now) {
            return {
                allowed: false,
                retryAfterMs: lockedUntil - now,
                attemptsLeft: 0,
            };
        }
        return {
            allowed: true,
            retryAfterMs: 0,
            attemptsLeft: Math.max(0, LOGIN_GUARD_MAX_FAILS - Number(row.failCount || 0)),
        };
    }

    function clearClientLoginGuard(handle) {
        if (!handle) return;
        const state = readLoginGuardState();
        if (state[handle]) {
            delete state[handle];
            writeLoginGuardState(state);
        }
    }

    function registerClientLoginFailure(handle) {
        if (!handle) return { allowed: true, retryAfterMs: 0, attemptsLeft: LOGIN_GUARD_MAX_FAILS - 1 };
        const now = Date.now();
        const state = readLoginGuardState();
        const prev = getGuardEntry(state, handle) || {};
        let failCount = Number(prev.failCount || 0);
        let firstFailAt = Number(prev.firstFailAt || 0);
        let lockLevel = Number(prev.lockLevel || 0);
        const prevLockedUntil = Number(prev.lockedUntil || 0);

        if (prevLockedUntil > now) {
            return {
                allowed: false,
                retryAfterMs: prevLockedUntil - now,
                attemptsLeft: 0,
            };
        }

        if (!firstFailAt || now - firstFailAt > LOGIN_GUARD_WINDOW_MS) {
            failCount = 0;
            firstFailAt = now;
        }

        failCount += 1;
        let lockedUntil = 0;

        if (failCount >= LOGIN_GUARD_MAX_FAILS) {
            lockLevel = Math.min(6, lockLevel + 1);
            const lockMs = LOGIN_GUARD_BASE_LOCK_MS * Math.min(8, Math.pow(2, Math.max(0, lockLevel - 1)));
            lockedUntil = now + lockMs;
            failCount = 0;
            firstFailAt = 0;
        }

        state[handle] = {
            failCount,
            firstFailAt,
            lockLevel,
            lockedUntil,
            updatedAt: now,
        };
        writeLoginGuardState(state);

        if (lockedUntil > now) {
            return {
                allowed: false,
                retryAfterMs: lockedUntil - now,
                attemptsLeft: 0,
            };
        }

        return {
            allowed: true,
            retryAfterMs: 0,
            attemptsLeft: Math.max(0, LOGIN_GUARD_MAX_FAILS - failCount),
        };
    }

    function lockMsgFromMs(ms, lang) {
        const sec = Math.max(1, Math.ceil(ms / 1000));
        const min = Math.ceil(sec / 60);
        if (lang === 'es') return `Demasiados intentos. Login bloqueado temporalmente (${min} min).`;
        return `Too many attempts. Login temporarily locked (${min} min).`;
    }

    function firstRpcRow(data) {
        if (Array.isArray(data)) return data[0] || null;
        if (data && typeof data === 'object') return data;
        return null;
    }

    async function serverCanAttemptLogin(username) {
        try {
            const { data, error } = await supabase.rpc('can_attempt_login', { p_username: username });
            if (error) return null;
            return firstRpcRow(data);
        } catch (_) {
            return null;
        }
    }

    async function serverRegisterLoginAttempt(username, success) {
        try {
            const { data, error } = await supabase.rpc('register_login_attempt', {
                p_username: username,
                p_success: !!success,
            });
            if (error) return null;
            return firstRpcRow(data);
        } catch (_) {
            return null;
        }
    }

    // Handle Authentication Forms
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const lang = localStorage.getItem('lang') || 'en';
            const username = String(document.getElementById('login-username').value || '').trim();
            const handle = normalizeLoginHandle(username);
            const password = document.getElementById('login-password').value;
            const email = `${username}@bxf.internal`;
            const submitBtn = loginForm.querySelector('button[type="submit"]');

            const localGate = getClientLoginLockInfo(handle);
            if (!localGate.allowed) {
                alert(lockMsgFromMs(localGate.retryAfterMs, lang));
                return;
            }

            const serverGate = await serverCanAttemptLogin(handle);
            if (serverGate && serverGate.allowed === false) {
                const retrySec = Number(serverGate.retry_after_seconds || 0);
                alert(lockMsgFromMs(retrySec * 1000, lang));
                return;
            }

            if (submitBtn) submitBtn.disabled = true;

            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (submitBtn) submitBtn.disabled = false;

            if (error) {
                const localResult = registerClientLoginFailure(handle);
                const serverResult = await serverRegisterLoginAttempt(handle, false);
                console.error("DEBUG_LOGIN_FAIL:", error);
                if (serverResult && serverResult.allowed === false) {
                    const retrySec = Number(serverResult.retry_after_seconds || 0);
                    alert(lockMsgFromMs(retrySec * 1000, lang));
                    return;
                }
                if (!localResult.allowed) {
                    alert(lockMsgFromMs(localResult.retryAfterMs, lang));
                    return;
                }
                const left = serverResult
                    ? Number(serverResult.attempts_left ?? localResult.attemptsLeft)
                    : Number(localResult.attemptsLeft);
                const leftMsg = lang === 'es'
                    ? `Intentos restantes antes de bloqueo: ${Math.max(0, left)}`
                    : `Attempts remaining before lock: ${Math.max(0, left)}`;
                alert('LOGIN_ERROR: ' + error.message + '\n' + leftMsg);
            } else {
                clearClientLoginGuard(handle);
                await serverRegisterLoginAttempt(handle, true);
                window.location.reload();
            }
        });
    }

    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('signup-username').value;
            const password = document.getElementById('signup-password').value;
            const email = `${username}@bxf.internal`;

            const { data, error } = await supabase.auth.signUp({ 
                email, 
                password,
                options: { data: { username } }
            });

            if (error) {
                console.error("DEBUG_SIGNUP_FAIL:", error);
                const debugDiv = document.getElementById('auth-debug-log');
                if (debugDiv) {
                    debugDiv.style.display = 'block';
                    debugDiv.innerText = `ERROR_LOG: ${error.message || 'Unknown Network Error'}\nDetails: ${JSON.stringify(error)}`;
                }
                alert('SIGNUP_ERROR: Check the debug log below the button.');
            } else {
                localStorage.setItem('show_tutorial', 'true');
                alert('ENTITY_CREATED: Session initialized.');
                window.location.reload();
            }
        });
    }

    // Flag Submission System (Global)
    window.submitFlag = async (challengeId, btn) => {
        if (!supabase) return alert('SISTEMA NO CONFIGURADO');
        
        const input = btn.previousElementSibling;
        const statusEl = btn.parentElement.nextElementSibling;
        const flag = input.value.trim();
        const lang = localStorage.getItem('lang') || 'en';
        const lockSolvedSubmission = () => {
            if (input) {
                input.value = '';
                input.disabled = true;
                input.readOnly = true;
                input.placeholder = lang === 'es' ? 'Reto ya resuelto' : 'Challenge already solved';
            }
            if (btn) {
                btn.disabled = true;
                btn.textContent = lang === 'es' ? 'RESUELTO' : 'SOLVED';
                btn.setAttribute('aria-disabled', 'true');
                btn.dataset.locked = '1';
            }
            const row = input && input.closest ? input.closest('.flag-submission') : null;
            if (row) row.classList.add('is-locked');
        };

        if (btn && btn.dataset && btn.dataset.locked === '1') {
            statusEl.textContent = lang === 'es'
                ? 'RETO YA RESUELTO PREVIAMENTE (guardado en BD). No se aceptan más flags en esta misión.'
                : 'CHALLENGE ALREADY SOLVED PREVIOUSLY (stored in DB). No more flags are accepted for this mission.';
            statusEl.className = 'solve-status success solve-status--locked';
            lockSolvedSubmission();
            return;
        }
        
        if (!flag) return;
        if (!/^bxf\{[^}]+\}$/i.test(flag)) {
            statusEl.textContent = lang === 'es'
                ? 'Formato inválido. Usa bxf{...}'
                : 'Invalid format. Use bxf{...}';
            statusEl.className = 'solve-status error';
            return;
        }

        btn.disabled = true;
        btn.textContent = lang === 'es' ? 'Comprobando…' : 'Checking…';

        try {
            const { data, error } = await supabase.rpc('submit_flag', {
                challenge_id_param: challengeId,
                submitted_flag: flag
            });

            if (error) throw error;

            if (data.success) {
                const langFb = localStorage.getItem('lang') || 'en';
                const isFb = data.first_blood === true;
                if (isFb) {
                    const footEs = 'Reto bloqueado para más envíos.';
                    const footEn = 'Challenge locked for further submissions.';
                    statusEl.className = 'solve-status success solve-status--first-blood';
                    statusEl.innerHTML =
                        langFb === 'es'
                            ? `<div class="bxf-fb-celebrate" role="status">
  <div class="bxf-fb-celebrate__sigil" aria-hidden="true">⚡</div>
  <div class="bxf-fb-celebrate__title">First blood</div>
  <p class="bxf-fb-celebrate__lead"><strong>Primera flag válida</strong> en este reto. El grid registra tu nombre como referencia de velocidad.</p>
  <div class="bxf-fb-celebrate__foot">${footEs}</div>
</div>`
                            : `<div class="bxf-fb-celebrate" role="status">
  <div class="bxf-fb-celebrate__sigil" aria-hidden="true">⚡</div>
  <div class="bxf-fb-celebrate__title">First blood</div>
  <p class="bxf-fb-celebrate__lead"><strong>First valid flag</strong> on this challenge. The grid records your handle as the pace-setter.</p>
  <div class="bxf-fb-celebrate__foot">${footEn}</div>
</div>`;
                } else {
                    statusEl.innerHTML = '';
                    statusEl.textContent = langFb === 'es'
                        ? 'ACCESO CONCEDIDO. FLAG CORRECTA.'
                        : 'ACCESS GRANTED. FLAG CORRECT.';
                    statusEl.className = 'solve-status success';
                    statusEl.textContent += langFb === 'es'
                        ? ' Reto bloqueado para más envíos.'
                        : ' Challenge locked for further submissions.';
                }
                const card = btn.closest('.ctf-item');
                if (card) {
                    card.classList.add('solved');
                    if (isFb) {
                        card.classList.add('ctf-item--first-blood');
                        let strip = card.querySelector('.ctf-first-blood');
                        if (!strip) {
                            strip = document.createElement('div');
                            strip.className = 'ctf-first-blood';
                            const anchor = card.querySelector('.flag-submission');
                            if (anchor) anchor.before(strip);
                            else card.querySelector('.ctf-link')?.appendChild(strip);
                        }
                        let uname = '—';
                        const { data: sess } = await supabase.auth.getSession();
                        if (sess.session) {
                            const { data: prof } = await supabase
                                .from('profiles')
                                .select('username')
                                .eq('id', sess.session.user.id)
                                .maybeSingle();
                            uname = prof?.username || '—';
                        }
                        strip.classList.add('has-fb');
                        const capEs = 'Primer clear del grid';
                        const capEn = 'First clear on this grid';
                        strip.innerHTML =
                            `<span class="ctf-fb-crown" aria-hidden="true">▲</span>` +
                            `<span class="ctf-fb-badge">FIRST BLOOD</span>` +
                            `<span class="ctf-fb-caption">${langFb === 'es' ? capEs : capEn}</span>` +
                            `<span class="ctf-fb-user">@${escapeHtml(uname)}</span>`;
                        if (window.__bxfFbMap && typeof window.__bxfFbMap.set === 'function') {
                            window.__bxfFbMap.set(challengeId, { username: uname, at: new Date().toISOString() });
                        }
                    }
                } else {
                    const legacy = btn.parentElement && btn.parentElement.parentElement && btn.parentElement.parentElement.parentElement;
                    if (legacy) legacy.classList.add('solved');
                }
                lockSolvedSubmission();
                // Refresh points
                updateUserProfile();
            } else {
                if (data && data.message === 'ALREADY_SOLVED') {
                    statusEl.textContent = lang === 'es'
                        ? 'RETO YA RESUELTO PREVIAMENTE (guardado en BD). No se aceptan más flags en esta misión.'
                        : 'CHALLENGE ALREADY SOLVED PREVIOUSLY (stored in DB). No more flags are accepted for this mission.';
                    statusEl.className = 'solve-status success solve-status--locked';
                    const card = btn.closest('.ctf-item');
                    if (card) card.classList.add('solved');
                    lockSolvedSubmission();
                } else {
                    statusEl.textContent = lang === 'es'
                        ? 'ACCESO DENEGADO. La flag no coincide.'
                        : 'ACCESS DENIED. Flag mismatch.';
                    statusEl.className = 'solve-status error';
                    console.log("Error logic:", data.message);
                }
            }
        } catch (err) {
            console.error(err);
            // El detalle técnico va a la consola; al jugador, qué ha pasado y qué hacer.
            statusEl.textContent = lang === 'es'
                ? 'No se ha podido comprobar la flag. No es que esté mal: ha fallado el servidor o la conexión. Prueba otra vez en un momento.'
                : 'The flag could not be checked. It is not wrong: the server or your connection failed. Try again in a moment.';
            statusEl.className = 'solve-status error';
        } finally {
            if (!btn.dataset.locked) {
                btn.disabled = false;
                btn.textContent = lang === 'es' ? 'Enviar flag' : 'Submit flag';
            }
        }
    };

    // Update User Profile & Points
    const updateUserProfile = async () => {
        if (!supabase) return;
        const { data: { session } } = await supabase.auth.getSession();
        await ensureNavLinks(session);
        if (session) {
            window._hasSession = true;
            const { data: profile } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', session.user.id)
                .single();
            
            if (profile) {
                if (pointsDisplay) pointsDisplay.textContent = profile.points;

                // Fetch rank position
                const { data: allProfiles } = await supabase
                    .from('profiles')
                    .select('id, points')
                    .order('points', { ascending: false });
                let userRank = '--';
                if (allProfiles && rankDisplay) {
                    const pos = allProfiles.findIndex(p => p.id === session.user.id) + 1;
                    userRank = pos > 0 ? '#' + pos : '--';
                    rankDisplay.textContent = userRank;
                }

                // Show avatar, hide login button
                if (userStats) userStats.style.display = 'flex';
                if (authBtn) authBtn.style.display = 'none';
                if (avatarWrapper) avatarWrapper.style.display = 'block';

                // Populate account panel with Rank System
                if (panelUsername) panelUsername.textContent = profile.username || 'ENTITY';
                
                const rankInfo = getRankInfo(profile.points || 0);
                const panelLang = localStorage.getItem('lang') || 'es';
                if (panelStats) {
                    const ptsToNext = rankInfo.next ? Math.max(0, rankInfo.next.min - profile.points) : 0;
                    const nextLabel = rankInfo.next
                        ? (panelLang === 'es' ? `${ptsToNext} PTS AL SIG.` : `${ptsToNext} TO NEXT`)
                        : (panelLang === 'es' ? 'RANGO MÁX.' : 'MAX TIER');
                    panelStats.innerHTML = `
                        <div class="bxf-account-rank" style="--rank-color: ${rankInfo.color}">
                            <div class="bxf-account-rank__tier">${rankInfo.name}</div>
                            <div class="bxf-account-rank__track">
                                <div class="bxf-account-rank__fill rank-progress-bar" style="width: ${rankInfo.progress}%"></div>
                            </div>
                            <div class="bxf-account-rank__meta">
                                <div class="bxf-account-rank__stats">
                                    <span data-en="RANK: " data-es="RANGO: ">RANK: </span><span class="bxf-account-rank__value">${userRank}</span>
                                    <span class="bxf-account-rank__sep">|</span>
                                    <span class="bxf-account-rank__value">${profile.points} PTS</span>
                                </div>
                                <div class="bxf-account-rank__next">${nextLabel}</div>
                            </div>
                        </div>`;
                    if (window.refreshBxfI18n) window.refreshBxfI18n();

                    // Update header rank color too
                    if (rankDisplay) rankDisplay.style.color = rankInfo.color;

                    const headerXpFill = document.getElementById('header-xp-fill');
                    const headerRankName = document.getElementById('header-rank-name');
                    const headerXpBar = document.getElementById('header-xp-bar');
                    if (headerXpFill && rankInfo) {
                        headerXpFill.style.width = `${rankInfo.progress}%`;
                        headerXpFill.style.background = `linear-gradient(90deg, ${rankInfo.color}, #d4c4f5)`;
                    }
                    if (headerRankName && rankInfo) {
                        headerRankName.textContent = rankInfo.name;
                        headerRankName.style.color = rankInfo.color;
                    }
                    if (headerXpBar && rankInfo) {
                        headerXpBar.setAttribute('aria-valuenow', String(Math.round(rankInfo.progress)));
                    }
                }

                // Load avatar from DB (visible to all)
                setAvatarSrc(profile.avatar_url || null, profile.username || 'ENTITY');

                try {
                    const ri = getRankInfo(profile.points || 0);
                    const prevTier = localStorage.getItem('bxf_cached_rank_name');
                    if (prevTier && prevTier !== ri.name) {
                        const langN = localStorage.getItem('lang') || 'es';
                        await supabase.rpc('push_my_notification', {
                            p_type: 'rank_up',
                            p_title: langN === 'es' ? 'Nuevo rango desbloqueado' : 'New rank tier unlocked',
                            p_body: langN === 'es' ? `Rango: ${ri.name}` : `Tier: ${ri.name}`,
                            p_payload: { tier: ri.name }
                        });
                    }
                    localStorage.setItem('bxf_cached_rank_name', ri.name);
                } catch (_) {
                    /* RPC opcional si no hay migración */
                }
            }

            // Fire tutorial AFTER auth resolves (per-account key with userId)
            if (window.checkAndShowTutorial) {
                window.checkAndShowTutorial(session.user.id);
            }

            ensureBxfNotificationsAssets().then(() => {
                if (window.initBxfNotifications) window.initBxfNotifications();
            });

            // Mark solved challenges
            const { data: solves } = await supabase
                .from('solves')
                .select('challenge_id')
                .eq('user_id', session.user.id);
            
            if (solves) {
                solves.forEach(solve => {
                    const card = document.querySelector(`.ctf-item[data-id="${solve.challenge_id}"]`);
                    if (card) {
                        card.classList.add('solved');
                        const status = card.querySelector('.solve-status');
                        if (status) {
                            status.textContent = '';
                            status.className = 'solve-status success';
                        }
                    }
                });
            }
            if (typeof window.bxfRefreshCtfGridSolves === 'function') {
                void window.bxfRefreshCtfGridSolves();
            }
        } else {
            window._hasSession = false;
        }
    };


    // Leaderboard — cache, búsqueda, modal de perfil público
    const lbProfileMap = new Map();
    let lbFullProfiles = [];
    let lbSearchQuery = '';
    let lbScope = 'global';
    let lbCategory = null;
    let lbDifficulty = null;
    let lbViewMode = 'ctf';
    let lbSeasonActive = '-1';
    let lbPrevIndexMap = new Map();
    let lbTablePage = 1;
    const LB_TABLE_PAGE_SIZE = 10;
    const BXF_ADMIN_HANDLES = ['K1R0X', 'joizri'];
    /** Cuenta creadora de la plataforma: se muestra como «CREADOR» en la lista de staff. */
    const BXF_CREATOR_HANDLES = new Set(['k1r0x']);
    /** Beta testers: etiqueta en leaderboard + caja dedicada (case-insensitive). */
    const BXF_BETA_TESTER_HANDLES = new Set(['pablo', 'keloka', 'pgaleote']);
    const isBetaTesterUsername = (username) => BXF_BETA_TESTER_HANDLES.has(String(username || '').toLowerCase());
    let lbSupportAdmins = [];
    let lbSupportAdminIds = new Set();

    const loadPublicSupportAdmins = async () => {
        if (!supabase) return [];
        try {
            const { data, error } = await supabase.rpc('get_public_support_admins');
            if (!error && Array.isArray(data) && data.length) {
                lbSupportAdmins = data;
            } else {
                const fallback = await supabase
                    .from('profiles')
                    .select('id,username,avatar_url,points')
                    .in('username', BXF_ADMIN_HANDLES);
                if (fallback.error) throw fallback.error;
                lbSupportAdmins = (fallback.data || []).sort((a, b) => {
                    return BXF_ADMIN_HANDLES.indexOf(a.username) - BXF_ADMIN_HANDLES.indexOf(b.username);
                });
            }
        } catch (err) {
            console.error('SUPPORT_ADMIN_FETCH_ERROR', err);
            lbSupportAdmins = [];
        }
        lbSupportAdminIds = new Set((lbSupportAdmins || []).map((a) => a.id));
        return lbSupportAdmins;
    };

    const openSupportModal = (adminId) => {
        const overlay = document.getElementById('lb-support-modal');
        const adminInput = document.getElementById('lb-support-admin-id');
        const sub = document.getElementById('lb-support-modal-sub');
        const text = document.getElementById('lb-support-text');
        const feedback = document.getElementById('lb-support-feedback');
        const count = document.getElementById('lb-support-char-count');
        const sendBtn = document.getElementById('lb-support-send-btn');
        if (!overlay || !adminInput || !sub || !text) return;
        const admin = lbSupportAdmins.find((a) => a.id === adminId);
        if (!admin) return;
        const lang = localStorage.getItem('lang') || 'en';
        if (_bxfIsAdmin) {
            sub.textContent = lang === 'es'
                ? 'Eres admin. Responde tickets desde la consola de administración.'
                : 'You are admin. Reply to tickets from the admin console.';
        } else {
            sub.textContent = lang === 'es'
                ? `Tu mensaje llegará al canal de soporte interno de @${admin.username}.`
                : `Your message will be delivered to @${admin.username} on the internal support channel.`;
        }
        adminInput.value = admin.id;
        text.value = '';
        if (feedback) {
            feedback.textContent = '';
            feedback.className = 'lb-support-feedback';
        }
        if (count) count.textContent = '0 / 2000';
        if (sendBtn) sendBtn.disabled = false;
        overlay.hidden = false;
        overlay.style.removeProperty('display');
        text.focus();
    };

    const closeSupportModal = () => {
        const overlay = document.getElementById('lb-support-modal');
        const text = document.getElementById('lb-support-text');
        const feedback = document.getElementById('lb-support-feedback');
        const count = document.getElementById('lb-support-char-count');
        const sendBtn = document.getElementById('lb-support-send-btn');
        if (overlay) {
            overlay.hidden = true;
            overlay.style.removeProperty('display');
        }
        if (text) text.value = '';
        if (feedback) {
            feedback.textContent = '';
            feedback.className = 'lb-support-feedback';
        }
        if (count) count.textContent = '0 / 2000';
        if (sendBtn) sendBtn.disabled = false;
    };

    const initSupportModal = () => {
        const overlay = document.getElementById('lb-support-modal');
        const closeBtn = document.getElementById('lb-support-modal-close');
        const cancelBtn = document.getElementById('lb-support-cancel-btn');
        const form = document.getElementById('lb-support-form');
        const text = document.getElementById('lb-support-text');
        const count = document.getElementById('lb-support-char-count');
        const feedback = document.getElementById('lb-support-feedback');
        const sendBtn = document.getElementById('lb-support-send-btn');
        if (!overlay || !form || !text) return;

        if (closeBtn && !closeBtn.dataset.bound) {
            closeBtn.dataset.bound = '1';
            closeBtn.addEventListener('click', closeSupportModal);
        }
        if (cancelBtn && !cancelBtn.dataset.bound) {
            cancelBtn.dataset.bound = '1';
            cancelBtn.addEventListener('click', closeSupportModal);
        }
        if (!overlay.dataset.boundOverlay) {
            overlay.dataset.boundOverlay = '1';
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeSupportModal();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                const m = document.getElementById('lb-support-modal');
                if (m && !m.hasAttribute('hidden')) closeSupportModal();
            });
        }
        if (!text.dataset.boundCounter) {
            text.dataset.boundCounter = '1';
            text.addEventListener('input', () => {
                if (count) count.textContent = `${text.value.length} / 2000`;
            });
        }
        if (!form.dataset.boundSubmit) {
            form.dataset.boundSubmit = '1';
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!supabase) return;
                const adminId = (document.getElementById('lb-support-admin-id') || {}).value || '';
                const content = text.value.trim();
                const lang = localStorage.getItem('lang') || 'en';
                if (!content) return;
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) {
                    if (feedback) {
                        feedback.textContent = lang === 'es' ? 'Inicia sesión para enviar soporte.' : 'Sign in to send support.';
                        feedback.className = 'lb-support-feedback is-error';
                    }
                    return;
                }
                if (_bxfIsAdmin) {
                    if (feedback) {
                        feedback.textContent = lang === 'es'
                            ? 'Eres admin: usa la pestaña Soporte en /admin.html para responder.'
                            : 'You are admin: use Support tab in /admin.html to reply.';
                        feedback.className = 'lb-support-feedback is-error';
                    }
                    if (sendBtn) sendBtn.disabled = false;
                    return;
                }
                if (feedback) {
                    feedback.textContent = '';
                    feedback.className = 'lb-support-feedback';
                }
                if (sendBtn) sendBtn.disabled = true;
                try {
                    const { data, error } = await supabase.rpc('send_support_message', {
                        p_admin_id: adminId,
                        p_content: content
                    });
                    if (error || !data || !data.ok) {
                        throw new Error((error && error.message) || (data && (data.error || data.hint)) || 'SUPPORT_SEND_FAILED');
                    }
                    if (feedback) {
                        feedback.textContent = lang === 'es'
                            ? 'Ticket enviado. Puedes ver las respuestas en «Mis tickets de soporte» (panel de cuenta).'
                            : 'Ticket sent. View replies under “My support tickets” in your account panel.';
                        feedback.className = 'lb-support-feedback is-ok';
                    }
                    text.value = '';
                    if (count) count.textContent = '0 / 2000';
                    setTimeout(closeSupportModal, 550);
                } catch (err) {
                    if (feedback) {
                        feedback.textContent = String(err.message || err);
                        feedback.className = 'lb-support-feedback is-error';
                    }
                } finally {
                    if (sendBtn) sendBtn.disabled = false;
                }
            });
        }
    };

    const renderLeaderboardAdminSupport = async () => {
        const root = document.getElementById('lb-admin-support-list');
        if (!root || !supabase) return;
        root.innerHTML = '<div class="lb-loading">LOADING_ADMINS...</div>';
        initSupportModal();
        const rows = await loadPublicSupportAdmins();
        if (!rows.length) {
            root.innerHTML = '<div class="lb-loading">ADMIN_SUPPORT_UNAVAILABLE</div>';
            return;
        }
        root.innerHTML = rows.map((a) => {
            const pts = Number(a.points || 0).toLocaleString();
            return `
                <div class="lb-admin-support-row">
                    <div class="lb-admin-support-user">
                        <div class="lb-avatar-sm">${getLbAvatarHtml(a.avatar_url)}</div>
                        <div>
                            <div class="lb-admin-support-name">@${escapeHtml(a.username)}</div>
                            <div class="lb-admin-support-meta">${pts} PTS · ${BXF_CREATOR_HANDLES.has(String(a.username || '').toLowerCase()) ? 'CREADOR' : 'ADMIN'}</div>
                        </div>
                    </div>
                    <div class="lb-admin-support-actions">
                        <button type="button" class="lb-admin-profile-btn" data-open-admin-profile="${a.id}" data-en="Profile" data-es="Perfil">Perfil</button>
                    </div>
                </div>
            `;
        }).join('');

        root.querySelectorAll('[data-open-admin-profile]').forEach((btn) => {
            btn.addEventListener('click', () => openPublicProfileFromLb(btn.getAttribute('data-open-admin-profile')));
        });
        if (window.refreshBxfI18n) window.refreshBxfI18n();
    };

    const loadBetaTesterProfiles = async () => {
        if (!supabase) return [];
        const handles = Array.from(BXF_BETA_TESTER_HANDLES);
        const variants = [
            ...new Set(
                handles.flatMap((h) => [h, h.toUpperCase(), h.charAt(0).toUpperCase() + h.slice(1)])
            ),
        ];
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id,username,avatar_url,points')
                .in('username', variants);
            if (error) throw error;
            const seen = new Set();
            const out = [];
            (data || []).forEach((p) => {
                if (!isBetaTesterUsername(p.username)) return;
                if (seen.has(p.id)) return;
                seen.add(p.id);
                out.push(p);
            });
            const order = ['pablo', 'keloka', 'pgaleote'];
            out.sort(
                (a, b) =>
                    order.indexOf(String(a.username).toLowerCase()) -
                    order.indexOf(String(b.username).toLowerCase())
            );
            return out;
        } catch {
            return [];
        }
    };

    const renderLeaderboardBetaTesters = async () => {
        const root = document.getElementById('lb-beta-testers-list');
        if (!root || !supabase) return;
        root.innerHTML = '<div class="lb-loading">LOADING...</div>';
        const rows = await loadBetaTesterProfiles();
        if (!rows.length) {
            root.innerHTML =
                '<div class="lb-loading" data-en="No beta testers listed." data-es="Sin beta testers en lista.">Sin beta testers en lista.</div>';
            if (window.refreshBxfI18n) window.refreshBxfI18n();
            return;
        }
        root.innerHTML = rows
            .map((a) => {
                const pts = Number(a.points || 0).toLocaleString();
                return `
                <div class="lb-admin-support-row">
                    <div class="lb-admin-support-user">
                        <div class="lb-avatar-sm">${getLbAvatarHtml(a.avatar_url)}</div>
                        <div>
                            <div class="lb-admin-support-name">@${escapeHtml(a.username)}</div>
                            <div class="lb-admin-support-meta">${pts} PTS · BETA TESTER</div>
                        </div>
                    </div>
                    <div class="lb-admin-support-actions">
                        <button type="button" class="lb-admin-profile-btn" data-open-admin-profile="${a.id}" data-en="Profile" data-es="Perfil">Perfil</button>
                    </div>
                </div>
            `;
            })
            .join('');

        root.querySelectorAll('[data-open-admin-profile]').forEach((btn) => {
            btn.addEventListener('click', () => openPublicProfileFromLb(btn.getAttribute('data-open-admin-profile')));
        });
        if (window.refreshBxfI18n) window.refreshBxfI18n();
    };

    const LB_RANK_SNAP_KEY = 'bxf_lb_ranks_v3';
    const readLbRankSnap = () => {
        try {
            return JSON.parse(sessionStorage.getItem(LB_RANK_SNAP_KEY) || '{}');
        } catch {
            return {};
        }
    };
    const lbRankSnapKey = () =>
        `${lbSeasonActive}|${lbScope}|${lbCategory || ''}|${lbDifficulty || ''}`;
    const persistLbRankSnap = (profiles) => {
        const store = readLbRankSnap();
        const m = {};
        profiles.forEach((p, i) => {
            m[p.id] = i + 1;
        });
        store[lbRankSnapKey()] = m;
        sessionStorage.setItem(LB_RANK_SNAP_KEY, JSON.stringify(store));
    };
    const formatLbDelta = (p, newRank) => {
        const prevMap = readLbRankSnap()[lbRankSnapKey()] || {};
        const prev = prevMap[p.id];
        if (prev === undefined) {
            return '<span class="lb-delta lb-delta--new" title="—">·</span>';
        }
        if (prev > newRank) {
            return '<span class="lb-delta lb-delta--up" title="↑">↑</span>';
        }
        if (prev < newRank) {
            return '<span class="lb-delta lb-delta--down" title="↓">↓</span>';
        }
        return '<span class="lb-delta lb-delta--eq">·</span>';
    };
    let lbPublicProfileEscBound = false;

    const PP_LEARN_TOTAL_LINUX = 60; // misiones de js/learn-linux.js
    const PP_LEARN_TOTAL_BASH = 60;  // misiones de js/learn-bash.js
    /** Inverted from learn.html learnLessonMap: challenge id (BA-/LX-) -> short module id. Avoids double-counting when markCompleted() stores both. */
    const PP_LEARN_CH_ID_TO_MOD = {
        'BA-1.1': 'bash1', 'BA-1.2': 'bash2', 'BA-2.1': 'bash3', 'BA-2.2': 'bash4', 'BA-3.1': 'bash5', 'BA-3.2': 'bash6', 'BA-4.1': 'bash7', 'BA-5.1': 'bash8', 'BA-6.1': 'bash9', 'BA-6.2': 'bash10', 'BA-6.3': 'bash11', 'BA-7.1': 'bash12', 'BA-7.2': 'bash13', 'BA-7.3': 'bash14', 'BA-8.1': 'bash15', 'BA-8.2': 'bash16', 'BA-8.3': 'bash17', 'BA-9.1': 'bash18', 'BA-9.2': 'bash19', 'BA-9.3': 'bash20', 'BA-10.1': 'bash21', 'BA-10.2': 'bash22', 'BA-10.3': 'bash23', 'BA-11.1': 'bash24', 'BA-11.2': 'bash25', 'BA-11.3': 'bash26', 'BA-12.1': 'bash27', 'BA-12.2': 'bash28', 'BA-12.3': 'bash29', 'BA-13.1': 'bash30', 'BA-13.2': 'bash31', 'BA-13.3': 'bash32', 'BA-14.1': 'bash33', 'BA-14.2': 'bash34', 'BA-14.3': 'bash35', 'BA-15.1': 'bash36', 'BA-15.2': 'bash37', 'BA-15.3': 'bash38', 'BA-16.1': 'bash39', 'BA-16.2': 'bash40', 'BA-16.3': 'bash41', 'BA-17.1': 'bash42', 'BA-17.2': 'bash43', 'BA-17.3': 'bash44', 'BA-18.1': 'bash45', 'BA-18.2': 'bash46', 'BA-18.3': 'bash47', 'BA-19.1': 'bash48', 'BA-19.2': 'bash49', 'BA-19.3': 'bash50',
        'LX-1.1': 'lin1', 'LX-1.2': 'lin2', 'LX-1.3': 'lin3', 'LX-1.4': 'lin15', 'LX-1.5': 'lin16', 'LX-2.1': 'lin4', 'LX-2.2': 'lin5', 'LX-2.3': 'lin6', 'LX-2.4': 'lin17', 'LX-2.5': 'lin18', 'LX-3.1': 'lin7', 'LX-3.2': 'lin8', 'LX-3.3': 'lin9', 'LX-3.4': 'lin19', 'LX-3.5': 'lin20', 'LX-4.1': 'lin10', 'LX-4.2': 'lin11', 'LX-4.3': 'lin21', 'LX-4.4': 'lin22', 'LX-5.1': 'lin12', 'LX-5.2': 'lin23', 'LX-5.3': 'lin24', 'LX-6.1': 'lin13', 'LX-6.2': 'lin14', 'LX-6.3': 'lin25', 'LX-6.4': 'lin26', 'LX-7.1': 'lin27', 'LX-7.2': 'lin28', 'LX-7.3': 'lin29', 'LX-8.1': 'lin30', 'LX-8.2': 'lin31', 'LX-8.3': 'lin32'
    };
    const PP_RED_CATS = new Set(['Web', 'Pwn', 'Crypto', 'OSINT']);
    const PP_BLUE_CATS = new Set(['Forensics', 'Reversing', 'Rev', 'Hardware', 'Misc']);

    function ppTeamFromCategory(cat) {
        const c = String(cat || '').trim();
        if (PP_RED_CATS.has(c)) return 'red';
        if (PP_BLUE_CATS.has(c)) return 'blue';
        let h = 0;
        for (let i = 0; i < c.length; i++) h = (h + c.charCodeAt(i) * 17) % 997;
        return (h % 2 === 0) ? 'red' : 'blue';
    }

    function ppHash32(s) {
        let h = 2166136261;
        const str = String(s || '');
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function ppCountLearnDone() {
        const bDone = new Set();
        const lDone = new Set();
        const PREFIX = 'learn_completed_';
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || localStorage.getItem(k) !== '1' || !k.startsWith(PREFIX)) continue;
            const rest = k.slice(PREFIX.length);
            if (/^bash[0-9]+$/.test(rest)) bDone.add(rest);
            else if (rest.indexOf('BA-') === 0) {
                const mod = PP_LEARN_CH_ID_TO_MOD[rest];
                if (mod) bDone.add(mod);
            } else if (/^lin[0-9]/.test(rest)) lDone.add(rest);
            else if (rest.indexOf('LX-') === 0) {
                const mod = PP_LEARN_CH_ID_TO_MOD[rest];
                if (mod) lDone.add(mod);
            }
        }
        const ba = bDone.size;
        const lx = lDone.size;
        return { lx, ba, total: lx + ba };
    }

    /**
     * Normaliza el valor devuelto por get_public_learn_stats (jsonb → objeto, o string JSON en algunas respuestas).
     */
    function ppNormalizeLearnRpcData(data) {
        if (data == null) return null;
        if (typeof data === 'object' && !Array.isArray(data)) return data;
        if (typeof data === 'string') {
            try {
                const o = JSON.parse(data);
                return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
            } catch (_) {
                return null;
            }
        }
        return null;
    }

    /**
     * Mensaje legible en el perfil: no volcar PostgREST crudo a usuarios finales (p. ej. "schema cache").
     */
    function ppLearnPublicErrorUserText(raw, lang) {
        if (raw == null) return null;
        const s = String(raw);
        if (/could not find the function|not find the function|function .* does not exist|schema cache|42P01|42883|undefined function|undefined_function|PostgrestException.*function/i.test(s)) {
            return lang === 'es'
                ? 'Falta crear en tu proyecto de Supabase la función get_public_learn_stats (código en repositorio: supabase_setup.sql, sección pública, o el archivo scratch/apply_get_public_learn_stats.sql). Pégala en el SQL Editor, ejecútala, y si sigue fallando: Dashboard → API — espera propagación o recarga el esquema.'
                : 'Create get_public_learn_stats in this Supabase project (copy from supabase_setup.sql or scratch/apply_get_public_learn_stats.sql), run in SQL Editor, then wait a minute or refresh the API schema in the dashboard if PostgREST still can’t see it.';
        }
        if (s.length > 200) return `${s.slice(0, 200)}…`;
        return s;
    }

    /** Perfil: Learn en resumen y pestaña; self=local 32+50, otros=agregado RPC (labs v2 en servidor). */
    function ppBuildLearnProfileView(isSelf, learnRpc, publicRpcError) {
        if (isSelf) {
            const { lx, ba, total } = ppCountLearnDone();
            const lTot = PP_LEARN_TOTAL_LINUX;
            const bTot = PP_LEARN_TOTAL_BASH;
            const aggTot = lTot + bTot;
            return {
                source: 'local',
                rpcMissing: false,
                publicRpcError: null,
                lx, ba, lTot, bTot,
                pL: Math.min(100, Math.round((lx / lTot) * 100)),
                pB: Math.min(100, Math.round((ba / bTot) * 100)),
                aggDone: total, aggTot,
                barPct: aggTot > 0 ? Math.min(100, Math.round((total / aggTot) * 100)) : 0,
            };
        }
        if (!learnRpc) {
            return {
                source: 'rpc', rpcMissing: true,
                publicRpcError: publicRpcError || null,
                lx: 0, ba: 0, lTot: 0, bTot: 0, pL: 0, pB: 0, aggDone: 0, aggTot: 0, barPct: 0,
            };
        }
        const ld = Number(learnRpc.learn_done) || 0;
        const lt = Math.max(0, Number(learnRpc.learn_total) || 0);
        const lxD = Number(learnRpc.linux_done) || 0;
        const lxT = Math.max(0, Number(learnRpc.linux_total) || 0);
        const baD = Number(learnRpc.bash_done) || 0;
        const baT = Math.max(0, Number(learnRpc.bash_total) || 0);
        return {
            source: 'rpc', rpcMissing: false, publicRpcError: null,
            lx: lxD, ba: baD, lTot: lxT, bTot: baT,
            pL: lxT > 0 ? Math.min(100, Math.round((lxD / lxT) * 100)) : 0,
            pB: baT > 0 ? Math.min(100, Math.round((baD / baT) * 100)) : 0,
            aggDone: ld, aggTot: lt,
            barPct: lt > 0 ? Math.min(100, Math.round((ld / lt) * 100)) : 0,
        };
    }

    function ppTerminalHistoryPreview() {
        try {
            const raw = localStorage.getItem('bxf_term_hist');
            const arr = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(arr) || !arr.length) return [];
            return arr.slice(-8).reverse();
        } catch (e) {
            return [];
        }
    }

    function escapeHtml(s) {
        return String(s ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    let bxfSupportInboxUiBound = false;
    const closeUserSupportInbox = () => {
        const ov = document.getElementById('bxf-support-inbox-overlay');
        if (ov) {
            ov.hidden = true;
            ov.style.removeProperty('display');
        }
    };

    const bindUserSupportInboxUi = () => {
        if (bxfSupportInboxUiBound) return;
        const ov = document.getElementById('bxf-support-inbox-overlay');
        const closeBtn = document.getElementById('bxf-support-inbox-close');
        if (!ov || !closeBtn) return;
        bxfSupportInboxUiBound = true;
        closeBtn.addEventListener('click', closeUserSupportInbox);
        ov.addEventListener('click', (e) => {
            if (e.target === ov) closeUserSupportInbox();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const inbox = document.getElementById('bxf-support-inbox-overlay');
            if (inbox && !inbox.hasAttribute('hidden')) closeUserSupportInbox();
        });
    };

    const refreshUserSupportThread = async () => {
        const thread = document.getElementById('bxf-support-inbox-thread');
        const feedback = document.getElementById('bxf-support-inbox-feedback');
        if (!supabase || !thread) return;
        const lang = localStorage.getItem('lang') || 'es';
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            if (feedback) feedback.textContent = lang === 'es' ? 'Inicia sesión.' : 'Sign in.';
            return;
        }
        const uid = session.user.id;
        thread.innerHTML = `<div class="bxf-support-inbox-loading">${lang === 'es' ? 'Cargando…' : 'Loading…'}</div>`;
        const { data, error } = await supabase
            .from('support_messages')
            .select('id,sender_id,receiver_id,content,created_at,read_at')
            .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
            .order('created_at', { ascending: true });
        if (error) {
            thread.innerHTML = '';
            if (feedback) feedback.textContent = error.message || 'Error';
            return;
        }
        if (feedback) feedback.textContent = '';
        await supabase.rpc('mark_support_inbox_read');
        const rows = data || [];
        if (!rows.length) {
            thread.innerHTML = `<p class="bxf-support-inbox-empty">${lang === 'es' ? 'Aún no hay mensajes de soporte.' : 'No support messages yet.'}</p>`;
            return;
        }
        thread.innerHTML = rows
            .map((m) => {
                const mine = m.sender_id === uid;
                const who = mine ? (lang === 'es' ? 'Tú' : 'You') : (lang === 'es' ? 'Soporte' : 'Support');
                const bubble = mine ? 'bxf-msg-mine' : 'bxf-msg-theirs';
                return `<div class="bxf-support-msg ${bubble}"><div class="bxf-support-msg-who">${escapeHtml(who)}</div><div class="bxf-support-msg-body">${escapeHtml(m.content || '')}</div><div class="bxf-support-msg-meta">${escapeHtml(String(m.created_at || '').replace('T', ' ').slice(0, 19))}</div></div>`;
            })
            .join('');
        thread.scrollTop = thread.scrollHeight;
    };

    const openUserSupportInbox = async () => {
        if (!supabase) return;
        const ov = document.getElementById('bxf-support-inbox-overlay');
        if (!ov) return;
        bindUserSupportInboxUi();
        initSupportInboxReplyForm();
        await loadPublicSupportAdmins();
        const hid = document.getElementById('bxf-support-inbox-admin-id');
        const first = (lbSupportAdmins || [])[0];
        if (hid) hid.value = first ? first.id : '';
        ov.hidden = false;
        ov.style.removeProperty('display');
        if (window.refreshBxfI18n) window.refreshBxfI18n();
        await refreshUserSupportThread();
    };

    window.openBxfUserSupportInbox = openUserSupportInbox;

    let bxfSupportInboxReplyBound = false;
    const initSupportInboxReplyForm = () => {
        const form = document.getElementById('bxf-support-inbox-reply-form');
        const ta = document.getElementById('bxf-support-inbox-reply-text');
        const cnt = document.getElementById('bxf-support-inbox-reply-count');
        if (!form || bxfSupportInboxReplyBound) return;
        bxfSupportInboxReplyBound = true;
        if (ta && cnt) {
            ta.addEventListener('input', () => {
                cnt.textContent = `${ta.value.length} / 2000`;
            });
        }
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!supabase) return;
            const lang = localStorage.getItem('lang') || 'es';
            const fb = document.getElementById('bxf-support-inbox-feedback');
            const hid = document.getElementById('bxf-support-inbox-admin-id');
            const content = (document.getElementById('bxf-support-inbox-reply-text') || {}).value || '';
            const trimmed = content.trim();
            if (!trimmed) return;
            if (_bxfIsAdmin) {
                if (fb) {
                    fb.textContent = lang === 'es' ? 'Como admin, responde desde /admin.html → Soporte.' : 'As admin, reply from /admin.html → Support.';
                    fb.className = 'bxf-support-inbox-feedback is-error';
                }
                return;
            }
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                if (fb) {
                    fb.textContent = lang === 'es' ? 'Inicia sesión.' : 'Sign in.';
                    fb.className = 'bxf-support-inbox-feedback is-error';
                }
                return;
            }
            let adminId = hid ? hid.value.trim() : '';
            if (!adminId) {
                await loadPublicSupportAdmins();
                const first = (lbSupportAdmins || [])[0];
                if (!first) {
                    if (fb) {
                        fb.textContent = lang === 'es' ? 'No hay soporte disponible.' : 'No support staff available.';
                        fb.className = 'bxf-support-inbox-feedback is-error';
                    }
                    return;
                }
                adminId = first.id;
                if (hid) hid.value = adminId;
            }
            const sendBtn = document.getElementById('bxf-support-inbox-send');
            if (sendBtn) sendBtn.disabled = true;
            if (fb) {
                fb.textContent = '';
                fb.className = 'bxf-support-inbox-feedback';
            }
            try {
                const { data, error } = await supabase.rpc('send_support_message', {
                    p_admin_id: adminId,
                    p_content: trimmed
                });
                if (error || !data || !data.ok) {
                    throw new Error((error && error.message) || (data && (data.error || data.hint)) || 'SEND_FAILED');
                }
                if (ta) {
                    ta.value = '';
                    const cntEl = document.getElementById('bxf-support-inbox-reply-count');
                    if (cntEl) cntEl.textContent = '0 / 2000';
                }
                await refreshUserSupportThread();
            } catch (err) {
                if (fb) {
                    fb.textContent = String(err.message || err);
                    fb.className = 'bxf-support-inbox-feedback is-error';
                }
            } finally {
                if (sendBtn) sendBtn.disabled = false;
            }
        });
    };

    let bxfReportUserBound = false;
    const closeReportUserModal = () => {
        const ov = document.getElementById('bxf-report-user-overlay');
        if (ov) {
            ov.hidden = true;
            ov.style.removeProperty('display');
        }
    };

    const initReportUserModal = () => {
        if (bxfReportUserBound) return;
        const ov = document.getElementById('bxf-report-user-overlay');
        const form = document.getElementById('bxf-report-user-form');
        const closeBtn = document.getElementById('bxf-report-user-close');
        const cancelBtn = document.getElementById('bxf-report-user-cancel');
        if (!ov || !form || !closeBtn || !cancelBtn) return;
        bxfReportUserBound = true;
        closeBtn.addEventListener('click', closeReportUserModal);
        cancelBtn.addEventListener('click', closeReportUserModal);
        ov.addEventListener('click', (e) => {
            if (e.target === ov) closeReportUserModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            const rep = document.getElementById('bxf-report-user-overlay');
            if (rep && !rep.hasAttribute('hidden')) closeReportUserModal();
        });
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!supabase) return;
            const uid = (document.getElementById('bxf-report-user-id') || {}).value || '';
            const reason = (document.getElementById('bxf-report-user-reason') || {}).value || '';
            const details = (document.getElementById('bxf-report-user-details') || {}).value || '';
            const feedback = document.getElementById('bxf-report-user-feedback');
            const lang = localStorage.getItem('lang') || 'es';
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                if (feedback) {
                    feedback.textContent = lang === 'es' ? 'Inicia sesión.' : 'Sign in.';
                    feedback.className = 'bxf-report-user-feedback is-error';
                }
                return;
            }
            const { data, error } = await supabase.rpc('submit_user_report', {
                p_reported_user_id: uid,
                p_reason: reason.trim(),
                p_details: details.trim() || null
            });
            if (error || !data || !data.ok) {
                if (feedback) {
                    feedback.textContent = (error && error.message) || (data && data.error) || 'Error';
                    feedback.className = 'bxf-report-user-feedback is-error';
                }
                return;
            }
            if (feedback) {
                feedback.textContent = lang === 'es' ? 'Reporte enviado. El equipo lo revisará.' : 'Report sent. Staff will review it.';
                feedback.className = 'bxf-report-user-feedback is-ok';
            }
            form.reset();
            setTimeout(closeReportUserModal, 600);
        });
    };

    const openReportUserModal = (userId, username) => {
        initReportUserModal();
        const ov = document.getElementById('bxf-report-user-overlay');
        const hid = document.getElementById('bxf-report-user-id');
        const tgt = document.getElementById('bxf-report-user-target');
        const fb = document.getElementById('bxf-report-user-feedback');
        const lang = localStorage.getItem('lang') || 'es';
        if (!ov || !hid || !tgt) return;
        hid.value = userId;
        tgt.textContent = lang === 'es' ? `Usuario: @${username || userId}` : `User: @${username || userId}`;
        if (fb) {
            fb.textContent = '';
            fb.className = 'bxf-report-user-feedback';
        }
        ov.hidden = false;
        ov.style.removeProperty('display');
        if (window.refreshBxfI18n) window.refreshBxfI18n();
    };

    let _bxfNotifAssets = false;
    function ensureBxfNotificationsAssets() {
        if (_bxfNotifAssets) return Promise.resolve();
        _bxfNotifAssets = true;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '/css/notifications.css?v=3.2.0';
        document.head.appendChild(link);
        return new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = '/notifications.js?v=3.3.0';
            s.async = true;
            s.onload = () => resolve();
            s.onerror = () => resolve();
            document.head.appendChild(s);
        });
    }

    const normalizeLbSearch = (s) => (s || '').trim().toLowerCase();

    const filterLbProfiles = (profiles) => {
        const q = normalizeLbSearch(lbSearchQuery);
        if (!q) return profiles;
        return profiles.filter((p) => {
            const u = (p.username || '').toLowerCase();
            const ri = getRankInfo(p.points || 0);
            return u.includes(q) || (ri.name || '').toLowerCase().includes(q);
        });
    };

    const closePublicProfile = () => {
        const modal = document.getElementById('bxf-public-profile');
        if (modal) {
            modal.classList.remove('is-open');
            modal.setAttribute('aria-hidden', 'true');
        }
    };

    const ensurePublicProfileModal = () => {
        const existing = document.getElementById('bxf-public-profile');
        if (existing) {
            const act = existing.querySelector('#bxf-pp-actions');
            if (act) {
                const sec = act.closest('.bxf-pp-section');
                if (sec) sec.remove();
            }
        }
        if (existing && existing.querySelector('#bxf-pp-tabs')) return;
        if (existing) existing.remove();

        const wrap = document.createElement('div');
        wrap.id = 'bxf-public-profile';
        wrap.setAttribute('aria-hidden', 'true');
        wrap.innerHTML = `
            <div class="bxf-pp-card" role="dialog" aria-modal="true" aria-labelledby="bxf-pp-title">
                <div class="bxf-pp-head">
                    <button type="button" class="bxf-pp-close" aria-label="Close">&times;</button>
                    <div class="bxf-pp-hero">
                        <div class="bxf-pp-avatar" id="bxf-pp-avatar"></div>
                        <div class="bxf-pp-hero-main">
                            <h2 class="bxf-pp-name" id="bxf-pp-title">—</h2>
                            <p class="bxf-pp-handle" id="bxf-pp-handle">—</p>
                            <div class="bxf-pp-tier-row" aria-label="Ranks">
                                <div class="bxf-pp-tier" id="bxf-pp-tier">—</div>
                                <div class="bxf-pp-tier bxf-pp-tier--contest" id="bxf-pp-contest-tier" title="Contest rank (sum of contest points)">[ — ]</div>
                            </div>
                            <div class="bxf-pp-roles-row">
                                <span class="bxf-pp-pill bxf-pp-pill--red" id="bxf-pp-pill-breaker" title="Red Team">Breaker</span>
                                <span class="bxf-pp-pill bxf-pp-pill--blue" id="bxf-pp-pill-fixer" title="Blue Team">Fixer</span>
                                <span class="bxf-pp-dominant" id="bxf-pp-dominant"></span>
                            </div>
                            <p class="bxf-pp-points" id="bxf-pp-points">0 <span data-en="PTS" data-es="PTS">PTS</span></p>
                            <p class="bxf-pp-country" id="bxf-pp-country" hidden></p>
                        </div>
                    </div>
                </div>
                <p class="bxf-pp-rankline" id="bxf-pp-rankline" hidden></p>
                <div class="bxf-pp-quickstats" id="bxf-pp-quickstats"></div>
                <div class="bxf-pp-tabs" id="bxf-pp-tabs" role="tablist" aria-label="Profile">
                    <button type="button" class="bxf-pp-tab is-active" role="tab" data-tab="overview" aria-selected="true"
                        data-en="Overview" data-es="Resumen">Overview</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="ctfs" aria-selected="false"
                        data-en="CTFs" data-es="CTFs">CTFs</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="learn" aria-selected="false"
                        data-en="Learn" data-es="Learn">Learn</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="terminal" aria-selected="false"
                        data-en="Terminal" data-es="Terminal">Terminal</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="social" aria-selected="false"
                        data-en="Social" data-es="Social">Social</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="contests" aria-selected="false"
                        data-en="Contests" data-es="Concursos">Concursos</button>
                    <button type="button" class="bxf-pp-tab" role="tab" data-tab="stats" aria-selected="false"
                        data-en="Stats" data-es="Stats">Stats</button>
                </div>
                <div class="bxf-pp-body">
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-overview" data-tab="overview" role="tabpanel">
                        <div class="bxf-pp-section">
                            <h3 class="bxf-pp-section-title" data-en="Rank progress" data-es="Progreso de rango">Rank progress</h3>
                            <div class="bxf-pp-progress-wrap">
                                <div class="bxf-pp-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="bxf-pp-progress-bar">
                                    <div class="bxf-pp-progress-fill" id="bxf-pp-progress-fill" style="width:0%"></div>
                                </div>
                                <p class="bxf-pp-progress-meta" id="bxf-pp-progress-meta"></p>
                            </div>
                        </div>
                        <div class="bxf-pp-section" id="bxf-pp-contest-rank-section">
                            <h3 class="bxf-pp-section-title" data-en="Contest rank" data-es="Rango (concursos)">Rango (concursos)</h3>
                            <p class="bxf-pp-contest-inline" id="bxf-pp-contest-inline"></p>
                            <div class="bxf-pp-progress-wrap">
                                <div class="bxf-pp-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="bxf-pp-contest-bar">
                                    <div class="bxf-pp-progress-fill" id="bxf-pp-contest-fill" style="width:0%"></div>
                                </div>
                                <p class="bxf-pp-progress-meta" id="bxf-pp-contest-meta"></p>
                            </div>
                        </div>
                        <div class="bxf-pp-section" id="bxf-pp-learn-rank-section">
                            <h3 class="bxf-pp-section-title" data-en="Learn progress" data-es="Progreso Learn">Progreso Learn</h3>
                            <p class="bxf-pp-contest-inline" id="bxf-pp-learn-inline"></p>
                            <div class="bxf-pp-progress-wrap">
                                <div class="bxf-pp-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" id="bxf-pp-learn-bar">
                                    <div class="bxf-pp-progress-fill" id="bxf-pp-learn-fill" style="width:0%"></div>
                                </div>
                                <p class="bxf-pp-progress-meta" id="bxf-pp-learn-meta"></p>
                            </div>
                        </div>
                        <div class="bxf-pp-section bxf-pp-dna">
                            <h3 class="bxf-pp-section-title" data-en="Hacker DNA" data-es="ADN hacker">Hacker DNA</h3>
                            <p class="bxf-pp-dna-style" id="bxf-pp-dna-style">—</p>
                            <p class="bxf-pp-dna-desc" id="bxf-pp-dna-desc"></p>
                        </div>
                        <div class="bxf-pp-section">
                            <h3 class="bxf-pp-section-title" data-en="Activity" data-es="Actividad">Activity</h3>
                            <div class="bxf-pp-heatmap" id="bxf-pp-heatmap" aria-hidden="true"></div>
                            <p class="bxf-pp-heatmap-legend" data-en="Intensity ≈ CTF + platform events (simulated grid from your ID)." data-es="Intensidad ≈ CTF + actividad (cuadrícula derivada de tu ID).">Intensity ≈ CTF + platform events (simulated grid from your ID).</p>
                        </div>
                        <div class="bxf-pp-section">
                            <h3 class="bxf-pp-section-title" data-en="Next targets" data-es="Próximos objetivos">Next targets</h3>
                            <ul class="bxf-pp-next" id="bxf-pp-next"></ul>
                        </div>
                        <div class="bxf-pp-section bxf-pp-section--note">
                            <h3 class="bxf-pp-section-title" data-en="Bio" data-es="Bio">Bio</h3>
                            <p class="bxf-pp-note" id="bxf-pp-note"></p>
                        </div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-ctfs" data-tab="ctfs" role="tabpanel" hidden>
                        <div class="bxf-pp-section">
                            <h3 class="bxf-pp-section-title" data-en="Solved challenges" data-es="Retos resueltos">Solved challenges</h3>
                            <div class="bxf-pp-table-wrap"><table class="bxf-pp-table" id="bxf-pp-ctf-table"><thead><tr>
                                <th data-en="Challenge" data-es="Reto">Challenge</th>
                                <th data-en="Category" data-es="Cat.">Category</th>
                                <th data-en="Difficulty" data-es="Dif.">Difficulty</th>
                                <th data-en="First blood" data-es="1.º sangre">First blood</th>
                                <th data-en="Solved" data-es="Fecha">Solved</th>
                            </tr></thead><tbody id="bxf-pp-ctf-tbody"></tbody></table></div>
                        </div>
                        <div class="bxf-pp-section">
                            <h3 class="bxf-pp-section-title" data-en="Highlights" data-es="Logros">Highlights</h3>
                            <ul class="bxf-pp-badges" id="bxf-pp-badges"></ul>
                        </div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-learn" data-tab="learn" role="tabpanel" hidden>
                        <div class="bxf-pp-section" id="bxf-pp-learn-root"></div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-terminal" data-tab="terminal" role="tabpanel" hidden>
                        <div class="bxf-pp-section" id="bxf-pp-terminal-root"></div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-social" data-tab="social" role="tabpanel" hidden>
                        <div class="bxf-pp-section" id="bxf-pp-social-root"></div>
                        <div class="bxf-pp-section" id="bxf-pp-social-friend-slot"></div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-contests" data-tab="contests" role="tabpanel" hidden>
                        <div class="bxf-pp-section" id="bxf-pp-contests-root"></div>
                    </div>
                    <div class="bxf-pp-tabpanel" id="bxf-pp-tab-stats" data-tab="stats" role="tabpanel" hidden>
                        <div class="bxf-pp-section" id="bxf-pp-stats-root"></div>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(wrap);
        wrap.addEventListener('click', (e) => {
            if (e.target === wrap) closePublicProfile();
        });
        wrap.querySelector('.bxf-pp-close').addEventListener('click', closePublicProfile);
        wrap.querySelector('.bxf-pp-card').addEventListener('click', (e) => e.stopPropagation());
        wrap.addEventListener('click', (e) => {
            const btn = e.target.closest('button.bxf-pp-add');
            if (!btn) return;
            if (btn.classList.contains('friends') || btn.classList.contains('pending') || btn.classList.contains('accept')) return;
            const pid = btn.getAttribute('data-peer-id');
            if (pid && window._socialAddFriend) window._socialAddFriend(pid, btn);
        });

        const activateTab = (tab) => {
            wrap.querySelectorAll('.bxf-pp-tab').forEach((b) => {
                const on = b.dataset.tab === tab;
                b.classList.toggle('is-active', on);
                b.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            wrap.querySelectorAll('.bxf-pp-tabpanel').forEach((panel) => {
                panel.hidden = panel.dataset.tab !== tab;
            });
        };
        wrap.querySelectorAll('.bxf-pp-tab').forEach((btn) => {
            btn.addEventListener('click', () => activateTab(btn.dataset.tab));
        });
        activateTab('overview');

        if (!lbPublicProfileEscBound) {
            lbPublicProfileEscBound = true;
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                const m = document.getElementById('bxf-public-profile');
                if (m && m.classList.contains('is-open')) closePublicProfile();
            });
        }
    };

    const getLbAvatarHtml = (url) => {
        if (url) {
            const safe = String(url).replace(/"/g, '&quot;');
            return `<img src="${safe}" alt="" class="lb-avatar-img" loading="lazy" decoding="async" referrerpolicy="no-referrer" crossorigin="anonymous" onload="window._bxfNormalizeAvatar && window._bxfNormalizeAvatar(this)" onerror="window._bxfAvatarFallback && window._bxfAvatarFallback(this)">`;
        }
        return getLbAvatarFallbackMarkup();
    };

    const getPodiumAvatarHtml = (url, rankNum) => {
        if (Number(rankNum) === 3 && url) {
            const safe = String(url).replace(/"/g, '&quot;');
            return `<img src="${safe}" alt="" class="lb-avatar-img" loading="lazy" decoding="async" referrerpolicy="no-referrer" crossorigin="anonymous" onload="window._bxfRepairPodiumAvatar && window._bxfRepairPodiumAvatar(this, 3)" onerror="window._bxfAvatarFallback && window._bxfAvatarFallback(this)">`;
        }
        return getLbAvatarHtml(url);
    };

    window._bxfGetLbAvatarHtml = getLbAvatarHtml;
    window._bxfGetPodiumAvatarHtml = getPodiumAvatarHtml;

    // Otros módulos (js/ciberruta.js) piden abrir un perfil con este evento.
    window.addEventListener('bxf-open-profile', (e) => { if (e.detail && e.detail.userId) openPublicProfileFromLb(e.detail.userId); });
    const openPublicProfileFromLb = async (userId) => {
        if (!supabase) return;
        let p = lbProfileMap.get(userId);
        if (!p) {
            const { data: prof, error } = await supabase
                .from('profiles')
                .select('id, username, points, avatar_url')
                .eq('id', userId)
                .maybeSingle();
            if (error || !prof) return;
            p = prof;
        }
        ensurePublicProfileModal();
        // js/ciberruta.js añade aquí el progreso que el usuario haya publicado en CiberRuta.
        window.dispatchEvent(new CustomEvent('bxf-profile-open', { detail: { userId: p.id, username: p.username } }));
        const modal = document.getElementById('bxf-public-profile');
        const pts = p.points || 0;
        const rankInfo = getRankInfo(pts);
        const { data: { session } } = await supabase.auth.getSession();
        const myId = session ? session.user.id : null;
        const isSelf = myId && p.id === myId;
        const lang = localStorage.getItem('lang') || 'en';

        const { data: solves } = await supabase
            .from('solves')
            .select('challenge_id, solved_at')
            .eq('user_id', p.id)
            .order('solved_at', { ascending: false });

        const { data: cRows, error: cErr } = await supabase
            .from('contest_solves')
            .select('points, solved_at')
            .eq('user_id', p.id);
        const contestPts = !cErr && cRows ? cRows.reduce((a, r) => a + (Number(r.points) || 0), 0) : 0;
        const contestSolvesN = cRows && cRows.length ? cRows.length : 0;
        const cRank = getContestRankInfo(contestPts);

        let learnRpcRaw = null;
        let publicLearnFetchError = null;
        if (!isSelf) {
            const rLearn = await supabase.rpc('get_public_learn_stats', { p_user_id: p.id });
            if (rLearn.error) {
                if (window.console && console.debug) {
                    console.debug('[bxf] get_public_learn_stats', rLearn.error);
                }
                publicLearnFetchError = (rLearn.error && (rLearn.error.message || rLearn.error.details || rLearn.error.code)) || 'rpc_error';
            } else {
                const norm = ppNormalizeLearnRpcData(rLearn.data);
                if (norm) learnRpcRaw = norm;
            }
        }
        const lv = ppBuildLearnProfileView(isSelf, learnRpcRaw, publicLearnFetchError);

        const solveList = solves || [];
        const cIds = [...new Set(solveList.map((s) => s.challenge_id))];
        const chMap = new Map();
        if (cIds.length) {
            const { data: chs } = await supabase.from('challenges').select('id, title, category, difficulty, points').in('id', cIds);
            (chs || []).forEach((c) => chMap.set(c.id, c));
        }

        const { data: fbRows } = await supabase
            .from('challenges')
            .select('id')
            .eq('first_blood_user_id', p.id);
        const fbSet = new Set((fbRows || []).map((r) => r.id));
        const fbN = fbSet.size;

        let redPts = 0;
        let bluePts = 0;
        let redN = 0;
        let blueN = 0;
        solveList.forEach((s) => {
            const c = chMap.get(s.challenge_id);
            if (!c) return;
            const team = ppTeamFromCategory(c.category);
            if (team === 'red') {
                redPts += c.points || 0;
                redN++;
            } else {
                bluePts += c.points || 0;
                blueN++;
            }
        });
        const teamDenom = redPts + bluePts || 1;

        let dominantKey = 'balanced';
        let dominantLabel = lang === 'es' ? 'Operativo equilibrado' : 'Balanced operative';
        if (redPts > bluePts * 1.15) {
            dominantKey = 'breaker';
            dominantLabel = lang === 'es' ? 'Dominante: Breaker (Red Team)' : 'Dominant: Breaker (Red Team)';
        } else if (bluePts > redPts * 1.15) {
            dominantKey = 'fixer';
            dominantLabel = lang === 'es' ? 'Dominante: Fixer (Blue Team)' : 'Dominant: Fixer (Blue Team)';
        }

        const catCount = {};
        solveList.forEach((s) => {
            const c = chMap.get(s.challenge_id);
            const cat = c ? c.category : '?';
            catCount[cat] = (catCount[cat] || 0) + 1;
        });
        const topCat = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0];

        document.getElementById('bxf-pp-title').textContent = p.username || '—';
        document.getElementById('bxf-pp-handle').textContent = `@${String(p.username || 'entity').toLowerCase()}`;

        const tierEl = document.getElementById('bxf-pp-tier');
        tierEl.textContent = rankInfo.name;
        tierEl.style.color = rankInfo.color;
        tierEl.style.borderColor = `${rankInfo.color}44`;

        const cTierEl = document.getElementById('bxf-pp-contest-tier');
        if (cTierEl) {
            cTierEl.textContent = cRank.name;
            cTierEl.style.color = cRank.color;
            cTierEl.style.borderColor = `${cRank.color}55`;
        }

        const brP = document.getElementById('bxf-pp-pill-breaker');
        const fxP = document.getElementById('bxf-pp-pill-fixer');
        if (brP) brP.style.opacity = dominantKey === 'fixer' ? '0.45' : '1';
        if (fxP) fxP.style.opacity = dominantKey === 'breaker' ? '0.45' : '1';
        const domEl = document.getElementById('bxf-pp-dominant');
        if (domEl) domEl.textContent = dominantLabel;

        document.getElementById('bxf-pp-points').innerHTML = `${pts.toLocaleString()} <span data-en="PTS" data-es="PTS">PTS</span>`;

        const flagsN = solveList.length;
        const ptsPerFlag = flagsN > 0 ? (pts / flagsN) : 0;
        const fbRate = flagsN > 0 ? (fbN / flagsN) * 100 : 0;
        const nowTs = Date.now();
        const solves7d = solveList.filter((s) => {
            const ts = new Date(s.solved_at).getTime();
            return Number.isFinite(ts) && (nowTs - ts) <= (7 * 24 * 60 * 60 * 1000);
        }).length;
        const lastSolveAgo = (() => {
            if (!solveList.length) return '—';
            const ts = new Date(solveList[0].solved_at).getTime();
            if (!Number.isFinite(ts)) return '—';
            const diffMs = Math.max(0, nowTs - ts);
            const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
            if (days <= 0) return lang === 'es' ? 'Hoy' : 'Today';
            if (days < 30) return lang === 'es' ? `Hace ${days} d` : `${days} d ago`;
            const months = Math.floor(days / 30);
            return lang === 'es' ? `Hace ${months} m` : `${months} m ago`;
        })();
        const topCatLabel = topCat ? `${topCat[0]} (${topCat[1]})` : '—';
        const avgStr = (() => {
            if (solveList.length < 2) return '—';
            const times = solveList.map((s) => new Date(s.solved_at).getTime()).sort((a, b) => a - b);
            let sum = 0;
            for (let i = 1; i < times.length; i++) sum += (times[i] - times[i - 1]);
            const hrs = sum / (times.length - 1) / 3600000;
            if (hrs < 120) return `${hrs.toFixed(1)} h`;
            return `${(hrs / 24).toFixed(1)} d`;
        })();
        const ratioExpl = lang === 'es' ? 'N/D: el ratio detallado no es público' : 'N/A: detailed ratio not public';

        let gRank = '—';
        const rankLine = document.getElementById('bxf-pp-rankline');
        if (rankLine && lbFullProfiles && lbFullProfiles.length) {
            const gi = lbFullProfiles.findIndex((x) => x.id === p.id);
            if (gi >= 0) {
                gRank = '#' + (gi + 1);
                rankLine.hidden = false;
                rankLine.textContent = lang === 'es'
                    ? `Clasificación en esta vista: ${gRank} de ${lbFullProfiles.length} entidades`
                    : `Ranking in this view: ${gRank} of ${lbFullProfiles.length} entities`;
            } else rankLine.hidden = true;
        } else if (rankLine) rankLine.hidden = true;

        const qs = document.getElementById('bxf-pp-quickstats');
        if (qs) {
            qs.innerHTML = `
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'XP total' : 'Total XP'}</span><span class="bxf-pp-qs-v">${pts.toLocaleString()}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Nivel' : 'Tier'}</span><span class="bxf-pp-qs-v" style="color:${rankInfo.color}">${rankInfo.name}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Nivel (concurs.)' : 'Contest tier'}</span><span class="bxf-pp-qs-v" style="color:${cRank.color}">${cRank.name}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'PTS (concurs.)' : 'Contest pts'}</span><span class="bxf-pp-qs-v">${contestPts.toLocaleString()}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Learn' : 'Learn'}</span><span class="bxf-pp-qs-v">${!isSelf && lv.rpcMissing ? '—' : (lv.source === 'local' ? `${lv.barPct}%` : `${lv.aggDone}/${lv.aggTot || '—'}`)}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Ranking' : 'Rank'}</span><span class="bxf-pp-qs-v">${gRank}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Flags' : 'Flags'}</span><span class="bxf-pp-qs-v">${flagsN}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'First bloods' : 'First bloods'}</span><span class="bxf-pp-qs-v">${fbN}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? '% first blood' : 'FB rate %'}</span><span class="bxf-pp-qs-v">${fbRate.toFixed(1)}%</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Pts / flag' : 'Pts / flag'}</span><span class="bxf-pp-qs-v">${ptsPerFlag.toFixed(1)}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Δ media' : 'Avg gap'}</span><span class="bxf-pp-qs-v">${avgStr}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Último solve' : 'Last solve'}</span><span class="bxf-pp-qs-v">${lastSolveAgo}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Solves 7d' : 'Solves 7d'}</span><span class="bxf-pp-qs-v">${solves7d}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Top categoría' : 'Top category'}</span><span class="bxf-pp-qs-v">${topCatLabel}</span></div>
                <div class="bxf-pp-qs-item"><span class="bxf-pp-qs-k">${lang === 'es' ? 'Ratio' : 'Ratio'}</span><span class="bxf-pp-qs-v" title="${ratioExpl.replace(/"/g, '&quot;')}">${lang === 'es' ? 'N/D' : 'N/A'}</span></div>`;
        }

        const fill = document.getElementById('bxf-pp-progress-fill');
        const meta = document.getElementById('bxf-pp-progress-meta');
        const bar = document.getElementById('bxf-pp-progress-bar');
        if (fill && meta && bar) {
            const pct = Math.round(rankInfo.progress);
            fill.style.width = `${pct}%`;
            fill.style.background = `linear-gradient(90deg, ${rankInfo.color}, #d4c4f5)`;
            bar.setAttribute('aria-valuenow', String(pct));
            if (rankInfo.next) {
                const need = Math.max(0, rankInfo.next.min - pts);
                meta.textContent = lang === 'es'
                    ? `Faltan ${need.toLocaleString()} pts para ${rankInfo.next.name}`
                    : `${need.toLocaleString()} pts to reach ${rankInfo.next.name}`;
            } else {
                meta.textContent = lang === 'es' ? 'Rango máximo en la escala actual.' : 'Maximum tier on the current scale.';
            }
        }

        const cFill = document.getElementById('bxf-pp-contest-fill');
        const cMeta = document.getElementById('bxf-pp-contest-meta');
        const cBar = document.getElementById('bxf-pp-contest-bar');
        const cInline = document.getElementById('bxf-pp-contest-inline');
        if (cFill && cMeta && cBar) {
            const pctC = Math.round(cRank.progress);
            cFill.style.width = `${pctC}%`;
            cFill.style.background = `linear-gradient(90deg, ${cRank.color}, #a78bfa)`;
            cBar.setAttribute('aria-valuenow', String(pctC));
            if (cRank.next) {
                const needC = Math.max(0, cRank.next.min - contestPts);
                cMeta.textContent = lang === 'es'
                    ? `Faltan ${needC.toLocaleString()} pts de concurso para ${cRank.next.name}`
                    : `${needC.toLocaleString()} contest pts to ${cRank.next.name}`;
            } else {
                cMeta.textContent = lang === 'es' ? 'Rango de concurso máximo en la escala actual.' : 'Maximum contest tier on the current scale.';
            }
        }
        if (cInline) {
            cInline.textContent = lang === 'es'
                ? `${contestPts.toLocaleString()} pts en concursos · ${contestSolvesN} reto(s) resuelto(s) · rango ${cRank.name}`
                : `${contestPts.toLocaleString()} contest pts · ${contestSolvesN} challenge(s) · tier ${cRank.name}`;
        }

        const lFill = document.getElementById('bxf-pp-learn-fill');
        const lMeta = document.getElementById('bxf-pp-learn-meta');
        const lBar = document.getElementById('bxf-pp-learn-bar');
        const lInline = document.getElementById('bxf-pp-learn-inline');
        if (lFill && lMeta && lBar && lInline) {
            if (!isSelf && lv.rpcMissing) {
                lFill.style.width = '0%';
                lBar.setAttribute('aria-valuenow', '0');
                lInline.textContent = lang === 'es'
                    ? 'Vista pública: aquí el sitio no puede leer el progreso «en este navegador» de otra sesión. Haz falta resumen v2 (servidor). Si tú con otra cuenta ves tu perfil, /learn solo ha guardado localmente: otro dispositivo o amigo no lo ve; la API pública debe poder cargarlo.'
                    : 'Public view: this page cannot read another person’s in-browser 32+50 data. A server-side v2 summary is required. /learn progress is stored in this device’s storage until synced to the platform: other accounts and visitors only see v2 in Supabase.';
                lMeta.textContent = (() => {
                    if (lv.publicRpcError) {
                        const u = ppLearnPublicErrorUserText(lv.publicRpcError, lang) || String(lv.publicRpcError);
                        const extra = lang === 'es'
                            ? ' Con el RPC activo, si aún marcas 0/82, no hay filas aún en learn_progress_v2 para este usuario aunque /learn muestre cifras en el navegador.'
                            : ' If the RPC works but shows 0/82, learn_progress_v2 is still empty for this user even when /learn shows local completion.';
                        return u + extra;
                    }
                    return lang === 'es'
                        ? 'Falta respuesta o datos del resumen v2. Despliega en Supabase get_public_learn_stats y, si aplica, apunta learn_progress_v2. Las cifras 32+50 de /learn son solo de este dispositivo.'
                        : 'v2 public summary is unavailable (no data or not configured). Install get_public_learn_stats and (when applicable) learn_progress_v2. /learn 32+50 stays per-device in local storage.';
                })();
            } else {
                lFill.style.width = `${lv.barPct}%`;
                lFill.style.background = 'linear-gradient(90deg, #f472b6, #5eead4)';
                lBar.setAttribute('aria-valuenow', String(lv.barPct));
                lInline.textContent = lv.source === 'local'
                    ? (lang === 'es'
                        ? `${lv.aggDone} de ${lv.aggTot} en este navegador (suma pistas Linux + Bash): Linux ${lv.lx}/${lv.lTot} · Bash ${lv.ba}/${lv.bTot}`
                        : `${lv.aggDone} of ${lv.aggTot} in this browser (Linux + Bash tracks): Linux ${lv.lx}/${lv.lTot} · Bash ${lv.ba}/${lv.bTot}`)
                    : (lang === 'es'
                        ? `${lv.aggDone} de ${lv.aggTot} labs Learn (catálogo) · Linux ${lv.lx}/${lv.lTot} · Bash ${lv.ba}/${lv.bTot}`
                        : `${lv.aggDone} of ${lv.aggTot} Learn labs (catalog) · Linux ${lv.lx}/${lv.lTot} · Bash ${lv.ba}/${lv.bTot}`);
                lMeta.textContent = (() => {
                    if (lv.source === 'local') {
                        return lang === 'es' ? `Progreso: ${lv.barPct}%` : `Progress: ${lv.barPct}%`;
                    }
                    if (lv.aggTot <= 0) {
                        return lang === 'es' ? 'Sin retos Learn publicados en el catálogo (v2).' : 'No published learn labs in the (v2) catalog.';
                    }
                    if (lv.aggDone >= lv.aggTot) {
                        return lang === 'es' ? 'Catálogo Learn (v2) completado en servidor.' : 'Server Learn catalog (v2) complete.';
                    }
                    const need = Math.max(0, lv.aggTot - lv.aggDone);
                    return lang === 'es' ? `Faltan ${need} lab(s) del catálogo publicado` : `${need} published lab(s) to go`;
                })();
            }
        }

        let dnaTitle = lang === 'es' ? 'Operador híbrido' : 'Hybrid operator';
        if (dominantKey === 'breaker') {
            dnaTitle = (topCat && topCat[0] === 'Web')
                ? (lang === 'es' ? 'Especialista Web ofensivo' : 'Offensive Web specialist')
                : (lang === 'es' ? 'Exploitador agresivo' : 'Aggressive exploiter');
        } else if (dominantKey === 'fixer') {
            dnaTitle = lang === 'es' ? 'Analista forense / Blue' : 'Forensic / Blue analyst';
        }
        const dnaStyleEl = document.getElementById('bxf-pp-dna-style');
        const dnaDescEl = document.getElementById('bxf-pp-dna-desc');
        if (dnaStyleEl) dnaStyleEl.textContent = dnaTitle;
        if (dnaDescEl) {
            const tc = topCat ? topCat[0] : '—';
            dnaDescEl.textContent = lang === 'es'
                ? `Enfoque frecuente: ${tc}. Crédito Red ${Math.round((redPts / teamDenom) * 100)}% · Blue ${Math.round((bluePts / teamDenom) * 100)}%. Fortaleza: volumen en ${tc}. Siguiente paso: ampliar categorías débiles.`
                : `Frequent focus: ${tc}. Red credit ${Math.round((redPts / teamDenom) * 100)}% · Blue ${Math.round((bluePts / teamDenom) * 100)}%. Strength: depth in ${tc}. Next: diversify weak categories.`;
        }

        const hm = document.getElementById('bxf-pp-heatmap');
        if (hm) {
            const h0 = ppHash32(p.id);
            const cells = [];
            for (let i = 0; i < 49; i++) {
                const v = (((h0 >> (i % 11)) + i * 17) & 255) / 255;
                const level = Math.min(4, Math.floor(v * 5));
                cells.push(`<span class="bxf-pp-hm-cell l${level}"></span>`);
            }
            hm.innerHTML = cells.join('');
        }

        const nextEl = document.getElementById('bxf-pp-next');
        if (nextEl) {
            nextEl.innerHTML = lang === 'es'
                ? '<li><a href="/ctf.html">CTF Hub</a> — todos los retos unificados con filtros por categoría y dificultad.</li><li><a href="/learn.html">Learn</a> — Linux, Bash y más.</li><li><a href="/terminal.html">BXF Terminal</a> — práctica de shell.</li>'
                : '<li><a href="/ctf.html">CTF Hub</a> — all challenges unified with category and difficulty filters.</li><li><a href="/learn.html">Learn</a> — Linux, Bash, and more.</li><li><a href="/terminal.html">BXF Terminal</a> — shell practice.</li>';
        }

        const note = document.getElementById('bxf-pp-note');
        if (note) {
            note.innerHTML = lang === 'es'
                ? 'Los <strong>puntos</strong> vienen de flags válidas. <strong>Breaker / Fixer</strong> reparte el crédito de CTF por categoría. <strong>Learn (v2)</strong> se puede mostrar de forma pública (catálogo en servidor) en perfiles; el desglose fino en 32+50 pistas de tu <strong>cuenta</strong> sigue siendo local a este navegador.'
                : 'Valid <strong>flags</strong> earn points. <strong>Breaker / Fixer</strong> splits CTF by category. <strong>Learn (v2)</strong> can be shown as public (server catalog) on profiles, while the detailed 32+50 local-track view stays in <strong>this</strong> browser.';
        }

        document.getElementById('bxf-pp-avatar').innerHTML = getLbAvatarHtml(p.avatar_url);

        const tb = document.getElementById('bxf-pp-ctf-tbody');
        if (tb) {
            tb.innerHTML = '';
            const slice = solveList.slice(0, 100);
            if (!slice.length) {
                tb.innerHTML = `<tr><td colspan="5" class="bxf-pp-muted">${lang === 'es' ? 'Sin resoluciones registradas.' : 'No solves on record.'}</td></tr>`;
            } else {
                slice.forEach((s) => {
                    const c = chMap.get(s.challenge_id);
                    const tr = document.createElement('tr');
                    const fbCell = fbSet.has(s.challenge_id)
                        ? (lang === 'es' ? 'Sí' : 'Yes')
                        : '—';
                    tr.innerHTML = `<td>${c ? escapeHtml(c.title) : escapeHtml(s.challenge_id)}</td><td>${c ? escapeHtml(c.category) : '—'}</td><td>${c ? escapeHtml(c.difficulty) : '—'}</td><td class="bxf-pp-fb-cell">${fbCell}</td><td>${String(s.solved_at || '').slice(0, 10)}</td>`;
                    tb.appendChild(tr);
                });
            }
        }

        const badgeEl = document.getElementById('bxf-pp-badges');
        if (badgeEl) {
            const badges = [];
            if (flagsN >= 1) badges.push(`<li class="bxf-pp-badge"><span class="bxf-pp-badge-r r-common">${lang === 'es' ? 'Común' : 'Common'}</span> ${lang === 'es' ? 'Primera flag' : 'First flag'}</li>`);
            if (fbN >= 1) badges.push(`<li class="bxf-pp-badge"><span class="bxf-pp-badge-r r-epic">${lang === 'es' ? 'Épica' : 'Epic'}</span> ${lang === 'es' ? `First blood ×${fbN}` : `First blood ×${fbN}`}</li>`);
            if (flagsN >= 5) badges.push(`<li class="bxf-pp-badge"><span class="bxf-pp-badge-r r-rare">${lang === 'es' ? 'Rara' : 'Rare'}</span> ${lang === 'es' ? 'Racha de resoluciones' : 'Solve streak'}</li>`);
            const insane = solveList.some((s) => {
                const c = chMap.get(s.challenge_id);
                return c && String(c.difficulty).toLowerCase() === 'insane';
            });
            if (insane) badges.push(`<li class="bxf-pp-badge"><span class="bxf-pp-badge-r r-legendary">${lang === 'es' ? 'Legendaria' : 'Legendary'}</span> ${lang === 'es' ? 'Reto Insane completado' : 'Insane challenge cleared'}</li>`);
            badgeEl.innerHTML = badges.length ? badges.join('') : `<li class="bxf-pp-muted">${lang === 'es' ? 'Sin insignias aún.' : 'No badges yet.'}</li>`;
        }

        const learnRoot = document.getElementById('bxf-pp-learn-root');
        if (learnRoot) {
            if (!isSelf && lv.rpcMissing) {
                const errP = lv.publicRpcError
                    ? `<p class="bxf-pp-muted" style="font-size:0.7rem;opacity:0.85;margin-top:10px;word-break:break-word;">${escapeHtml(ppLearnPublicErrorUserText(lv.publicRpcError, lang) || String(lv.publicRpcError))}</p>`
                    : '';
                learnRoot.innerHTML = `<h3 class="bxf-pp-section-title" data-en="Learn tracks" data-es="Rutas Learn">Rutas Learn</h3>
                    <p class="bxf-pp-muted">${lang === 'es' ? 'Esto es <strong>otro visitante o otra sesión</strong> viendo el perfil: <strong>no se puede leer</strong> el progreso que tú ves en <strong>“en este navegador”</strong> (localStorage; solo tú, solo este dispositivo). Los demás ven solo el resumen <strong>Learn v2 en Supabase</strong> (get_public_learn_stats + filas en learn_progress_v2). Mientras falle o no haya dato, aquí no se repiten las cifras de /learn aunque en tu propia ventana sí aparezcan.' : 'Someone else (or you from <strong>another account/browser</strong>) is viewing this profile: the site <strong>cannot</strong> read the “in this browser” 32+50 data stored in <strong>localStorage</strong> on <em>your</em> device. They only see the <strong>server-side v2</strong> snapshot (get_public_learn_stats / learn_progress_v2), which may be empty or missing until the RPC is deployed and v2 is populated — so the same N/82 you see in /learn on your device may not show here for them yet.'}</p>
                    <p class="bxf-pp-muted" style="font-size:0.78rem;margin-top:8px;">${lang === 'es' ? 'Practica y marca lecciones en ' : 'Practice and track lessons in '}<a href="/learn.html">/learn</a> ${lang === 'es' ? '(esos datos viven en el navegador de cada uno).' : '(data stays per device until synced to the platform).'}</p>${errP}`;
            } else if (isSelf) {
                const { lx, ba } = ppCountLearnDone();
                const pL = Math.min(100, Math.round((lx / PP_LEARN_TOTAL_LINUX) * 100));
                const pB = Math.min(100, Math.round((ba / PP_LEARN_TOTAL_BASH) * 100));
                learnRoot.innerHTML = `
                    <h3 class="bxf-pp-section-title" data-en="Learn tracks" data-es="Rutas Learn">Learn tracks</h3>
                    <div class="bxf-pp-learn-row"><span>Linux</span><div class="bxf-pp-mini-track"><div style="width:${pL}%"></div></div><span>${pL}% (${lx}/${PP_LEARN_TOTAL_LINUX})</span></div>
                    <div class="bxf-pp-learn-row"><span>Bash</span><div class="bxf-pp-mini-track"><div style="width:${pB}%"></div></div><span>${pB}% (${ba}/${PP_LEARN_TOTAL_BASH})</span></div>
                    <p class="bxf-pp-muted" style="margin-top:12px;font-size:0.78rem;">${lang === 'es' ? 'El progreso detallado se guarda en este navegador (rutas 32+50).' : 'Detailed progress is stored in this browser (32+50 paths).'}</p>
                    <p class="bxf-pp-skills"><strong>${lang === 'es' ? 'Skills' : 'Skills'}:</strong> ${lang === 'es' ? 'Deriva de lecciones completadas (local).' : 'Derived from completed lessons (local).'}</p>`;
            } else {
                const lRow = lv.lTot > 0
                    ? `${lv.pL}% (${lv.lx}/${lv.lTot})`
                    : (lang === 'es' ? 'N/D' : 'N/A');
                const bRow = lv.bTot > 0
                    ? `${lv.pB}% (${lv.ba}/${lv.bTot})`
                    : (lang === 'es' ? 'N/D' : 'N/A');
                learnRoot.innerHTML = `
                    <h3 class="bxf-pp-section-title" data-en="Learn tracks" data-es="Rutas Learn">Rutas Learn</h3>
                    <p class="bxf-pp-muted" style="font-size:0.78rem;margin:0 0 10px;">${lang === 'es' ? 'Labs publicados (v2) — visible para todos' : 'Published labs (v2) — public to everyone'}</p>
                    <div class="bxf-pp-learn-row"><span>Linux</span><div class="bxf-pp-mini-track"><div style="width:${Math.min(100, lv.pL)}%"></div></div><span>${lRow}</span></div>
                    <div class="bxf-pp-learn-row"><span>Bash</span><div class="bxf-pp-mini-track"><div style="width:${Math.min(100, lv.pB)}%"></div></div><span>${bRow}</span></div>
                    <p class="bxf-pp-muted" style="margin-top:12px;font-size:0.75rem;">${lang === 'es' ? 'Resumen: ' : 'Summary: '}${lv.aggDone}/${lv.aggTot} ${lang === 'es' ? 'del catálogo' : 'of catalog'}</p>`;
            }
        }

        const termRoot = document.getElementById('bxf-pp-terminal-root');
        if (termRoot) {
            const terminalOsTip =
                lang === 'es'
                    ? 'Recomendamos usar tu propio sistema operativo (p. ej. Linux en una VM o dual boot) para practicar de verdad. La terminal del navegador es un sandbox limitado.'
                    : 'We recommend using your own operating system (e.g. Linux in a VM or dual boot) for real practice. The in-browser terminal is a limited sandbox.';
            const osTipBlock = `<p class="bxf-pp-muted bxf-pp-terminal-os-tip" style="font-size:0.74rem;line-height:1.45;margin-bottom:12px;padding:10px 12px;border-radius:8px;border:1px solid rgba(137,220,235,0.22);background:rgba(137,220,235,0.06);">${escapeHtml(terminalOsTip)}</p>`;
            if (isSelf) {
                const hist = ppTerminalHistoryPreview();
                const lines = hist.length
                    ? `<ul class="bxf-pp-cmd-list">${hist.map((c) => `<li><code>${escapeHtml(String(c).slice(0, 120))}</code></li>`).join('')}</ul>`
                    : `<p class="bxf-pp-muted">${lang === 'es' ? 'Sin historial en este dispositivo.' : 'No history on this device.'}</p>`;
                termRoot.innerHTML = `
                    ${osTipBlock}
                    <h3 class="bxf-pp-section-title" data-en="Command history" data-es="Historial de comandos">Command history</h3>
                    ${lines}
                    <p class="bxf-pp-muted" style="font-size:0.78rem;">${lang === 'es' ? 'Alias y dotfiles: próximamente en tu cuenta.' : 'Aliases & dotfiles: coming to your account settings.'}</p>`;
            } else {
                termRoot.innerHTML = `${osTipBlock}<p class="bxf-pp-muted">${lang === 'es' ? 'El historial de terminal es privado.' : 'Terminal history is private.'}</p>`;
            }
        }

        const socRoot = document.getElementById('bxf-pp-social-root');
        if (socRoot) {
            const feed = solveList.slice(0, 6).map((s) => {
                const c = chMap.get(s.challenge_id);
                const name = c ? c.title : s.challenge_id;
                return `<li>${lang === 'es' ? 'Resolvió' : 'Solved'} <strong>${escapeHtml(name)}</strong> · ${String(s.solved_at || '').slice(0, 10)}</li>`;
            }).join('');
            socRoot.innerHTML = `
                <h3 class="bxf-pp-section-title" data-en="Recent activity" data-es="Actividad reciente">Recent activity</h3>
                ${feed ? `<ul class="bxf-pp-feed">${feed}</ul>` : `<p class="bxf-pp-muted">${lang === 'es' ? 'Sin actividad reciente.' : 'No recent activity.'}</p>`}
                <p class="bxf-pp-muted" style="font-size:0.78rem;margin-top:10px;">${lang === 'es' ? 'Equipos y amigos: usa el widget social.' : 'Teams & friends: use the social widget.'}</p>`;
        }
        const friendSlot = document.getElementById('bxf-pp-social-friend-slot');
        if (friendSlot) {
            if (!isSelf && myId) {
                let peerAdmin = false;
                try {
                    const { data: adm } = await supabase.rpc('is_user_admin', { p_uid: p.id });
                    peerAdmin = !!adm;
                } catch (_) {
                    peerAdmin = false;
                }
                const isFriend = window._socialIsFriend && window._socialIsFriend(p.id);
                const canDm =
                    (window._socialOpenChat && isFriend) ||
                    (_bxfIsAdmin && peerAdmin && window._socialOpenChat);
                const parts = [];
                if (canDm) {
                    const msgEs = 'Enviar mensaje';
                    const msgEn = 'Send message';
                    parts.push(
                        `<button type="button" class="bxf-pp-msg-btn" data-bxf-open-chat="${escapeHtml(p.id)}" title="${lang === 'es' ? msgEs : msgEn}" aria-label="${lang === 'es' ? msgEs : msgEn}">✉</button>`
                    );
                }
                if (!isFriend && window._socialAddFriend) {
                    parts.push(
                        `<button type="button" class="bxf-pp-add bxf-pp-add--wide" data-peer-id="${escapeHtml(p.id)}" data-en="+ Add friend" data-es="+ Añadir amigo">+ Add friend</button>`
                    );
                }
                parts.push(
                    `<button type="button" class="bxf-pp-report-btn" data-bxf-report-user="${escapeHtml(p.id)}" data-bxf-report-username="${escapeHtml(p.username || '')}" data-en="Report user" data-es="Reportar usuario">Reportar</button>`
                );
                friendSlot.innerHTML = parts.join(' ');
                friendSlot.querySelectorAll('[data-bxf-open-chat]').forEach((b) => {
                    b.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const pid = b.getAttribute('data-bxf-open-chat');
                        if (pid && window._socialOpenChat) window._socialOpenChat(pid);
                        closePublicProfile();
                    });
                });
                friendSlot.querySelectorAll('[data-bxf-report-user]').forEach((b) => {
                    b.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const pid = b.getAttribute('data-bxf-report-user');
                        const un = b.getAttribute('data-bxf-report-username') || '';
                        if (pid) openReportUserModal(pid, un);
                    });
                });
            } else {
                friendSlot.innerHTML = '';
            }
        }

        const contestsRoot = document.getElementById('bxf-pp-contests-root');
        if (contestsRoot) {
            const cPct = Math.round(cRank.progress);
            const cNeedNext = cRank.next ? Math.max(0, cRank.next.min - contestPts) : 0;
            const nextMsg = cRank.next
                ? (lang === 'es'
                    ? `Faltan ${cNeedNext.toLocaleString()} pts de concurso para ${cRank.next.name}.`
                    : `${cNeedNext.toLocaleString()} more contest pts to ${cRank.next.name}.`)
                : (lang === 'es' ? 'Has alcanzado el rango de concurso más alto (escala actual).' : 'You have reached the top contest rank (current scale).');
            contestsRoot.innerHTML = `
                <h3 class="bxf-pp-section-title" data-en="Contest progress" data-es="Progreso de concursos">Progreso de concursos</h3>
                <p class="bxf-pp-contest-inline" style="margin:0 0 12px;">${lang === 'es'
                    ? `Puntos de concurso: <strong>${contestPts.toLocaleString()}</strong> · Retos: <strong>${contestSolvesN}</strong> · Rango: <strong style="color:${cRank.color}">${cRank.name}</strong>`
                    : `Contest points: <strong>${contestPts.toLocaleString()}</strong> · Solved: <strong>${contestSolvesN}</strong> · Tier: <strong style="color:${cRank.color}">${cRank.name}</strong>`}</p>
                <div class="bxf-pp-progress-wrap" style="max-width:100%;">
                    <div class="bxf-pp-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${cPct}">
                        <div class="bxf-pp-progress-fill" style="width:${cPct}%;background:linear-gradient(90deg,${cRank.color},#a78bfa);"></div>
                    </div>
                    <p class="bxf-pp-progress-meta" style="margin-top:8px;">${nextMsg}</p>
                </div>
                <div class="bxf-pp-contest-cta">
                    <a href="/contests.html" class="bxf-pp-contest-hublink">${lang === 'es' ? 'Abrir hub de concursos' : 'Open contest hub'}</a>
                </div>
                <p class="bxf-pp-note" style="font-size:0.78rem; margin-top:10px; opacity:0.9;">${lang === 'es'
                    ? 'El rango de concurso depende de los flags enviados en misiones de concurso (no de los CTF generales).'
                    : 'Contest rank is based on points from contest challenges, separate from main CTF points.'}</p>`;
        }

        const statsRoot = document.getElementById('bxf-pp-stats-root');
        if (statsRoot) {
            const cPct2 = Math.round(cRank.progress);
            const learnCard = (() => {
                if (!isSelf && lv.rpcMissing) {
                    const errE = lv.publicRpcError
                        ? `<p class="bxf-pp-muted" style="font-size:0.7rem;opacity:0.85;word-break:break-word;">${escapeHtml(ppLearnPublicErrorUserText(lv.publicRpcError, lang) || String(lv.publicRpcError))}</p>`
                        : '';
                    return `<div class="bxf-pp-contest-card">
                        <h4 class="bxf-pp-contest-card__h">Learn</h4>
                        <p class="bxf-pp-muted" style="font-size:0.8rem;">${lang === 'es' ? 'Otra sesión: no se ve el progreso de “en este navegador”. Falta carga pública v2 o el resumen aún no existe en el servidor. LocalStorage no viaja a otros dispositivos ni a otra cuenta.' : 'This session cannot show another device’s in-browser 32+50 data. A public v2 response is required. localStorage is not shared across users or devices.'}</p>
                        ${errE}
                    </div>`;
                }
                const lpct = Math.min(100, Math.round(lv.barPct));
                if (isSelf) {
                    return `<div class="bxf-pp-contest-card">
                        <h4 class="bxf-pp-contest-card__h">Learn</h4>
                        <p class="bxf-pp-contest-card__p">${lang === 'es' ? 'Navegador' : 'Browser'} · <span class="bxf-pp-qs-v"><strong>${lpct}%</strong></span> — Linux <strong>${lv.lx}</strong>/${lv.lTot} · Bash <strong>${lv.ba}</strong>/${lv.bTot}</p>
                        <div class="bxf-pp-progress-track" style="max-width:420px; margin:10px 0 6px" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${lpct}"><div class="bxf-pp-progress-fill" style="width:${lpct}%; background: linear-gradient(90deg,#f472b6,#5eead4);"></div></div>
                    </div>`;
                }
                return `<div class="bxf-pp-contest-card">
                    <h4 class="bxf-pp-contest-card__h">Learn</h4>
                    <p class="bxf-pp-contest-card__p"><span class="bxf-pp-qs-v"><strong>${lv.aggDone}</strong>/${lv.aggTot || '0'}</span> ${lang === 'es' ? 'labs (v2) ·' : 'labs (v2) ·'} Linux <strong>${lv.lx}</strong>/${lv.lTot} · Bash <strong>${lv.ba}</strong>/${lv.bTot}</p>
                    <div class="bxf-pp-progress-track" style="max-width:420px; margin:10px 0 6px" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${lpct}"><div class="bxf-pp-progress-fill" style="width:${lpct}%; background: linear-gradient(90deg,#f472b6,#5eead4);"></div></div>
                </div>`;
            })();
            statsRoot.innerHTML = `${learnCard}
                <div class="bxf-pp-contest-card">
                    <h4 class="bxf-pp-contest-card__h">${lang === 'es' ? 'Concursos' : 'Contests'}</h4>
                    <p class="bxf-pp-contest-card__p">${lang === 'es' ? 'Puntos' : 'Points'}: <span class="bxf-pp-qs-v">${contestPts.toLocaleString()}</span> · ${lang === 'es' ? 'Rango' : 'Tier'}: <span style="color:${cRank.color};font-weight:700;">${cRank.name}</span> · ${lang === 'es' ? 'Resoluciones' : 'Solves'}: <span class="bxf-pp-qs-v">${contestSolvesN}</span></p>
                    <div class="bxf-pp-progress-track" style="max-width:420px; margin:10px 0 6px" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${cPct2}"><div class="bxf-pp-progress-fill" style="width:${cPct2}%; background: linear-gradient(90deg,${cRank.color},#a78bfa);"></div></div>
                    <p class="bxf-pp-muted" style="font-size:0.75rem; margin:0;">${cRank.next
                ? (lang === 'es'
                    ? `Siguiente: ${cRank.next.name} (faltan ${Math.max(0, cRank.next.min - contestPts).toLocaleString()} pts de concurso).`
                    : `Next: ${cRank.next.name} (${Math.max(0, cRank.next.min - contestPts).toLocaleString()} contest pts).`)
                : (lang === 'es' ? 'Máximo rango de concurso (escala actual).' : 'Top contest rank (current scale).')}</p>
                </div>
                <div class="bxf-pp-teamgrid">
                    <div class="bxf-pp-teamcol bxf-pp-teamcol--red">
                        <h4>Breaker · Red</h4>
                        <p class="bxf-pp-big">${redN} ${lang === 'es' ? 'retos' : 'solves'}</p>
                        <p>${lang === 'es' ? 'Puntos' : 'Points'}: ${redPts.toLocaleString()} (${Math.round((redPts / teamDenom) * 100)}%)</p>
                    </div>
                    <div class="bxf-pp-teamcol bxf-pp-teamcol--blue">
                        <h4>Fixer · Blue</h4>
                        <p class="bxf-pp-big">${blueN} ${lang === 'es' ? 'retos' : 'solves'}</p>
                        <p>${lang === 'es' ? 'Puntos' : 'Points'}: ${bluePts.toLocaleString()} (${Math.round((bluePts / teamDenom) * 100)}%)</p>
                    </div>
                </div>
                <p class="bxf-pp-muted" style="margin-top:14px;font-size:0.8rem;">${lang === 'es' ? 'Categorías: Web/Pwn/Crypto/OSINT → Red; Forensics/Rev/Hardware/Misc → Blue.' : 'Categories: Web/Pwn/Crypto/OSINT → Red; Forensics/Rev/Hardware/Misc → Blue.'}</p>`;
        }

        modal
            .querySelectorAll(
                '.bxf-pp-section-title[data-en][data-es], .bxf-pp-tab[data-en][data-es], #bxf-pp-heatmap-legend[data-en][data-es], .bxf-pp-table th[data-en][data-es], #bxf-pp-contests-root .bxf-pp-section-title[data-en][data-es]'
            )
            .forEach((el) => {
                if (el.getAttribute(`data-${lang}`)) el.textContent = el.getAttribute(`data-${lang}`);
            });
        friendSlot && friendSlot.querySelectorAll('[data-en][data-es]').forEach((el) => {
            if (el.getAttribute('data-bxf-skip-i18n')) return;
            if (el.getAttribute(`data-${lang}`)) el.textContent = el.getAttribute(`data-${lang}`);
        });
        if (window._socialSyncLeaderboard) window._socialSyncLeaderboard();

        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
    };

    const paintLbMeta = (profiles, myId) => {
        const lang = localStorage.getItem('lang') || 'en';
        const riv = document.getElementById('lb-rivalry');
        const rivBody = document.getElementById('lb-rivalry-body');
        const nr = document.getElementById('lb-next-rank');
        const nrBody = document.getElementById('lb-next-rank-body');
        if (!riv || !rivBody || !nr || !nrBody) return;

        if (!myId || !profiles.length) {
            riv.hidden = true;
            nr.hidden = true;
            return;
        }

        const ix = profiles.findIndex((x) => x.id === myId);
        if (ix < 0) {
            riv.hidden = true;
            nr.hidden = true;
            return;
        }

        const me = profiles[ix];
        const above = ix > 0 ? profiles[ix - 1] : null;
        const below = ix < profiles.length - 1 ? profiles[ix + 1] : null;
        const gapUp = above ? Math.max(0, (above.points || 0) - (me.points || 0)) : 0;
        const gapDown = below ? Math.max(0, (me.points || 0) - (below.points || 0)) : 0;

        riv.hidden = false;
        rivBody.innerHTML = `
            <span class="lb-tag">#${ix + 1}</span>
            ${above ? `<span>${lang === 'es' ? 'Arriba' : 'Above'}: <strong>${escapeHtml(above.username)}</strong> (+${gapUp.toLocaleString()} PTS)</span>` : `<span>${lang === 'es' ? 'Cima del grid' : 'Top of grid'}</span>`}
            ${below ? `<span>${lang === 'es' ? 'Debajo' : 'Below'}: <strong>${escapeHtml(below.username)}</strong> (${gapDown.toLocaleString()} PTS ahead)</span>` : `<span>${lang === 'es' ? 'Último en esta vista' : 'Last in this view'}</span>`}
        `;

        const rki = getRankInfo(me.points || 0);
        nr.hidden = false;
        if (rki.next) {
            const need = Math.max(0, rki.next.min - (me.points || 0));
            nrBody.innerHTML = `
                <div style="font-size:0.78rem;color:rgba(205,208,214,0.9);margin-bottom:6px;">${lang === 'es' ? 'Siguiente' : 'Next'}: <strong style="color:${rki.next.color || '#cba6f7'}">${rki.next.name}</strong> — ${lang === 'es' ? 'faltan' : 'need'} <strong>${need.toLocaleString()}</strong> PTS</div>
                <div class="lb-next-rank__bar"><div class="lb-next-rank__fill" style="width:${Math.min(100, rki.progress)}%;background:linear-gradient(90deg,${rki.color},#d4c4f5);"></div></div>`;
        } else {
            nrBody.innerHTML = `<p style="margin:0;font-size:0.78rem;">${lang === 'es' ? 'Rango máximo en la escala actual.' : 'Maximum tier on the current scale.'}</p>`;
        }
    };

    const paintLearnLeaderboardPanel = () => {
        const ctf = document.getElementById('lb-ctf-stack');
        const learn = document.getElementById('lb-learn-dashboard');
        const clans = document.getElementById('lb-clans-dashboard');
        if (ctf) ctf.hidden = true;
        if (clans) clans.hidden = true;
        if (!learn) return;
        learn.hidden = false;
        const root = document.getElementById('lb-learn-bars-root');
        if (!root) return;
        const { lx, ba } = ppCountLearnDone();
        const pL = Math.min(100, Math.round((lx / PP_LEARN_TOTAL_LINUX) * 100));
        const pB = Math.min(100, Math.round((ba / PP_LEARN_TOTAL_BASH) * 100));
        const lang = localStorage.getItem('lang') || 'en';
        root.innerHTML = `
            <div class="lb-learn-row"><span>Linux</span><div class="lb-mini-track"><div style="width:${pL}%"></div></div><span>${pL}% (${lx}/${PP_LEARN_TOTAL_LINUX})</span></div>
            <div class="lb-learn-row"><span>Bash</span><div class="lb-mini-track"><div style="width:${pB}%"></div></div><span>${pB}% (${ba}/${PP_LEARN_TOTAL_BASH})</span></div>
            <p style="margin-top:14px;font-size:0.72rem;opacity:0.75;">${lang === 'es' ? 'Vista detallada local. En perfiles, el progreso v2 (servidor) es público.' : 'Local detailed view. Profile modals also show public server (v2) learn progress for every user.'}</p>`;
    };

    const paintClansLeaderboardPanel = async () => {
        const ctf = document.getElementById('lb-ctf-stack');
        const learn = document.getElementById('lb-learn-dashboard');
        const clans = document.getElementById('lb-clans-dashboard');
        if (ctf) ctf.hidden = true;
        if (learn) learn.hidden = true;
        if (!clans) return;
        clans.hidden = false;
        const root = document.getElementById('lb-clans-root');
        if (!root || !supabase) return;

        const lang = localStorage.getItem('lang') || 'en';
        const sidParsed = lbSeasonActive === '-1' ? -1 : parseInt(lbSeasonActive, 10);
        const sidParam = Number.isFinite(sidParsed) ? sidParsed : -1;
        const seasonLabel = sidParam === -1
            ? (lang === 'es' ? 'Global (todas las temporadas)' : 'Global (all seasons)')
            : `${lang === 'es' ? 'Temporada' : 'Season'} ${sidParam}`;
        root.innerHTML = `<p class="lb-clans-muted">${lang === 'es' ? 'Cargando escuadras…' : 'Loading squads…'}</p>`;

        const callTeamsRpc = async (fn, args = {}) => {
            const withSeason = { ...args, p_season_id: sidParam };
            const first = await supabase.rpc(fn, withSeason);
            const msg = String((first && first.error && first.error.message) || '').toLowerCase();
            if (first.error && (msg.includes('p_season_id') || msg.includes('function') || msg.includes('does not exist'))) {
                return supabase.rpc(fn, args);
            }
            return first;
        };

        const { data: rows, error } = await callTeamsRpc('get_team_leaderboard');
        const { data: myT } = await callTeamsRpc('get_my_team');
        const { data: pending } = await callTeamsRpc('get_pending_team_invites');

        if (error) {
            root.innerHTML = `<div class="lb-clans-error"><p>${lang === 'es' ? 'Ejecuta la migración SQL en Supabase (scratch/bxf_notifications_teams_migration.sql y scratch/teams_competitions_season_migration.sql) para activar escuadras por competición.' : 'Run SQL migrations in Supabase (scratch/bxf_notifications_teams_migration.sql and scratch/teams_competitions_season_migration.sql) to enable competition squads.'}</p></div>`;
            return;
        }

        const myTeam = myT && myT.ok ? myT.team : null;
        const myTeamId = myTeam && myTeam.id ? myTeam.id : null;

        let myBlock = '';
        if (myTeam) {
            myBlock = `
                <div class="lb-clans-my">
                    <h3>${lang === 'es' ? 'Tu escuadra' : 'Your squad'}</h3>
                    <p><strong>[${escapeHtml(myTeam.tag)}]</strong> ${escapeHtml(myTeam.name)} · ${myTeam.role === 'owner' ? (lang === 'es' ? 'Líder' : 'Leader') : (lang === 'es' ? 'Miembro' : 'Member')}</p>
                    <p class="lb-clans-muted">${lang === 'es' ? 'Ámbito' : 'Scope'}: ${escapeHtml(seasonLabel)}</p>
                    <button type="button" class="lb-clans-btn danger" id="lb-leave-team">${lang === 'es' ? 'Abandonar / disolver' : 'Leave / disband'}</button>
                </div>`;
        } else {
            myBlock = `
                <div class="lb-clans-create">
                    <h3>${lang === 'es' ? 'Crear escuadra' : 'Create squad'}</h3>
                    <p class="lb-clans-muted">${lang === 'es' ? 'Ámbito activo' : 'Active scope'}: ${escapeHtml(seasonLabel)}</p>
                    <form id="lb-create-team-form" class="lb-clans-form">
                        <input type="text" id="lb-team-name" maxlength="40" placeholder="${lang === 'es' ? 'Nombre visible' : 'Display name'}" required />
                        <input type="text" id="lb-team-tag" maxlength="5" placeholder="TAG" class="lb-team-tag-input" required />
                        <button type="submit" class="lb-clans-btn primary">${lang === 'es' ? 'Crear' : 'Create'}</button>
                    </form>
                </div>`;
        }

        let invitesBlock = '';
        const pend = Array.isArray(pending) ? pending : [];
        if (pend.length) {
            invitesBlock =
                `<div class="lb-clans-invites"><h3>${lang === 'es' ? 'Invitaciones pendientes' : 'Pending invites'}</h3>` +
                pend
                    .map(
                        (inv) => `
                    <div class="lb-clans-invite-row">
                        <span>[${escapeHtml(inv.tag)}] ${escapeHtml(inv.name)}</span>
                        <button type="button" class="lb-clans-btn primary lb-acc-inv" data-id="${inv.id}">${lang === 'es' ? 'Aceptar' : 'Accept'}</button>
                        <button type="button" class="lb-clans-btn lb-dec-inv" data-id="${inv.id}">${lang === 'es' ? 'Rechazar' : 'Decline'}</button>
                    </div>`
                    )
                    .join('') +
                '</div>';
        }

        let tableHtml = '';
        const list = rows || [];
        if (list.length === 0) {
            tableHtml = `<p class="lb-clans-muted">${lang === 'es' ? 'Aún no hay escuadras en el grid.' : 'No squads on the grid yet.'}</p>`;
        } else {
            tableHtml =
                '<table class="lb-clans-table"><thead><tr><th>#</th><th>Tag</th><th>Name</th><th>PTS</th><th>Mem</th></tr></thead><tbody>' +
                list
                    .map(
                        (r, i) =>
                            `<tr><td>${i + 1}</td><td>[${escapeHtml(r.tag)}]</td><td>${escapeHtml(r.name)}</td><td>${Number(r.total_points || 0).toLocaleString()}</td><td>${r.member_count}</td></tr>`
                    )
                    .join('') +
                '</tbody></table>';
        }

        let inviteForm = '';
        if (myTeam && myTeam.role === 'owner') {
            inviteForm = `
                <div class="lb-clans-invite-user">
                    <h3>${lang === 'es' ? 'Invitar operador' : 'Invite operator'}</h3>
                    <form id="lb-invite-team-form" class="lb-clans-form">
                        <input type="text" id="lb-invite-username" placeholder="username" required />
                        <button type="submit" class="lb-clans-btn primary">${lang === 'es' ? 'Enviar' : 'Send'}</button>
                    </form>
                </div>`;
        }

        root.innerHTML = myBlock + inviteForm + invitesBlock + tableHtml;

        document.getElementById('lb-create-team-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (sidParam === -1) {
                window.alert(lang === 'es' ? 'Selecciona una temporada concreta para crear escuadra de competición.' : 'Select a specific season to create a competition squad.');
                return;
            }
            const name = document.getElementById('lb-team-name').value.trim();
            const tag = document.getElementById('lb-team-tag').value.trim().toUpperCase();
            const { data } = await callTeamsRpc('create_team', { p_name: name, p_tag: tag });
            if (data && data.ok) await paintClansLeaderboardPanel();
            else window.alert((data && data.error) || 'Error');
        });

        document.getElementById('lb-invite-team-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const un = document.getElementById('lb-invite-username').value.trim();
            if (!myTeamId) return;
            const { data } = await supabase.rpc('invite_to_team', { p_team_id: myTeamId, p_username: un });
            if (data && data.ok) window.alert(lang === 'es' ? 'Invitación enviada' : 'Invite sent');
            else window.alert((data && data.error) || 'Error');
        });

        document.getElementById('lb-leave-team')?.addEventListener('click', async () => {
            if (!myTeamId) return;
            if (!window.confirm(lang === 'es' ? '¿Seguro? El líder disuelve el equipo.' : 'Sure? As owner you will disband the squad.')) return;
            const { data } = await supabase.rpc('leave_team', { p_team_id: myTeamId });
            if (data && data.ok) await paintClansLeaderboardPanel();
        });

        document.querySelectorAll('.lb-acc-inv').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = parseInt(btn.getAttribute('data-id'), 10);
                const { data } = await supabase.rpc('respond_team_invite', { p_invite_id: id, p_accept: true });
                if (data && data.ok) await paintClansLeaderboardPanel();
            });
        });
        document.querySelectorAll('.lb-dec-inv').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = parseInt(btn.getAttribute('data-id'), 10);
                await supabase.rpc('respond_team_invite', { p_invite_id: id, p_accept: false });
                await paintClansLeaderboardPanel();
            });
        });
    };

    window._bxfRefreshClansPanel = () => {
        if (lbViewMode === 'clans') paintClansLeaderboardPanel();
    };

    const paintLeaderboard = async (profiles) => {
        const body = document.getElementById('leaderboard-body');
        const podiumEl = document.getElementById('lb-podium');
        const banner = document.getElementById('lb-filter-banner');
        if (!body && !podiumEl) return;

        lbProfileMap.clear();
        profiles.forEach((p) => lbProfileMap.set(p.id, p));

        const q = normalizeLbSearch(lbSearchQuery);
        const display = filterLbProfiles(profiles);
        const maxPts = profiles[0] ? (profiles[0].points || 1) : 1;

        const { data: { session } } = await supabase.auth.getSession();
        const myId = session ? session.user.id : null;

        if (banner) {
            banner.style.display = q ? 'block' : 'none';
            const lang = localStorage.getItem('lang') || 'en';
            if (banner.getAttribute(`data-${lang}`)) banner.innerHTML = banner.getAttribute(`data-${lang}`);
        }

        if (podiumEl) {
            if (q) {
                podiumEl.innerHTML = '';
                podiumEl.style.display = 'none';
            } else {
                podiumEl.style.display = '';
                podiumEl.innerHTML = '';
                const top3 = profiles.slice(0, 3);
                const classes = ['p2', 'p1', 'p3'];
                const visualOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

                visualOrder.forEach((p, vi) => {
                    const realIdx = top3.indexOf(p);
                    const isSelf = myId && p.id === myId;
                    const h = realIdx === 0 ? 300 : (realIdx === 1 ? 262 : 236);
                    const avatarContent = getPodiumAvatarHtml(p.avatar_url, realIdx + 1);
                    const cupSvg = `
                        <svg class="podium-rank-cup-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <path d="M18 4h2a1 1 0 0 1 1 1v2a5 5 0 0 1-5 5h-.12A6.002 6.002 0 0 1 13 15.91V18h3a1 1 0 0 1 0 2H8a1 1 0 0 1 0-2h3v-2.09A6.002 6.002 0 0 1 8.12 12H8a5 5 0 0 1-5-5V5a1 1 0 0 1 1-1h2V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1Zm-2 0H8v2a4 4 0 1 0 8 0V4ZM6 6H5v1a3 3 0 0 0 3 3h.13A5.98 5.98 0 0 1 6 6Zm12 0a5.98 5.98 0 0 1-2.13 4H16a3 3 0 0 0 3-3V6h-1Z"></path>
                        </svg>`;
                    const rankInfo = getRankInfo(p.points || 0);
                    const fl = p.flags != null ? p.flags : '—';
                    const mo = p.momentum != null ? p.momentum : '—';

                    const card = document.createElement('div');
                    card.className = `podium-card ${classes[vi]}${isSelf ? ' lb-self' : ''}`;
                    card.dataset.userId = p.id;
                    card.style.height = `${h}px`;
                    card.title = `Flags: ${fl} · 14d: ${mo}`;
                    const betaPod =
                        isBetaTesterUsername(p.username)
                            ? `<span class="lb-beta-tag lb-beta-tag--podium" data-en="BETA" data-es="BETA">BETA</span>`
                            : '';
                    card.innerHTML = `
                        <div class="podium-rank-badge" aria-label="rank ${realIdx + 1}">
                            <span class="podium-rank-cup" aria-hidden="true">${cupSvg}</span>
                            <span class="podium-rank-num">#${realIdx + 1}</span>
                        </div>
                        <div class="podium-avatar">${avatarContent}</div>
                        <div class="podium-name">${escapeHtml(p.username)}${betaPod}</div>
                        <div class="podium-pts">${p.points.toLocaleString()} PTS</div>
                        <div class="podium-meta"><span class="podium-tier" style="color:${rankInfo.color}">${rankInfo.name}</span> · <span class="podium-momentum">⚡ ${mo}</span> · ${fl} flags</div>
                        ${!isSelf ? `<button class="lb-add-btn" data-peer-id="${p.id}" onclick="event.stopPropagation();window._socialAddFriend('${p.id}', this)" data-en="+ Add" data-es="+ Añadir">+ Add</button>` : ''}
                    `;
                    podiumEl.appendChild(card);
                });
            }
        }

        if (body) {
            body.innerHTML = '';
            const tableRows = q ? display : profiles.slice(3);
            const pagerEl = document.getElementById('lb-table-pager');
            const renderLbPager = (total, page, pageSize) => {
                if (!pagerEl) return;
                const totalPages = Math.max(1, Math.ceil(total / pageSize));
                if (page > totalPages) lbTablePage = totalPages;
                const pActive = Math.min(page, totalPages);
                if (total === 0 || total <= pageSize) {
                    pagerEl.hidden = true;
                    pagerEl.innerHTML = '';
                    return;
                }
                pagerEl.hidden = false;
                const lang = localStorage.getItem('lang') || 'en';
                const prevDis = pActive <= 1;
                const nextDis = pActive >= totalPages;
                const startN = (pActive - 1) * pageSize + 1;
                const endN = Math.min(pActive * pageSize, total);
                const meta =
                    lang === 'es'
                        ? `Filas ${startN}–${endN} de ${total} · pág. ${pActive} / ${totalPages}`
                        : `Rows ${startN}–${endN} of ${total} · page ${pActive} / ${totalPages}`;
                pagerEl.innerHTML = `
                    <button type="button" class="lb-table-pager__btn" ${prevDis ? 'disabled' : ''} data-lb-pager="-1" aria-label="${lang === 'es' ? 'Anterior' : 'Previous'}">←</button>
                    <span class="lb-table-pager__meta">${meta}</span>
                    <button type="button" class="lb-table-pager__btn" ${nextDis ? 'disabled' : ''} data-lb-pager="1" aria-label="${lang === 'es' ? 'Siguiente' : 'Next'}">→</button>`;
                pagerEl.querySelectorAll('[data-lb-pager]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const dir = parseInt(btn.getAttribute('data-lb-pager'), 10);
                        lbTablePage = Math.max(1, lbTablePage + dir);
                        paintLeaderboard(lbFullProfiles);
                    });
                });
            };

            if (q && display.length === 0) {
                body.innerHTML = '<tr><td colspan="9" class="lb-loading" data-en="NO MATCHES" data-es="SIN COINCIDENCIAS">SIN COINCIDENCIAS</td></tr>';
                renderLbPager(0, 1, LB_TABLE_PAGE_SIZE);
            } else if (!tableRows.length) {
                body.innerHTML = '';
                renderLbPager(0, 1, LB_TABLE_PAGE_SIZE);
            } else {
                const totalPagesTbl = Math.max(1, Math.ceil(tableRows.length / LB_TABLE_PAGE_SIZE));
                if (lbTablePage > totalPagesTbl) lbTablePage = totalPagesTbl;
                const t0 = (lbTablePage - 1) * LB_TABLE_PAGE_SIZE;
                const pageSlice = tableRows.slice(t0, t0 + LB_TABLE_PAGE_SIZE);

                pageSlice.forEach((p, i) => {
                    const idx = t0 + i;
                    const rank = q ? idx + 1 : idx + 4;
                    const pct = Math.round((p.points / maxPts) * 100);
                    const isSelf = myId && p.id === myId;
                    const avatarContent = getLbAvatarHtml(p.avatar_url);
                    const rankInfo = getRankInfo(p.points || 0);
                    const prevI = lbPrevIndexMap.get(p.id);
                    const newI = profiles.findIndex((x) => x.id === p.id);

                    const row = document.createElement('tr');
                    row.className = isSelf ? 'lb-self' : '';
                    if (!q && prevI !== undefined && newI >= 0) {
                        if (newI < prevI) row.classList.add('lb-row--up');
                        else if (newI > prevI) row.classList.add('lb-row--down');
                    }
                    row.dataset.userId = p.id;
                    const deltaHtml = q ? '<span class="lb-delta lb-delta--eq">·</span>' : formatLbDelta(p, rank);
                    const fl = p.flags != null ? String(p.flags) : '—';
                    const mo = p.momentum != null ? String(p.momentum) : '—';
                    const betaTag = isBetaTesterUsername(p.username)
                        ? `<span class="lb-beta-tag" data-en="BETA" data-es="BETA" title="Beta tester">BETA</span>`
                        : '';

                    row.innerHTML = `
                        <td class="lb-rank">#${rank}</td>
                        <td>
                            <div class="lb-user">
                                <div class="lb-avatar-sm">${avatarContent}</div>
                                <div class="lb-user__name"><span class="lb-username">${escapeHtml(p.username)}</span>${betaTag}</div>
                            </div>
                        </td>
                        <td class="lb-tier-cell" style="color:${rankInfo.color}">${rankInfo.name}</td>
                        <td class="lb-score-cell">${p.points.toLocaleString()}</td>
                        <td class="lb-flags-cell">${fl}</td>
                        <td class="lb-momo">${mo}</td>
                        <td class="lb-delta-cell">${deltaHtml}</td>
                        <td class="lb-bar-cell">
                            <div class="lb-bar-bg"><div class="lb-bar-fill" style="width:${pct}%"></div></div>
                        </td>
                        <td class="lb-action">${!isSelf ? `<button class="lb-add-btn" data-peer-id="${p.id}" onclick="event.stopPropagation();window._socialAddFriend('${p.id}', this)" data-en="+ Add" data-es="+ Añadir">+ Add</button>` : ''}</td>
                    `;
                    body.appendChild(row);
                });
                renderLbPager(tableRows.length, lbTablePage, LB_TABLE_PAGE_SIZE);
            }
        }

        lbPrevIndexMap = new Map(profiles.map((p, i) => [p.id, i]));
        persistLbRankSnap(profiles);
        paintLbMeta(profiles, myId);

        const currentLang = localStorage.getItem('lang') || 'en';
        document.querySelectorAll('#leaderboard-body [data-en][data-es], #lb-podium [data-en][data-es]').forEach((el) => {
            if (el.getAttribute('data-bxf-skip-i18n')) return;
            if (el.getAttribute(`data-${currentLang}`)) el.innerHTML = el.getAttribute(`data-${currentLang}`);
        });
        if (window._socialSyncLeaderboard) window._socialSyncLeaderboard();
    };

    const renderLeaderboard = async (seasonId) => {
        const body = document.getElementById('leaderboard-body');
        const podiumEl = document.getElementById('lb-podium');
        if (!body && !podiumEl) return;

        lbSeasonActive = seasonId === undefined || seasonId === null ? lbSeasonActive : String(seasonId);

        if (lbViewMode === 'learn') {
            paintLearnLeaderboardPanel();
            return;
        }
        if (lbViewMode === 'clans') {
            await paintClansLeaderboardPanel();
            return;
        }

        const ctf = document.getElementById('lb-ctf-stack');
        const learn = document.getElementById('lb-learn-dashboard');
        const clans = document.getElementById('lb-clans-dashboard');
        if (ctf) ctf.hidden = false;
        if (learn) learn.hidden = true;
        if (clans) clans.hidden = true;

        const v2banner = document.getElementById('lb-v2-banner');
        const sidParsed = lbSeasonActive === '-1' ? -1 : parseInt(lbSeasonActive, 10);
        const sidParam = Number.isFinite(sidParsed) ? sidParsed : -1;
        const { data: { session: sessCheck } } = await supabase.auth.getSession();

        try {
            let rows = [];
            const v2 = await supabase.rpc('get_leaderboard_v2', {
                p_season_id: sidParam,
                p_scope: lbScope,
                p_category: lbCategory,
                p_difficulty: lbDifficulty,
            });

            if (v2.error) {
                console.warn('get_leaderboard_v2:', v2.error);
                const v1 = await supabase.rpc('get_leaderboard', {
                    p_season_id: sidParam === -1 ? null : sidParam,
                });
                if (v1.error) throw v1.error;
                rows = (v1.data || []).map((p) => ({
                    id: p.id,
                    username: p.username,
                    points: Number(p.points),
                    avatar_url: p.avatar_url,
                    flags: null,
                    momentum: null,
                    last_solve_at: null,
                }));
                if (v2banner) {
                    const lang = localStorage.getItem('lang') || 'en';
                    v2banner.textContent =
                        lang === 'es'
                            ? 'Instala get_leaderboard_v2 en Supabase para Red/Blue, amigos, filtros y métricas ⚡ (scratch/leaderboard_v2_migration.sql).'
                            : 'Deploy get_leaderboard_v2 on Supabase for Red/Blue, friends, filters & ⚡ metrics (scratch/leaderboard_v2_migration.sql).';
                }
            } else {
                rows = (v2.data || []).map((r) => ({
                    id: r.id,
                    username: r.username,
                    points: Number(r.pts),
                    avatar_url: r.avatar_url,
                    flags: r.flags != null ? Number(r.flags) : null,
                    momentum: r.momentum != null ? Number(r.momentum) : null,
                    last_solve_at: r.last_solve_at,
                }));
                if (v2banner) v2banner.textContent = '';
            }

            if (
                v2.error &&
                (lbScope !== 'global' || lbCategory || lbDifficulty) &&
                v2banner
            ) {
                const lang = localStorage.getItem('lang') || 'en';
                v2banner.textContent +=
                    lang === 'es'
                        ? ' Filtros de ámbito desactivados hasta migración v2.'
                        : ' Scope filters disabled until v2 migration.';
            }

            if (!lbSupportAdmins.length) await loadPublicSupportAdmins();
            const adminHandleSet = new Set(BXF_ADMIN_HANDLES.map((h) => h.toLowerCase()));
            rows = rows.filter((r) => {
                if (lbSupportAdminIds.has(r.id)) return false;
                const un = String(r.username || '').toLowerCase();
                return !adminHandleSet.has(un);
            });

            if (!rows.length) {
                lbFullProfiles = [];
                const lang = localStorage.getItem('lang') || 'en';
                const msg =
                    lbScope === 'friends' && !sessCheck
                        ? lang === 'es'
                            ? 'INICIA SESIÓN PARA VER AMIGOS'
                            : 'SIGN IN TO VIEW FRIENDS'
                        : lang === 'es'
                          ? 'NO SE ENCONTRARON ENTIDADES'
                          : 'NO_ENTITIES_FOUND';
                if (body) body.innerHTML = `<tr><td colspan="9" class="lb-loading">${msg}</td></tr>`;
                if (podiumEl) podiumEl.innerHTML = '';
                return;
            }

            lbFullProfiles = rows;
            await paintLeaderboard(rows);
        } catch (err) {
            console.error('LEADERBOARD_ERROR:', err);
            if (body) body.innerHTML = '<tr><td colspan="9" class="lb-loading">GRID_DISCONNECTED</td></tr>';
        }
    };

    // Timeline Rendering (legacy season nodes, now redirecting to unified CTF hub)
    const renderTimeline = (seasons, container) => {
        container.innerHTML = '';
        const path = window.location.pathname;
        
        seasons.forEach(s => {
            const node = document.createElement('div');
            // Detect active season from URL
            const isActive = path.includes('ctf.html');
            
            node.className = `timeline-node${isActive ? ' active' : ''}`;
            node.innerHTML = `
                <div class="node-dot"></div>
                <div class="node-label">${s.name.toUpperCase()}</div>
                <div class="node-status" data-en="${s.is_active ? 'ONLINE' : 'LOCKED'}" data-es="${s.is_active ? 'EN LÍNEA' : 'BLOQUEADO'}">${s.is_active ? 'ONLINE' : 'LOCKED'}</div>
            `;
            node.onclick = () => {
                window.location.href = 'ctf.html';
            };
            container.appendChild(node);
        });

        // Force translation refresh for timeline
        const currentLang = localStorage.getItem('lang') || 'en';
        container.querySelectorAll('[data-en][data-es]').forEach(el => {
            el.innerHTML = el.getAttribute(`data-${currentLang}`);
        });
    };

    // Global Season Management
    const syncLbHeroSeasonFromSelect = () => {
        const labelEl = document.getElementById('lb-hero-season-name');
        const sel = document.getElementById('lb-season-select');
        if (!labelEl || !sel || !sel.options.length) return;
        const opt = sel.options[sel.selectedIndex];
        labelEl.textContent = opt ? opt.textContent.trim() : '—';
    };

    const fetchSeasons = async () => {
        const container = document.getElementById('season-timeline');
        const lbSelectorLegacy = document.getElementById('season-selector');
        const lbSeasonSelect = document.getElementById('lb-season-select');
        if (!container && !lbSelectorLegacy && !lbSeasonSelect) return;

        try {
            const { data: allSeasons, error } = await supabase.rpc('get_seasons');
            if (error) throw error;
            // Una temporada sin retos no aporta nada al filtro: solo se ofrecen las que tienen alguno.
            const { data: used, error: usedErr } = await supabase.from('challenges').select('season_id');
            const withChallenges = new Set((used || []).map((c) => String(c.season_id)));
            const seasons = usedErr || !withChallenges.size
                ? allSeasons
                : (allSeasons || []).filter((s) => withChallenges.has(String(s.id)));

            if (container) renderTimeline(seasons, container);
            if (lbSeasonSelect) {
                const currentLang = localStorage.getItem('lang') || 'en';
                const cur = lbSeasonActive != null ? String(lbSeasonActive) : '-1';
                lbSeasonSelect.innerHTML = '';
                const allOpt = document.createElement('option');
                allOpt.value = '-1';
                allOpt.textContent = currentLang === 'es' ? 'GLOBAL' : 'ALL TIME';
                lbSeasonSelect.appendChild(allOpt);
                (seasons || []).forEach((s) => {
                    const o = document.createElement('option');
                    o.value = String(s.id);
                    o.textContent = s.name;
                    lbSeasonSelect.appendChild(o);
                });
                lbSeasonSelect.value = cur;
                if (!lbSeasonSelect.dataset.bound) {
                    lbSeasonSelect.dataset.bound = '1';
                    lbSeasonSelect.addEventListener('change', () => {
                        lbSeasonActive = lbSeasonSelect.value;
                        lbTablePage = 1;
                        syncLbHeroSeasonFromSelect();
                        renderLeaderboard(lbSeasonActive);
                    });
                }
                syncLbHeroSeasonFromSelect();
            } else if (lbSelectorLegacy) {
                const currentLang = localStorage.getItem('lang') || 'en';
                lbSelectorLegacy.innerHTML = '';

                const allTab = document.createElement('button');
                allTab.className = 'season-tab active';
                allTab.dataset.id = '-1';
                allTab.innerHTML = `<span class="bracket">[</span> <span data-en="ALL TIME" data-es="GLOBAL">${currentLang === 'es' ? 'GLOBAL' : 'ALL TIME'}</span> <span class="bracket">]</span>`;
                allTab.onclick = () => {
                    document.querySelectorAll('.season-tab').forEach((t) => t.classList.remove('active'));
                    allTab.classList.add('active');
                    lbSeasonActive = '-1';
                    lbTablePage = 1;
                    renderLeaderboard('-1');
                };
                lbSelectorLegacy.appendChild(allTab);

                seasons.forEach((s) => {
                    const tab = document.createElement('button');
                    tab.className = 'season-tab';
                    tab.dataset.id = s.id;
                    tab.innerHTML = `<span class="bracket">[</span> ${s.name.toUpperCase()} <span class="bracket">]</span>`;
                    tab.onclick = () => {
                        document.querySelectorAll('.season-tab').forEach((t) => t.classList.remove('active'));
                        tab.classList.add('active');
                        lbSeasonActive = String(s.id);
                        lbTablePage = 1;
                        renderLeaderboard(s.id);
                    };
                    lbSelectorLegacy.appendChild(tab);
                });
            }
        } catch (err) {
            console.error("SEASONS_FETCH_ERROR:", err);
            if (container) {
                container.innerHTML = `<div style="color:red;font-size:0.7rem;">[!] TIMELINE_ERR: ${err.message}</div>`;
            }
        }
    };

    const injectAccountFullProfileButton = () => {
        const body = document.querySelector('.account-panel-body');
        if (!body || body.querySelector('.account-full-profile-wrap')) return;
        const wrap = document.createElement('div');
        wrap.className = 'account-full-profile-wrap account-panel-block';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'account-full-profile-btn';
        btn.id = 'account-open-full-profile';
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12c2.67 0 8 1.34 8 4v2H4v-2c0-2.66 5.33-4 8-4zm0-2a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>
            <span class="account-action-btn__label" data-en="Full profile" data-es="Perfil completo">Perfil completo</span>`;
        btn.addEventListener('click', async () => {
            if (!supabase) return;
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;
            closeAccountPanel();
            await openPublicProfileFromLb(session.user.id);
        });
        wrap.appendChild(btn);
        const lbMainSection = body.querySelector('.lb-account-section--main');
        if (lbMainSection) {
            const titleEl = lbMainSection.querySelector('.lb-account-section-title');
            if (titleEl) titleEl.insertAdjacentElement('afterend', wrap);
            else lbMainSection.insertBefore(wrap, lbMainSection.firstElementChild || null);
        }
        else body.insertBefore(wrap, body.firstChild);
        const ap = document.getElementById('account-panel');
        if (ap) ap.classList.add('account-panel--enhanced');
        ensureLeaderboardAccountLayout();
    };

    const injectAccountSupportButtons = () => {
        const body = document.querySelector('.account-panel-body');
        if (!body || document.getElementById('bxf-account-support-row')) return;
        const row = document.createElement('div');
        row.id = 'bxf-account-support-row';
        row.className = 'account-support-row account-panel-block';
        row.innerHTML = `
            <button type="button" class="account-action-btn account-support-btn" id="bxf-account-support-open">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>
                <span class="account-action-btn__label" data-en="Contact support" data-es="Contactar soporte">Contactar soporte</span>
            </button>
            <button type="button" class="account-action-btn account-support-btn" id="bxf-account-support-inbox">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8l8 5 8-5zm0-2-8 5-8-5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v0z"/></svg>
                <span class="account-action-btn__label" data-en="My support tickets" data-es="Mis tickets de soporte">Mis tickets de soporte</span>
            </button>`;
        const lbMainSection = body.querySelector('.lb-account-section--main');
        if (lbMainSection) {
            const fpInSection = lbMainSection.querySelector('.account-full-profile-wrap');
            if (fpInSection) fpInSection.after(row);
            else {
                const titleEl = lbMainSection.querySelector('.lb-account-section-title');
                if (titleEl) titleEl.insertAdjacentElement('afterend', row);
                else lbMainSection.insertBefore(row, lbMainSection.firstElementChild || null);
            }
        } else {
            const fp = body.querySelector('.account-full-profile-wrap');
            if (fp) fp.after(row);
            else body.insertBefore(row, body.firstChild);
        }
        ensureLeaderboardAccountLayout();
    };

    const wireAccountSupportButtons = () => {
        const openBtn = document.getElementById('bxf-account-support-open');
        const inboxBtn = document.getElementById('bxf-account-support-inbox');
        const lang = localStorage.getItem('lang') || 'es';
        if (openBtn && !openBtn.dataset.bound) {
            openBtn.dataset.bound = '1';
            openBtn.addEventListener('click', async () => {
                if (!supabase) return;
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) {
                    window.alert(lang === 'es' ? 'Inicia sesión para contactar soporte.' : 'Sign in to contact support.');
                    return;
                }
                if (_bxfIsAdmin) {
                    window.alert(lang === 'es' ? 'Eres admin: usa la bandeja en /admin.html' : 'You are admin: use the inbox in /admin.html');
                    return;
                }
                await loadPublicSupportAdmins();
                const first = (lbSupportAdmins || [])[0];
                if (!first) {
                    window.alert(lang === 'es' ? 'No hay soporte disponible ahora.' : 'No support staff available.');
                    return;
                }
                closeAccountPanel();
                initSupportModal();
                openSupportModal(first.id);
            });
        }
        if (inboxBtn && !inboxBtn.dataset.bound) {
            inboxBtn.dataset.bound = '1';
            inboxBtn.addEventListener('click', async () => {
                if (!supabase) return;
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) {
                    window.alert(lang === 'es' ? 'Inicia sesión para ver tus tickets.' : 'Sign in to view your tickets.');
                    return;
                }
                closeAccountPanel();
                initSupportModal();
                await openUserSupportInbox();
            });
        }
    };

    // Initialization
    if (supabase) {
        injectAccountFullProfileButton();
        injectAccountSupportButtons();
        initSupportModal();
        initReportUserModal();
        bindUserSupportInboxUi();
        initSupportInboxReplyForm();
        wireAccountSupportButtons();
        updateUserProfile();
        fetchSeasons();

        // Apply saved language immediately
        const savedLang = localStorage.getItem('lang') || 'es';
        setLanguage(savedLang);

        const lbSearchEl = document.getElementById('lb-search');
        if (lbSearchEl) {
            lbSearchEl.addEventListener('input', (e) => {
                lbSearchQuery = e.target.value;
                lbTablePage = 1;
                if (lbFullProfiles.length) paintLeaderboard(lbFullProfiles);
            });
        }

        const syncLbCompactSelects = () => {
            const ss = document.getElementById('lb-scope-select');
            const vs = document.getElementById('lb-view-select');
            if (ss) ss.value = lbScope;
            if (vs) vs.value = lbViewMode;
        };

        const lbScopeTabs = document.getElementById('lb-scope-tabs');
        if (lbScopeTabs) {
            lbScopeTabs.querySelectorAll('[data-scope]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    lbScope = btn.getAttribute('data-scope') || 'global';
                    lbScopeTabs.querySelectorAll('[data-scope]').forEach((b) => b.classList.toggle('is-active', b === btn));
                    syncLbCompactSelects();
                    lbTablePage = 1;
                    renderLeaderboard(lbSeasonActive);
                });
            });
        }

        const lbViewTabs = document.getElementById('lb-view-tabs');
        if (lbViewTabs) {
            lbViewTabs.querySelectorAll('[data-view]').forEach((btn) => {
                if (btn.disabled) return;
                btn.addEventListener('click', () => {
                    lbViewMode = btn.getAttribute('data-view') || 'ctf';
                    lbViewTabs.querySelectorAll('[data-view]').forEach((b) => {
                        if (b.disabled) return;
                        b.classList.toggle('is-active', b === btn);
                    });
                    syncLbCompactSelects();
                    lbTablePage = 1;
                    renderLeaderboard(lbSeasonActive);
                });
            });
        }

        const lbScopeSelect = document.getElementById('lb-scope-select');
        if (lbScopeSelect) {
            lbScopeSelect.addEventListener('change', () => {
                lbScope = lbScopeSelect.value || 'global';
                if (lbScopeTabs) {
                    lbScopeTabs.querySelectorAll('[data-scope]').forEach((b) => {
                        b.classList.toggle('is-active', b.getAttribute('data-scope') === lbScope);
                    });
                }
                lbTablePage = 1;
                renderLeaderboard(lbSeasonActive);
            });
        }
        const lbViewSelect = document.getElementById('lb-view-select');
        if (lbViewSelect) {
            lbViewSelect.addEventListener('change', () => {
                lbViewMode = lbViewSelect.value || 'ctf';
                if (lbViewTabs) {
                    lbViewTabs.querySelectorAll('[data-view]').forEach((b) => {
                        if (b.disabled) return;
                        b.classList.toggle('is-active', b.getAttribute('data-view') === lbViewMode);
                    });
                }
                lbTablePage = 1;
                renderLeaderboard(lbSeasonActive);
            });
        }
        syncLbCompactSelects();

        const lbCatFilter = document.getElementById('lb-cat-filter');
        const lbDiffFilter = document.getElementById('lb-diff-filter');
        if (lbCatFilter) {
            lbCatFilter.addEventListener('change', () => {
                lbCategory = lbCatFilter.value || null;
                lbTablePage = 1;
                renderLeaderboard(lbSeasonActive);
            });
        }
        if (lbDiffFilter) {
            lbDiffFilter.addEventListener('change', () => {
                lbDifficulty = lbDiffFilter.value || null;
                lbTablePage = 1;
                renderLeaderboard(lbSeasonActive);
            });
        }

        const lbPodium = document.getElementById('lb-podium');
        const lbBodyEl = document.getElementById('leaderboard-body');
        if (lbPodium) {
            lbPodium.addEventListener('click', (e) => {
                const card = e.target.closest('.podium-card[data-user-id]');
                if (!card || e.target.closest('.lb-add-btn')) return;
                openPublicProfileFromLb(card.dataset.userId);
            });
        }
        if (lbBodyEl) {
            lbBodyEl.addEventListener('click', (e) => {
                const row = e.target.closest('tr[data-user-id]');
                if (!row || e.target.closest('.lb-add-btn')) return;
                openPublicProfileFromLb(row.dataset.userId);
            });
        }

        const clbPodium = document.getElementById('contest-lb-podium');
        const clbBodyEl = document.getElementById('contest-lb-body');
        if (clbPodium) {
            clbPodium.addEventListener('click', (e) => {
                const card = e.target.closest('.podium-card[data-user-id]');
                if (!card || e.target.closest('.lb-add-btn')) return;
                openPublicProfileFromLb(card.dataset.userId);
            });
        }
        if (clbBodyEl) {
            clbBodyEl.addEventListener('click', (e) => {
                const row = e.target.closest('tr[data-user-id]');
                if (!row || e.target.closest('.lb-add-btn')) return;
                openPublicProfileFromLb(row.dataset.userId);
            });
        }

        const scrollLeaderboardToMyRow = async () => {
            const lang = localStorage.getItem('lang') || 'es';
            if (lbViewMode !== 'ctf') {
                window.alert(
                    lang === 'es'
                        ? '«Mi posición» solo aplica a la vista CTF / temporadas.'
                        : '“My rank” only applies to the CTF / seasons view.'
                );
                return;
            }
            if (!supabase) {
                window.alert(lang === 'es' ? 'Sin conexión (Supabase).' : 'No connection (Supabase).');
                return;
            }
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                window.alert(
                    lang === 'es'
                        ? 'Inicia sesión para ver tu posición en el grid.'
                        : 'Sign in to see your position on the grid.'
                );
                return;
            }
            const myId = session.user.id;
            const profiles = lbFullProfiles;
            if (!profiles || !profiles.length) {
                window.alert(
                    lang === 'es'
                        ? 'El ranking aún no ha cargado o está vacío. Espera un momento y vuelve a intentar.'
                        : 'The leaderboard has not loaded or is empty yet. Wait a moment and try again.'
                );
                return;
            }
            const q = normalizeLbSearch(lbSearchQuery);
            if (q) {
                const display = filterLbProfiles(profiles);
                const posInTable = display.findIndex((x) => x.id === myId);
                if (posInTable < 0) {
                    window.alert(
                        lang === 'es'
                            ? 'Tu cuenta no coincide con el filtro de búsqueda actual. Limpia el campo o cambia el texto.'
                            : 'Your account does not match the current search filter. Clear or change the search box.'
                    );
                    return;
                }
                const needPage = Math.floor(posInTable / LB_TABLE_PAGE_SIZE) + 1;
                if (lbTablePage !== needPage) {
                    lbTablePage = needPage;
                    await paintLeaderboard(lbFullProfiles);
                }
                requestAnimationFrame(() => {
                    const row = document.querySelector('#leaderboard-body tr.lb-self');
                    if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                return;
            }

            const ix = profiles.findIndex((x) => x.id === myId);
            if (ix < 0) {
                window.alert(
                    lang === 'es'
                        ? 'No estás en este ranking con los filtros actuales: los admins no salen en el público; en Red/Blue hace falta puntos en ese bando; algunas temporadas exigen al menos una flag; y la lista es hasta 100 puestos. Prueba «Global», otra temporada o ámbito.'
                        : 'You are not on this leaderboard with the current filters: admins are excluded from the public grid; Red/Blue need score on that team; some seasons require at least one solve; and the list shows up to 100 ranks. Try Global, another season, or scope.'
                );
                return;
            }

            if (ix < 3) {
                requestAnimationFrame(() => {
                    const card = document.querySelector('#lb-podium .podium-card.lb-self');
                    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                return;
            }

            const tableIndex = ix - 3;
            const needPage = Math.floor(tableIndex / LB_TABLE_PAGE_SIZE) + 1;
            if (lbTablePage !== needPage) {
                lbTablePage = needPage;
                await paintLeaderboard(lbFullProfiles);
            }
            requestAnimationFrame(() => {
                const row = document.querySelector('#leaderboard-body tr.lb-self');
                if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        };

        const lbMyPosBtn = document.getElementById('lb-my-position-btn');
        if (lbMyPosBtn && !lbMyPosBtn.dataset.bound) {
            lbMyPosBtn.dataset.bound = '1';
            lbMyPosBtn.addEventListener('click', () => {
                void scrollLeaderboardToMyRow();
            });
        }

        // Initial data load based on current page
        const isLeaderboard = document.getElementById('leaderboard-body');
        if (isLeaderboard) {
            const lbFiltersToggle = document.getElementById('lb-filters-toggle');
            const lbFiltersDrawer = document.getElementById('lb-filters-drawer');
            if (lbFiltersToggle && lbFiltersDrawer && !lbFiltersToggle.dataset.bound) {
                lbFiltersToggle.dataset.bound = '1';
                lbFiltersToggle.addEventListener('click', () => {
                    const open = lbFiltersDrawer.hasAttribute('hidden');
                    if (open) {
                        lbFiltersDrawer.removeAttribute('hidden');
                        lbFiltersToggle.setAttribute('aria-expanded', 'true');
                    } else {
                        lbFiltersDrawer.setAttribute('hidden', '');
                        lbFiltersToggle.setAttribute('aria-expanded', 'false');
                    }
                });
                document.addEventListener('keydown', (e) => {
                    if (e.key !== 'Escape' || lbFiltersDrawer.hasAttribute('hidden')) return;
                    lbFiltersDrawer.setAttribute('hidden', '');
                    lbFiltersToggle.setAttribute('aria-expanded', 'false');
                    lbFiltersToggle.focus();
                });
            }

            lbSeasonActive = '-1';
            renderLeaderboard('-1');
            renderLeaderboardAdminSupport();
            renderLeaderboardBetaTesters();

            let lbRtTimer;
            const scheduleLbRefresh = () => {
                clearTimeout(lbRtTimer);
                lbRtTimer = setTimeout(() => {
                    if (!document.getElementById('leaderboard-body')) return;
                    if (lbViewMode !== 'ctf') return;
                    renderLeaderboard(lbSeasonActive);
                }, 480);
            };
            if (!window._bxfLbRealtime) {
                window._bxfLbRealtime = true;
                supabase
                    .channel('bxf-lb-live')
                    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleLbRefresh)
                    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'solves' }, scheduleLbRefresh)
                    .subscribe();
            }
        }
    }
});
