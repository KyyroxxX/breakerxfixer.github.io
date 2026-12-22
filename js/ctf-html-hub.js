/**
 * Dashboard de retos en ctf.html:
 * - Sidebar: búsqueda, progreso, categorías, dificultad.
 * - Main: retos agrupados por categoría con grid.
 * - Conserva paginación y submit de flags.
 */
(function () {
    // Nombre visible de una categoría según el idioma (la clave interna no cambia).
    var CAT_ES = { Crypto: 'Cripto', Forensics: 'Forense', Programming: 'Programación', Rev: 'Reversing' };
    function catLabel(cat) {
        return (localStorage.getItem('lang') || 'es') === 'en' ? cat : (CAT_ES[cat] || cat);
    }

    function diffEs(d) {
        return String(d).replace('Easy', 'Fácil').replace('Medium', 'Media').replace('Hard', 'Difícil').replace('Insane', 'Extrema');
    }

    function esc(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    }

    document.addEventListener('DOMContentLoaded', function () {
        try {
            const listContainer = document.getElementById('ctf-list-container');
            const searchInput = document.getElementById('ctfSearch');
            const diffButtons = document.querySelectorAll('.ctf-diff-btn');
            const categoryList = document.getElementById('ctf-category-list');
            const statTotal = document.getElementById('ctf-stat-total');
            const statFiltered = document.getElementById('ctf-stat-filtered');
            const statSolved = document.getElementById('ctf-stat-solved');
            const statPoints = document.getElementById('ctf-stat-points');
            const CTF_PAGE_SIZE = 24;
            const categoryOrder = ['SOC', 'Web', 'Crypto', 'Forensics', 'Rev', 'Programming', 'OSINT', 'Hardware', 'Pwn'];
            let currentModalChallengeId = null;

            if (!listContainer) return;

            const challenges = window.BXF_CTF_ALL_CHALLENGES;
            const challengeById = new Map((challenges || []).map(function (c) { return [c.id, c]; }));
            if (!Array.isArray(challenges) || challenges.length === 0) {
                listContainer.innerHTML =
                    '<div class="ctf-empty">[!] BXF_CTF_ALL_CHALLENGES not loaded. Check js/bxf-ctf-all-challenges.js</div>';
                return;
            }

            let currentCategory = 'all';
            let currentDifficulty = 'all';
            let currentSearch = '';
            let ctfPage = 1;
            let solvedSet = new Set();

            window.submitFlagSafe = function (id, btn) {
                if (typeof window.submitFlag === 'function') return window.submitFlag(id, btn);
                else alert('submitFlag engine not fully loaded yet. Please wait a second.');
                return Promise.resolve();
            };

            function syncModalSolveState(challengeId, lang) {
                const status = document.getElementById('ctf-modal-status');
                const input = document.getElementById('ctf-modal-flag-input');
                const btn = document.getElementById('ctf-modal-validate-btn');
                const row = input && input.closest ? input.closest('.flag-submission') : null;
                if (!status || !input || !btn) return;

                const solved = solvedSet.has(challengeId);
                if (solved) {
                    status.textContent = lang === 'es'
                        ? 'Ya resolviste este reto. No hace falta enviar más flags.'
                        : 'You already solved this challenge. No need to submit more flags.';
                    status.className = 'solve-status success solve-status--locked';
                    input.value = '';
                    input.disabled = true;
                    input.readOnly = true;
                    input.placeholder = lang === 'es' ? 'Reto ya resuelto' : 'Challenge already solved';
                    btn.disabled = true;
                    btn.textContent = lang === 'es' ? 'Resuelto' : 'Solved';
                    btn.setAttribute('aria-disabled', 'true');
                    btn.dataset.locked = '1';
                    if (row) row.classList.add('is-locked');
                    return;
                }

                status.textContent = '';
                status.className = 'solve-status';
                input.disabled = false;
                input.readOnly = false;
                input.placeholder = 'bxf{...}';
                btn.disabled = false;
                btn.textContent = lang === 'es' ? 'Enviar flag' : 'Submit flag';
                btn.removeAttribute('aria-disabled');
                if (btn.dataset) delete btn.dataset.locked;
                if (row) row.classList.remove('is-locked');
            }

            function ensureModalShell() {
                if (document.getElementById('ctf-challenge-modal')) return;
                document.body.insertAdjacentHTML(
                    'beforeend',
                    '<div class="ctf-modal-overlay" id="ctf-challenge-modal" hidden>' +
                        '<div class="ctf-modal">' +
                            '<button type="button" class="ctf-modal-close" id="ctf-modal-close" aria-label="Cerrar" data-en-label="Close" data-es-label="Cerrar">×</button>' +
                            '<div class="ctf-modal-head">' +
                                '<span class="ctf-modal-id" id="ctf-modal-id"></span>' +
                                '<h3 id="ctf-modal-title"></h3>' +
                                '<div class="ctf-card-meta" id="ctf-modal-meta"></div>' +
                            '</div>' +
                            '<div class="ctf-modal-body">' +
                                '<div class="mission-details-box" id="ctf-modal-desc"></div>' +
                                '<div id="ctf-modal-ops"></div>' +
                                '<div id="ctf-modal-guide"></div>' +
                                '<div id="ctf-modal-fb"></div>' +
                                '<div class="ctf-card-assets" id="ctf-modal-assets"></div>' +
                                '<div class="ctf-footer" id="ctf-modal-tags"></div>' +
                                '<div class="flag-submission">' +
                                    '<input type="text" placeholder="bxf{...}" class="flag-input" id="ctf-modal-flag-input">' +
                                    '<button class="flag-submit-btn" id="ctf-modal-validate-btn" data-en="Submit flag" data-es="Enviar flag">Enviar flag</button>' +
                                '</div>' +
                                '<div class="solve-status" id="ctf-modal-status"></div>' +
                            '</div>' +
                        '</div>' +
                    '</div>'
                );

                const overlay = document.getElementById('ctf-challenge-modal');
                const close = document.getElementById('ctf-modal-close');
                const closeModal = function () {
                    if (!overlay) return;
                    overlay.hidden = true;
                    overlay.style.display = 'none';
                    // El foco vuelve al botón que abrió la ficha (teclado y lectores de pantalla).
                    if (window.__ctfModalOpener && document.contains(window.__ctfModalOpener)) window.__ctfModalOpener.focus();
                    window.__ctfModalOpener = null;
                };
                if (close) {
                    close.addEventListener('click', function (e) {
                        e.preventDefault();
                        e.stopPropagation();
                        closeModal();
                    });
                }
                if (overlay) {
                    overlay.addEventListener('click', function (e) {
                        if (e.target === overlay) closeModal();
                    });
                }
                document.addEventListener('keydown', function (e) {
                    if (e.key === 'Escape' && overlay && !overlay.hidden) closeModal();
                    // Tab no se sale de la ficha mientras está abierta.
                    if (e.key === 'Tab' && overlay && !overlay.hidden) {
                        const f = [...overlay.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), summary')].filter(function (el) { return el.offsetParent; });
                        if (!f.length) return;
                        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
                        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
                        else if (!overlay.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); }
                    }
                });
                const validateBtn = document.getElementById('ctf-modal-validate-btn');
                if (validateBtn) {
                    validateBtn.addEventListener('click', async function () {
                        if (!currentModalChallengeId) return;
                        if (solvedSet.has(currentModalChallengeId)) {
                            syncModalSolveState(currentModalChallengeId, localStorage.getItem('lang') || 'en');
                            return;
                        }
                        await window.submitFlagSafe(currentModalChallengeId, validateBtn);
                        const st = document.getElementById('ctf-modal-status');
                        if (st && st.classList.contains('success')) {
                            solvedSet.add(currentModalChallengeId);
                            const card = document.querySelector('.ctf-item[data-id="' + currentModalChallengeId + '"]');
                            if (card) card.classList.add('solved');
                            syncModalSolveState(currentModalChallengeId, localStorage.getItem('lang') || 'en');
                            if (statSolved) {
                                statSolved.textContent = String(
                                    challenges.filter(function (c) {
                                        const matchCat = currentCategory === 'all' || c.category.toLowerCase() === currentCategory;
                                        const matchDiff = currentDifficulty === 'all' || c.difficulty.toLowerCase() === currentDifficulty;
                                        const term = currentSearch.trim().toLowerCase();
                                        const tags = c.tags || [];
                                        const matchSearch =
                                            !term ||
                                            (c.id && c.id.toLowerCase().includes(term)) ||
                                            c.titleEN.toLowerCase().includes(term) ||
                                            c.titleES.toLowerCase().includes(term) ||
                                            c.descEN.toLowerCase().includes(term) ||
                                            c.descES.toLowerCase().includes(term) ||
                                            c.category.toLowerCase().includes(term) ||
                                            c.difficulty.toLowerCase().includes(term) ||
                                            tags.some(function (t) { return t.toLowerCase().includes(term); });
                                        return matchCat && matchDiff && matchSearch && solvedSet.has(c.id);
                                    }).length
                                );
                            }
                        }
                    });
                }
            }

            function openChallengeModal(m) {
                if (!m) return;
                ensureModalShell();
                const overlay = document.getElementById('ctf-challenge-modal');
                const lang = localStorage.getItem('lang') || 'en';
                currentModalChallengeId = m.id;

                const title = lang === 'es' ? m.titleES : m.titleEN;
                const desc = lang === 'es' ? m.descES : m.descEN;

                document.getElementById('ctf-modal-id').textContent = m.id;
                document.getElementById('ctf-modal-title').textContent = title;
                var isOnline = !!m.endpoint;
                document.getElementById('ctf-modal-meta').innerHTML =
                    '<span class="badge points-badge">' + esc(m.points) + ' PTS</span>' +
                    '<span class="badge ' + esc(m.diffClass) + '">' + esc(lang === 'es' ? diffEs(m.difficulty) : m.difficulty) + '</span>' +
                    '<span class="badge">' + esc(catLabel(m.category)) + '</span>' +
                    (isOnline ? '<span class="badge badge--online">' + (lang === 'es' ? 'ONLINE' : 'ONLINE') + '</span>' : '');
                // Enunciado completo y pistas, que se despliegan de una en una.
                const brief = (lang === 'es' ? m.briefES : m.briefEN) || desc;
                const hints = (lang === 'es' ? m.hintsES : m.hintsEN) || [];
                // Aviso destacado: los retos web se resuelven desde el equipo, no desde la terminal del navegador.
                var noteEl = document.getElementById('ctf-modal-online');
                if (!noteEl) {
                    noteEl = document.createElement('div');
                    noteEl.id = 'ctf-modal-online';
                    noteEl.className = 'ctf-online-note';
                    var desc0 = document.getElementById('ctf-modal-desc');
                    desc0.parentNode.insertBefore(noteEl, desc0);
                }
                noteEl.hidden = !isOnline;
                if (isOnline) {
                    noteEl.innerHTML = '<strong>' + (lang === 'es' ? 'Reto online.' : 'Online challenge.') + '</strong> ' +
                        (lang === 'es'
                            ? 'Se resuelve desde tu equipo con curl o el navegador. La terminal del navegador no tiene internet, así que este reto no se hace desde ella.'
                            : 'Solve it from your own machine with curl or the browser. The in-browser terminal has no internet, so this challenge is not done from it.');
                }
                document.getElementById('ctf-modal-desc').innerHTML = esc(brief);
                document.getElementById('ctf-modal-desc').classList.toggle('is-online', isOnline);
                document.getElementById('ctf-modal-ops').innerHTML = hints.length
                    ? '<div class="ctf-hints">' + hints.map(function (h, i) {
                        return '<details class="ctf-hint"><summary>' + (lang === 'es' ? 'Pista ' : 'Hint ') + (i + 1) + '</summary><p>' + esc(h) + '</p></details>';
                    }).join('') + '</div>'
                    : '';
                document.getElementById('ctf-modal-guide').innerHTML = '';

                const fb = window.__bxfFbMap && window.__bxfFbMap.get(m.id);
                document.getElementById('ctf-modal-fb').innerHTML = fb
                    ? '<div class="ctf-first-blood has-fb"><span class="ctf-fb-crown" aria-hidden="true">▲</span><span class="ctf-fb-badge">FIRST BLOOD</span><span class="ctf-fb-caption">' +
                      (lang === 'es' ? 'Primera resolución' : 'First solve') +
                      '</span><span class="ctf-fb-user">@' +
                      esc(fb.username || '—') +
                      '</span></div>'
                    : '';
                const tags = (m.tags || [])
                    .map(function (t) { return '<span class="badge ctf-card-tag">#' + esc(t) + '</span>'; })
                    .join('');
                document.getElementById('ctf-modal-tags').innerHTML = tags || '<span class="badge">No tags</span>';
                const assets = (m.assets || [])
                    .map(function (a) {
                        return '<a href="' + esc(a.path) + '" download class="asset-link">' + esc(a.name) + '</a>';
                    })
                    .join('');
                document.getElementById('ctf-modal-assets').innerHTML = assets
                    ? '<strong>' + (lang === 'es' ? 'Archivos del reto' : 'Challenge files') + '</strong>' + assets +
                      (m.endpoint ? '' : '<a class="asset-link asset-link--term" href="/terminal.html?reto=' + encodeURIComponent(m.id) + '" target="_blank" rel="noopener">' + (lang === 'es' ? 'Resolver en la terminal' : 'Solve in the terminal') + '</a>')
                    : '';
                // Enlace a la sesión de CiberRuta que enseña este tipo de reto.
                var crUrl = window.BXFCiberRuta && window.BXFCiberRuta.linkFor(m);
                var crEl = document.getElementById('ctf-modal-ciberruta');
                if (!crEl) {
                    crEl = document.createElement('p');
                    crEl.id = 'ctf-modal-ciberruta';
                    crEl.className = 'ctf-ciberruta';
                    var assetsEl = document.getElementById('ctf-modal-assets');
                    assetsEl.parentNode.insertBefore(crEl, assetsEl.nextSibling);
                }
                crEl.hidden = !crUrl;
                if (crUrl) {
                    crEl.innerHTML = (lang === 'es' ? '¿No sabes por dónde empezar? ' : 'Not sure where to start? ') +
                        '<a href="' + esc(crUrl) + '" target="_blank" rel="noopener">' + (lang === 'es' ? 'Apréndelo en CiberRuta' : 'Learn it in CiberRuta') + '</a>';
                }

                document.getElementById('ctf-modal-flag-input').value = '';
                syncModalSolveState(m.id, lang);
                if (overlay.hidden !== false && !overlay.contains(document.activeElement)) window.__ctfModalOpener = document.activeElement;
                overlay.hidden = false;
                overlay.style.display = 'flex';
                var closeBtn = document.getElementById('ctf-modal-close');
                if (closeBtn) closeBtn.focus({ preventScroll: true });
                if (window.refreshBxfI18n) window.refreshBxfI18n();
            }

            async function loadSolvedSet() {
                try {
                    const sb = window._sbClient;
                    if (!sb) return;
                    let session = null;
                    for (let attempt = 0; attempt < 8; attempt++) {
                        const { data: authData } = await sb.auth.getSession();
                        session = authData && authData.session;
                        if (session && session.user) break;
                        await new Promise(function (r) { setTimeout(r, 80); });
                    }
                    if (!session || !session.user) return;
                    // Fetch all solves for this user (no .in() on catalog — avoids URL/size limits and stale filters).
                    const { data, error } = await sb
                        .from('solves')
                        .select('challenge_id')
                        .eq('user_id', session.user.id);
                    if (error) throw error;
                    solvedSet = new Set((data || []).map(function (r) { return r.challenge_id; }));
                } catch (e) {
                    console.warn('ctf solved set', e);
                }
            }

            window.bxfRefreshCtfGridSolves = async function () {
                await loadSolvedSet();
                renderChallenges();
            };

            function renderCategoryList(filtered) {
                if (!categoryList) return;
                const counts = {};
                filtered.forEach(function (c) {
                    counts[c.category] = (counts[c.category] || 0) + 1;
                });
                const ordered = categoryOrder.filter(function (cat) { return counts[cat] || currentCategory === cat.toLowerCase(); });
                const allActive = currentCategory === 'all' ? ' is-active' : '';
                let html =
                    '<button type="button" class="ctf-side-cat' + allActive + '" data-cat="all">' +
                    '<span data-en="All categories" data-es="Todas las categorías">All categories</span>' +
                    '<b>' + filtered.length + '</b></button>';

                ordered.forEach(function (cat) {
                    const active = currentCategory === cat.toLowerCase() ? ' is-active' : '';
                    html +=
                        '<button type="button" class="ctf-side-cat' + active + '" data-cat="' + cat.toLowerCase() + '">' +
                        '<span>' + esc(catLabel(cat)) + '</span><b>' + counts[cat] + '</b></button>';
                });
                categoryList.innerHTML = html;

                categoryList.querySelectorAll('[data-cat]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        currentCategory = btn.getAttribute('data-cat') || 'all';
                        ctfPage = 1;
                        renderChallenges();
                    });
                });
            }

            function renderCtfPager(total, page, totalPages) {
                const nav = document.getElementById('ctf-pager');
                if (!nav) return;
                const lang = localStorage.getItem('lang') || 'en';
                if (total === 0) {
                    nav.innerHTML = '';
                    nav.hidden = true;
                    return;
                }
                nav.hidden = false;
                const startN = (page - 1) * CTF_PAGE_SIZE + 1;
                const endN = Math.min(page * CTF_PAGE_SIZE, total);
                const prevDis = page <= 1;
                const nextDis = page >= totalPages;
                const meta =
                    lang === 'es'
                        ? 'Pág. ' + page + ' / ' + totalPages + ' · retos ' + startN + '–' + endN + ' de ' + total
                        : 'Page ' + page + ' / ' + totalPages + ' · challenges ' + startN + '–' + endN + ' of ' + total;
                nav.innerHTML =
                    '<button type="button" class="ctf-pager__btn" ' + (prevDis ? 'disabled' : '') + ' data-ctf-pager="-1">←</button>' +
                    '<span class="ctf-pager__meta">' + meta + '</span>' +
                    '<button type="button" class="ctf-pager__btn" ' + (nextDis ? 'disabled' : '') + ' data-ctf-pager="1">→</button>';
                nav.querySelectorAll('[data-ctf-pager]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        ctfPage += parseInt(btn.getAttribute('data-ctf-pager') || '0', 10);
                        renderChallenges();
                    });
                });
            }

            function clearCtfFilters() {
                currentCategory = 'all';
                currentDifficulty = 'all';
                currentSearch = '';
                ctfPage = 1;
                if (searchInput) searchInput.value = '';
                diffButtons.forEach(function (b) {
                    b.classList.toggle('is-active', b.getAttribute('data-diff') === 'all');
                });
                renderChallenges();
            }

            function renderChallenges() {
                listContainer.innerHTML = '';
                const filtered = challenges.filter(function (c) {
                    const matchCat = currentCategory === 'all' || c.category.toLowerCase() === currentCategory;
                    const matchDiff = currentDifficulty === 'all' || c.difficulty.toLowerCase() === currentDifficulty;
                    const term = currentSearch.trim().toLowerCase();
                    const tags = c.tags || [];
                    const matchSearch =
                        !term ||
                        (c.id && c.id.toLowerCase().includes(term)) ||
                        c.titleEN.toLowerCase().includes(term) ||
                        c.titleES.toLowerCase().includes(term) ||
                        c.descEN.toLowerCase().includes(term) ||
                        c.descES.toLowerCase().includes(term) ||
                        c.category.toLowerCase().includes(term) ||
                        c.difficulty.toLowerCase().includes(term) ||
                        tags.some(function (t) { return t.toLowerCase().includes(term); });
                    return matchCat && matchDiff && matchSearch;
                });

                renderCategoryList(filtered);

                if (statTotal) statTotal.textContent = String(challenges.length);
                if (statFiltered) statFiltered.textContent = String(filtered.length);
                if (statSolved) statSolved.textContent = String(filtered.filter(function (c) { return solvedSet.has(c.id); }).length);
                if (statPoints) {
                    const totalPts = filtered.reduce(function (acc, c) { return acc + Number(c.points || 0); }, 0);
                    statPoints.textContent = totalPts.toLocaleString();
                }

                const totalPages = Math.max(1, Math.ceil(filtered.length / CTF_PAGE_SIZE));
                ctfPage = Math.min(totalPages, Math.max(1, ctfPage));
                const start = (ctfPage - 1) * CTF_PAGE_SIZE;
                const pageSlice = filtered.slice(start, start + CTF_PAGE_SIZE);

                if (filtered.length === 0) {
                    listContainer.innerHTML =
                        '<div class="ctf-empty">' +
                        '<h3 data-en="No challenges match your filters." data-es="Ningún reto coincide con los filtros.">No challenges match your filters.</h3>' +
                        '<p data-en="Clear search or set Category / Difficulty to All." data-es="Borra la búsqueda o pon Categoría / Dificultad en Todas.">Clear search or set Category / Difficulty to All.</p>' +
                        '</div>';
                    renderCtfPager(0, 1, 1);
                } else {
                    const grouped = {};
                    pageSlice.forEach(function (m) {
                        if (!grouped[m.category]) grouped[m.category] = [];
                        grouped[m.category].push(m);
                    });
                    const orderedCats = categoryOrder.filter(function (cat) { return grouped[cat] && grouped[cat].length; });
                    if (orderedCats.length === 0) {
                        Object.keys(grouped).forEach(function (cat) { orderedCats.push(cat); });
                    }

                    orderedCats.forEach(function (cat) {
                        const rows = grouped[cat];
                        let cards = '';
                        rows.forEach(function (m) {
                            const solvedBadge = solvedSet.has(m.id)
                                ? '<span class="ctf-card-solved" data-en="Solved" data-es="Resuelto">Solved</span>'
                                : '';
                            const summaryEn = String(m.descEN || '').slice(0, 120) + (String(m.descEN || '').length > 120 ? '…' : '');
                            const summaryEs = String(m.descES || '').slice(0, 120) + (String(m.descES || '').length > 120 ? '…' : '');

                            cards +=
                                '<article class="ctf-item ctf-card' + (solvedSet.has(m.id) ? ' solved' : '') + '" data-id="' + esc(m.id) + '">' +
                                '<div class="ctf-link">' +
                                '<div class="ctf-card-topline"><span class="ctf-card-id">' + esc(m.id) + '</span>' + solvedBadge + '</div>' +
                                '<div class="ctf-title" data-en="' + esc(m.titleEN) + '" data-es="' + esc(m.titleES) + '">' + esc(m.titleEN) + '</div>' +
                                '<div class="ctf-card-meta">' +
                                '<span class="badge points-badge">' + esc(m.points) + ' PTS</span>' +
                                '<span class="badge ' + esc(m.diffClass) + '" data-en="' + esc(m.difficulty) + '" data-es="' + esc(diffEs(m.difficulty)) + '">' + esc(m.difficulty) + '</span>' +
                                '<span class="badge">' + esc(catLabel(m.category)) + '</span>' +
                                (m.endpoint ? '<span class="badge badge--online">ONLINE</span>' : '') +
                                '</div>' +
                                '<p class="ctf-card-summary" data-en="' + esc(summaryEn) + '" data-es="' + esc(summaryEs) + '">' + esc(summaryEn) + '</p>' +
                                '<div class="ctf-card-cta-row">' +
                                '<button type="button" class="ctf-card-open" data-open-challenge="' + esc(m.id) + '" data-en="Open challenge" data-es="Abrir reto">Open challenge</button>' +
                                '</div><div class="solve-status"></div>' +
                                '</div>' +
                                '</article>';
                        });
                        listContainer.insertAdjacentHTML(
                            'beforeend',
                            '<section class="ctf-cat-section">' +
                                '<header class="ctf-cat-section__head"><h3>' + esc(catLabel(cat)) + '</h3><span>' + rows.length + '</span></header>' +
                                '<div class="ctf-card-grid">' + cards + '</div>' +
                            '</section>'
                        );
                    });
                    renderCtfPager(filtered.length, ctfPage, totalPages);
                }

                listContainer.querySelectorAll('[data-open-challenge]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        const id = btn.getAttribute('data-open-challenge');
                        openChallengeModal(challengeById.get(id));
                    });
                });

                listContainer.querySelectorAll('.ctf-card').forEach(function (card) {
                    card.addEventListener('click', function (e) {
                        if (e.target.closest('.ctf-card-open')) return;
                        const id = card.getAttribute('data-id');
                        openChallengeModal(challengeById.get(id));
                    });
                });

                const lang = localStorage.getItem('lang') || 'en';
                document.querySelectorAll('#ctf-list-container [data-en][data-es], #ctf-hub [data-en][data-es]').forEach(function (el) {
                    const t = el.getAttribute('data-' + lang);
                    if (t != null && t !== '') el.innerHTML = t;
                });
            }

            const clearBtn = document.getElementById('ctf-clear-filters');
            if (clearBtn) clearBtn.addEventListener('click', clearCtfFilters);

            if (searchInput) {
                searchInput.addEventListener('input', function (e) {
                    currentSearch = e.target.value.trim();
                    ctfPage = 1;
                    renderChallenges();
                });
            }

            diffButtons.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    diffButtons.forEach(function (b) { b.classList.remove('is-active'); });
                    btn.classList.add('is-active');
                    currentDifficulty = btn.getAttribute('data-diff') || 'all';
                    ctfPage = 1;
                    renderChallenges();
                });
            });

            window.addEventListener('pageshow', function (ev) {
                if (ev.persisted) void window.bxfRefreshCtfGridSolves();
            });

            // Al cambiar de idioma se vuelven a pintar las tarjetas y, si hay un reto
            // abierto, su ficha, porque el enunciado y las pistas se generan por JS.
            window.addEventListener('bxf-lang-changed', function () {
                renderChallenges();
                if (currentModalChallengeId) {
                    var open = document.getElementById('ctf-challenge-modal');
                    if (open && !open.hidden) {
                        openChallengeModal(challengeById.get(currentModalChallengeId));
                    }
                }
            });

            (async function () {
                if (typeof window.bxfLoadFirstBloodsMap === 'function') {
                    try { await window.bxfLoadFirstBloodsMap(); } catch (e) { console.warn('first bloods map', e); }
                }
                await loadSolvedSet();
                renderChallenges();
                const qp = new URLSearchParams(window.location.search);
                const focusId = (qp.get('id') || qp.get('challenge') || '').trim().toUpperCase();
                if (focusId && challengeById.has(focusId)) {
                    if (searchInput) searchInput.value = focusId;
                    currentSearch = focusId;
                    ctfPage = 1;
                    renderChallenges();
                    requestAnimationFrame(function () {
                        openChallengeModal(challengeById.get(focusId));
                    });
                }
            })();
        } catch (err) {
            const el = document.getElementById('ctf-list-container');
            if (el) el.innerHTML = '<div class="ctf-empty"><h3>CTF HUB ERROR</h3><p>' + esc(String(err)) + '</p></div>';
            console.error(err);
        }
    });
})();
