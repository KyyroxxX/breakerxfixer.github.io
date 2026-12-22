/**
 * social.js — BreakerxFixer Social System
 * Friends + Real-time Chat via Supabase
 */
(function () {
    'use strict';

    // ── Wait for Supabase client to be available ──────────────────────────────
    let sb = null;
    let currentUserId = null;
    let currentUserProfile = null;
    let friendships = []; // [{id, requester_id, addressee_id, status, peer: profileObj}]
    let realtimeChannel = null;
    let activeChatPeerId = null;
    let activeChatSub = null;

    // ── DOM refs ──────────────────────────────────────────────────────────────
    const $id = (id) => document.getElementById(id);

    // El panel lo crea main.js al cargar la página, así que las referencias se
    // resuelven en init() y no al evaluar este archivo: entonces aún no existe.
    let socialWidget, socialToggleBtn, socialPanel, socialBadge, tabFriends, tabRequests, tabReqBadge,
        friendsList, requestsList, chatWindow, chatBackBtn, chatCloseBtn, chatPeerAvatar, chatPeerName,
        chatMessages, chatInput, chatTextarea, chatSendBtn;
    function bindDom() {
        socialWidget = $id('social-widget');
        socialToggleBtn = $id('social-toggle-btn');
        socialPanel = $id('social-panel');
        socialBadge = $id('social-badge');
        tabFriends = $id('tab-friends');
        tabRequests = $id('tab-requests');
        tabReqBadge = $id('tab-req-badge');
        friendsList = $id('social-friends-list');
        requestsList = $id('social-requests-list');
        chatWindow = $id('chat-window');
        chatBackBtn = $id('chat-back-btn');
        chatCloseBtn = $id('chat-close-btn');
        chatPeerAvatar = $id('chat-peer-avatar');
        chatPeerName = $id('chat-peer-name');
        chatMessages = $id('chat-messages');
        chatInput = $id('chat-input');
        chatTextarea = $id('chat-textarea');
        chatSendBtn = $id('chat-send-btn');
    }
    function closePanel() {
        if (!socialPanel) return;
        socialPanel.classList.remove('open');
        closeChatWindow();
    }


    function chatComposer() {
        return chatTextarea || chatInput;
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    const esc = (s) => String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const avatarHtml = (url, size = 36) => {
        const s = `width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;border:1px solid rgba(255,255,255,0.1);background:rgba(203, 166, 247, 0.08);display:flex;align-items:center;justify-content:center;font-size:0.9rem;flex-shrink:0;`;
        const content = url
            ? `<img src="${esc(url)}?t=${Date.now()}" alt="">`
            : '<span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span>';
        return `<div style="${s}">${content}</div>`;
    };

    const fmtTime = (iso) => {
        const d = new Date(iso);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    // ── Notification sound (Web Audio API, no external file needed) ───────────
    function playNotificationSound() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const gain = ctx.createGain();
            gain.connect(ctx.destination);
            gain.gain.setValueAtTime(0, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.01);
            gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.12);
            gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.28);
            // Two-tone ping
            [880, 1320].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1);
                osc.connect(gain);
                osc.start(ctx.currentTime + i * 0.1);
                osc.stop(ctx.currentTime + i * 0.1 + 0.18);
            });
        } catch (_) { /* AudioContext not available */ }
    }

    // ── Visual + sound notification on the toggle button ─────────────────────
    function triggerMsgNotification() {
        playNotificationSound();
        if (!socialToggleBtn) return;
        // Pulse animation — remove then re-add class so it replays
        socialToggleBtn.classList.remove('incoming');
        void socialToggleBtn.offsetWidth; // force reflow
        socialToggleBtn.classList.add('incoming');
        // Auto-remove after animation ends
        const onEnd = () => { socialToggleBtn.classList.remove('incoming'); socialToggleBtn.removeEventListener('animationend', onEnd); };
        socialToggleBtn.addEventListener('animationend', onEnd);
    }

    // ── Init ─────────────────────────────────────────────────────────────────
    async function init() {
        // Wait for the global supabase client created in main.js
        let attempts = 0;
        while (!window._sbClient && attempts < 40) {
            await new Promise(r => setTimeout(r, 250));
            attempts++;
        }
        sb = window._sbClient;
        if (!sb) return; // supabase not configured, social disabled

        const { data: { session } } = await sb.auth.getSession();
        if (!session) return; // not logged in, social disabled

        currentUserId = session.user.id;
        bindDom();
        if (!socialWidget) return;

        // Load own profile
        const { data: prof } = await sb.from('profiles').select('*').eq('id', currentUserId).single();
        currentUserProfile = prof;

        // Show the widget
        if (socialWidget) socialWidget.style.display = 'block';

        await refreshFriendships();
        subscribeRealtime();
        wireUI();

        // Immediate sync in case main.js rendered leaderboard before social.js was ready
        syncAddFriendRequestButtons();
        window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
    }

    // ── Friendships ───────────────────────────────────────────────────────────
    async function refreshFriendships() {
        const { data, error } = await sb
            .from('friendships')
            .select('id, requester_id, addressee_id, status');
        if (error || !data) return;

        // Collect all peer IDs
        const peerIds = [...new Set(
            data.map(f => f.requester_id === currentUserId ? f.addressee_id : f.requester_id)
        )];

        let peerMap = {};
        if (peerIds.length > 0) {
            const { data: peers } = await sb
                .from('profiles')
                .select('id, username, avatar_url')
                .in('id', peerIds);
            if (peers) peers.forEach(p => { peerMap[p.id] = p; });
        }

        friendships = data.map(f => ({
            ...f,
            peer: peerMap[f.requester_id === currentUserId ? f.addressee_id : f.requester_id] || null
        }));

        renderFriendsList();
        renderRequestsList();
        updateBadges();
        refreshUnreadTotal();
        syncAddFriendRequestButtons();
        window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
    }

    // ── Render friends ────────────────────────────────────────────────────────
    function renderFriendsList() {
        if (!friendsList) return;
        const accepted = friendships.filter(f => f.status === 'accepted' && f.peer);

        if (accepted.length === 0) {
            friendsList.innerHTML = `<div class="social-empty">Todavía no tienes amigos.<small>Añade a alguien desde el ranking.</small></div>`;
            return;
        }

        friendsList.innerHTML = accepted.map(f => {
            const p = f.peer;
            const name = p ? esc(p.username) : 'ENTITY';
            const av = p && p.avatar_url ? `<img src="${esc(p.avatar_url)}?t=${Date.now()}" alt="">` : '<span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span>';
            return `
            <div class="social-item" data-peer-id="${f.peer.id}" onclick="window._socialOpenChat('${f.peer.id}')">
                <div class="social-item-avatar">${av}</div>
                <div class="social-item-info">
                    <div class="social-item-name">${name}</div>
                    <div class="social-item-sub unread" id="last-msg-${f.peer.id}"></div>
                </div>
                <span class="social-unread-dot" id="unread-dot-${f.peer.id}" style="display:none;" title="Sin leer"></span>
                <div class="social-item-actions">
                    <button class="soc-btn decline" onclick="event.stopPropagation();window._socialUnfriend(${f.id})" title="Eliminar amigo">✕</button>
                </div>
            </div>`;
        }).join('');

        // Load last messages + unread counts for each friend
        accepted.forEach(f => {
            loadLastMessage(f.peer.id);
            loadUnreadCount(f.peer.id);
        });
    }

    async function loadUnreadCount(peerId) {
        refreshUnreadTotal();
        const dot = document.getElementById(`unread-dot-${peerId}`);
        if (!dot || !sb || !currentUserId) return;
        const { count } = await sb
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('receiver_id', currentUserId)
            .eq('sender_id', peerId)
            .is('read_at', null);
        const n = count || 0;
        dot.style.display = n > 0 ? 'inline-block' : 'none';
        dot.textContent = n > 9 ? '9+' : String(n);
    }

    async function loadLastMessage(peerId) {
        const el = document.getElementById(`last-msg-${peerId}`);
        if (!el) return;
        const { data } = await sb
            .from('messages')
            .select('content, sender_id, created_at')
            .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${currentUserId})`)
            .order('created_at', { ascending: false })
            .limit(1);
        if (data && data.length > 0) {
            const m = data[0];
            const prefix = m.sender_id === currentUserId ? 'Tú: ' : '';
            el.textContent = prefix + m.content.slice(0, 28) + (m.content.length > 28 ? '…' : '');
        }
    }

    // ── Render requests ───────────────────────────────────────────────────────
    function renderRequestsList() {
        if (!requestsList) return;
        const pending = friendships.filter(f => f.status === 'pending' && f.addressee_id === currentUserId);
        const sent    = friendships.filter(f => f.status === 'pending' && f.requester_id === currentUserId);

        let html = '';

        if (pending.length > 0) {
            html += `<div class="social-section-label">Recibidas</div>`;
            html += pending.map(f => {
                const p = f.peer;
                const name = p ? esc(p.username) : 'ENTITY';
                const av = p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : '<span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span>';
                return `
                <div class="social-item">
                    <div class="social-item-avatar">${av}</div>
                    <div class="social-item-info">
                        <div class="social-item-name">${name}</div>
                        <div class="social-item-sub">quiere ser tu amigo</div>
                    </div>
                    <div class="social-item-actions">
                        <button type="button" class="soc-btn accept" onclick="window._socialRespond(${f.id},'accept')">Aceptar</button>
                        <button type="button" class="soc-btn decline" onclick="window._socialRespond(${f.id},'decline')" aria-label="Rechazar">✕</button>
                    </div>
                </div>`;
            }).join('');
        }

        if (sent.length > 0) {
            html += `<div class="social-section-label">Enviadas</div>`;
            html += sent.map(f => {
                const p = f.peer;
                const name = p ? esc(p.username) : 'ENTITY';
                return `
                <div class="social-item">
                    <div class="social-item-info">
                        <div class="social-item-name">${name}</div>
                        <div class="social-item-sub">pendiente de respuesta</div>
                    </div>
                    <div class="social-item-actions">
                        <button class="soc-btn decline" onclick="window._socialCancel(${f.id})">Cancelar</button>
                    </div>
                </div>`;
            }).join('');
        }

        requestsList.innerHTML = html || `<div class="social-empty">No tienes solicitudes pendientes.</div>`;
    }

    // ── Badges ────────────────────────────────────────────────────────────────
    function updateBadges() {
        const inbound = friendships.filter(f => f.status === 'pending' && f.addressee_id === currentUserId).length;
        if (tabReqBadge) {
            tabReqBadge.textContent = inbound;
            tabReqBadge.className = 'social-tab-badge' + (inbound > 0 ? ' visible' : '');
        }
        if (socialBadge) {
            const total = inbound + unreadTotal;
            socialBadge.textContent = total > 9 ? '9+' : total;
            socialBadge.className = 'social-badge' + (total > 0 ? ' visible' : '');
        }
    }

    let unreadTotal = 0;
    async function refreshUnreadTotal() {
        if (!sb || !currentUserId) return;
        const { count } = await sb
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('receiver_id', currentUserId)
            .is('read_at', null);
        unreadTotal = count || 0;
        updateBadges();
    }

    // ── Buscar usuarios ───────────────────────────────────────────────────────
    let searchTimer = null;
    function mountSearch() {
        const view = $id('social-requests-view');
        if (!view || $id('social-search-input')) return;
        const box = document.createElement('div');
        box.className = 'social-search';
        box.innerHTML =
            '<label class="social-section-label" for="social-search-input">Añadir amigo</label>' +
            '<input type="search" id="social-search-input" class="social-search__input" maxlength="32" autocomplete="off" placeholder="Nombre de usuario">' +
            '<div id="social-search-results"></div>';
        view.insertBefore(box, view.firstChild);
        $id('social-search-input').addEventListener('input', (e) => {
            clearTimeout(searchTimer);
            const q = e.target.value;
            searchTimer = setTimeout(() => searchUsers(q), 300);
        });
    }

    async function searchUsers(raw) {
        const out = $id('social-search-results');
        if (!out) return;
        // Solo los caracteres que puede tener un nombre de usuario.
        const q = String(raw || '').replace(/[^\w.-]/g, '').slice(0, 32);
        if (q.length < 2) { out.innerHTML = ''; return; }
        const { data, error } = await sb
            .from('profiles')
            .select('id, username, avatar_url')
            .ilike('username', '%' + q + '%')
            .neq('id', currentUserId)
            .order('username')
            .limit(6);
        const input = $id('social-search-input');
        if (input && input.value.replace(/[^\w.-]/g, '').slice(0, 32) !== q) return; // ya se ha escrito otra cosa
        if (error) { out.innerHTML = '<div class="social-empty">No se ha podido buscar.</div>'; return; }
        if (!data || !data.length) { out.innerHTML = '<div class="social-empty">Nadie con ese nombre.</div>'; return; }
        out.innerHTML = data.map((p) => {
            const state = window._socialGetFriendState(p.id);
            const av = p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : '<span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span>';
            const action = state === 'accepted' ? '<span class="social-item-sub">ya sois amigos</span>'
                : state === 'pending_out' ? '<span class="social-item-sub">solicitud enviada</span>'
                : state === 'pending_in' ? '<span class="social-item-sub">te ha enviado solicitud</span>'
                : `<button type="button" class="soc-btn accept" data-add-friend="${esc(p.id)}">Añadir</button>`;
            return `
            <div class="social-item">
                <div class="social-item-avatar">${av}</div>
                <div class="social-item-info"><div class="social-item-name">${esc(p.username)}</div></div>
                <div class="social-item-actions">${action}</div>
            </div>`;
        }).join('');
        out.querySelectorAll('[data-add-friend]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                await window._socialAddFriend(btn.dataset.addFriend, btn);
                searchUsers(q);
            });
        });
    }

    // ── Tabs ──────────────────────────────────────────────────────────────────
    let activeTab = 'friends';

    function switchTab(tab) {
        activeTab = tab;
        const friendsView   = $id('social-friends-view');
        const requestsView  = $id('social-requests-view');
        if (friendsView)  friendsView.style.display  = tab === 'friends' ? 'block' : 'none';
        if (requestsView) requestsView.style.display = tab === 'requests' ? 'block' : 'none';
        if (tabFriends)   tabFriends.classList.toggle('active', tab === 'friends');
        if (tabRequests)  tabRequests.classList.toggle('active', tab === 'requests');
    }

    // ── Panel toggle ──────────────────────────────────────────────────────────
    function togglePanel() {
        if (!socialPanel) return;
        const isOpen = socialPanel.classList.contains('open');
        if (isOpen) {
            closePanel();
        } else {
            socialPanel.classList.add('open');
            refreshFriendships();
        }
    }

    // ── Chat ──────────────────────────────────────────────────────────────────
    window._socialIsFriend = function (peerId) {
        return friendships.some((f) => f.status === 'accepted' && f.peer && f.peer.id === peerId);
    };

    window._socialOpenChat = async function (peerId) {
        activeChatPeerId = peerId;

        const friend = friendships.find(f => f.peer && f.peer.id === peerId);
        let peer = friend ? friend.peer : null;
        if (!peer && sb) {
            const { data: prof } = await sb.from('profiles').select('username, avatar_url').eq('id', peerId).maybeSingle();
            if (prof) peer = prof;
        }

        // Populate header
        if (chatPeerName) chatPeerName.textContent = peer ? peer.username : 'ENTITY';
        if (chatPeerAvatar) chatPeerAvatar.innerHTML = peer && peer.avatar_url
            ? `<img src="${esc(peer.avatar_url)}?t=${Date.now()}" alt="">`
            : '<span class="bxf-ico bxf-ico--operator bxf-ico--md" aria-hidden="true"></span>';

        // Open window
        if (chatWindow) chatWindow.classList.add('open');

        // Load history
        await loadChatHistory(peerId);

        // Subscribe to realtime for this conversation
        subscribeChat(peerId);

        const ci = chatComposer();
        ci && ci.focus();
    };

    window._socialFocusRequests = function () {
        if (socialPanel) socialPanel.classList.add('open');
        switchTab('requests');
        refreshFriendships();
    };

    async function loadChatHistory(peerId) {
        if (!chatMessages) return;
        chatMessages.innerHTML = '<div class="social-empty">Cargando…</div>';

        const { data, error } = await sb
            .from('messages')
            .select('id, sender_id, content, created_at')
            .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${currentUserId})`)
            .order('created_at', { ascending: true })
            .limit(80);

        if (error) { chatMessages.innerHTML = '<div class="social-empty">No se han podido cargar los mensajes.</div>'; return; }

        chatMessages.innerHTML = '';
        if (!data || data.length === 0) {
            chatMessages.innerHTML = '<div class="social-empty">Aún no hay mensajes.<small>Escribe el primero.</small></div>';
            return;
        }

        data.forEach(m => appendMessage(m));
        scrollChatToBottom();

        // Mark received as read
        await sb.from('messages')
            .update({ read_at: new Date().toISOString() })
            .is('read_at', null)
            .eq('receiver_id', currentUserId)
            .eq('sender_id', peerId);
        loadUnreadCount(peerId);
        window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
    }

    function appendMessage(m) {
        if (!chatMessages) return;
        const mine = m.sender_id === currentUserId;
        if (m.id != null && chatMessages.querySelector('[data-msg-id="' + m.id + '"]')) return; // ya está pintado
        const div = document.createElement('div');
        div.className = `chat-msg ${mine ? 'mine' : 'theirs'}`;
        div.dataset.msgId = m.id;
        div.innerHTML = `${esc(m.content)}<div class="chat-msg-time">${fmtTime(m.created_at)}</div>`;
        // Remove empty placeholder if present
        const empty = chatMessages.querySelector('.social-empty');
        if (empty) empty.remove();
        chatMessages.appendChild(div);
    }

    function scrollChatToBottom() {
        if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // Respaldo del tiempo real: mientras hay un chat abierto se piden los mensajes
    // nuevos cada pocos segundos. Los repetidos se descartan por su id.
    let chatPoll = null;
    async function pollChat() {
        const peerId = activeChatPeerId;
        if (!peerId || !chatMessages || document.hidden) return;
        const ids = [...chatMessages.querySelectorAll('[data-msg-id]')].map((el) => Number(el.dataset.msgId) || 0);
        const lastId = ids.length ? Math.max(...ids) : 0;
        const { data } = await sb
            .from('messages')
            .select('id, sender_id, content, created_at')
            .eq('sender_id', peerId)
            .eq('receiver_id', currentUserId)
            .gt('id', lastId)
            .order('id', { ascending: true })
            .limit(40);
        if (!data || !data.length || activeChatPeerId !== peerId) return;
        data.forEach((m) => appendMessage(m));
        scrollChatToBottom();
        await sb.from('messages').update({ read_at: new Date().toISOString() })
            .is('read_at', null).eq('receiver_id', currentUserId).eq('sender_id', peerId);
        loadUnreadCount(peerId);
    }

    function subscribeChat(peerId) {
        // Unsubscribe previous
        if (activeChatSub) { activeChatSub.unsubscribe(); activeChatSub = null; }
        clearInterval(chatPoll);
        chatPoll = setInterval(pollChat, 5000);

        activeChatSub = sb.channel(`chat-${currentUserId}-${peerId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'messages',
                filter: `receiver_id=eq.${currentUserId}`
            }, (payload) => {
                const m = payload.new;
                if (m.sender_id !== peerId) return;
                appendMessage(m);
                scrollChatToBottom();
                sb.from('messages').update({ read_at: new Date().toISOString() }).eq('id', m.id).then(() => {
                    loadUnreadCount(peerId);
                    window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
                });
            })
            .subscribe();
    }

    async function sendMessage() {
        const comp = chatComposer();
        if (!comp || !sb || !activeChatPeerId) return;
        const content = comp.value.trim();
        if (!content) return;

        comp.value = '';
        chatSendBtn && (chatSendBtn.disabled = true);

        const { data, error } = await sb.rpc('send_message', {
            p_receiver_id: activeChatPeerId,
            p_content: content
        });

        chatSendBtn && (chatSendBtn.disabled = false);

        if (error || !data || !data.ok) {
            comp.value = content;
            const hint = data && data.hint ? data.hint : (error ? error.message : 'Error desconocido');
            // Show inline error
            const errDiv = document.createElement('div');
            errDiv.style.cssText = 'text-align:center;color:#f38ba8;font-family:var(--font-mono);font-size:0.65rem;padding:4px;';
            errDiv.textContent = hint;
            chatMessages.appendChild(errDiv);
            setTimeout(() => errDiv.remove(), 3000);
            return;
        }

        // Optimistically append own message
        appendMessage({
            id: data.id,
            sender_id: currentUserId,
            content,
            created_at: new Date().toISOString()
        });
        scrollChatToBottom();
        loadLastMessage(activeChatPeerId);
        loadUnreadCount(activeChatPeerId);
        window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
    }

    // ── Friend actions ────────────────────────────────────────────────────────
    window._socialUnfriend = async function (friendshipId) {
        if (!confirm('¿Eliminar a este amigo?')) return;
        await sb.from('friendships').delete().eq('id', friendshipId);
        await refreshFriendships();
        if (activeChatPeerId) {
            const stillFriend = friendships.find(f => f.peer && f.peer.id === activeChatPeerId && f.status === 'accepted');
            if (!stillFriend) closeChatWindow();
        }
    };

    window._socialCancel = async function (friendshipId) {
        await sb.from('friendships').delete().eq('id', friendshipId);
        await refreshFriendships();
    };

    window._socialRespond = async function (friendshipId, action) {
        const { data, error } = await sb.rpc('respond_friend_request', {
            p_friendship_id: friendshipId,
            p_action: action
        });
        // Se refresca siempre: si falló, la lista vuelve a mostrar el estado real.
        await refreshFriendships();
        if (error || (data && data.ok === false)) {
            if (data && data.error === 'NOT_FOUND') {
                window.alert('Esa solicitud ya no existe: se canceló o es muy antigua.');
                return false;
            }
            const reason = (error && error.message) || (data && (data.error || data.message)) || '';
            window.alert('No se ha podido responder a la solicitud.' + (reason ? ' (' + reason + ')' : ''));
            return false;
        }
        window.dispatchEvent(new CustomEvent('bxf-notifications-updated'));
        return true;
    };

    // Public API for leaderboard "Add friend" button
    function friendUiLabels() {
        const lang = (typeof localStorage !== 'undefined' && (localStorage.getItem('lang') || 'en')) || 'en';
        if (lang === 'es') {
            return { pending: 'Pendiente…', friends: 'Amigos ✓', accept: 'Aceptar ✓' };
        }
        return { pending: 'Pending…', friends: 'Friends ✓', accept: 'Accept ✓' };
    }

    /** One button: leaderboard or public-profile add. Keeps +Add i18n via data-en/data-es until state changes (then data-bxf-skip-i18n). */
    function applyFriendRequestButtonState(btn) {
        if (!currentUserId) return;
        const peerId = btn.getAttribute('data-peer-id');
        if (!peerId) return;

        const isProfile = btn.classList.contains('bxf-pp-add');
        const rel = friendships.find(
            (f) =>
                (f.requester_id === currentUserId && f.addressee_id === peerId) ||
                (f.requester_id === peerId && f.addressee_id === currentUserId)
        );
        const L = friendUiLabels();
        const lang = (typeof localStorage !== 'undefined' && (localStorage.getItem('lang') || 'en')) || 'en';

        function setDefault() {
            btn.removeAttribute('data-bxf-skip-i18n');
            const h = btn.getAttribute(`data-${lang}`) || btn.getAttribute('data-en') || btn.getAttribute('data-es') || '—';
            btn.textContent = h;
            btn.disabled = false;
            if (isProfile) {
                btn.className = 'bxf-pp-add bxf-pp-add--wide';
                btn.onclick = null;
            } else {
                btn.className = 'lb-add-btn';
                btn.removeAttribute('onclick');
                btn.onclick = function (e) {
                    e.stopPropagation();
                    window._socialAddFriend(peerId, this);
                };
            }
        }

        if (!rel) {
            setDefault();
            return;
        }
        if (rel.status === 'accepted') {
            btn.setAttribute('data-bxf-skip-i18n', '1');
            btn.textContent = L.friends;
            btn.className = (isProfile ? 'bxf-pp-add bxf-pp-add--wide ' : 'lb-add-btn ') + 'friends';
            btn.disabled = true;
            btn.onclick = null;
        } else if (rel.status === 'pending') {
            if (rel.addressee_id === currentUserId) {
                btn.setAttribute('data-bxf-skip-i18n', '1');
                btn.textContent = L.accept;
                btn.className = (isProfile ? 'bxf-pp-add bxf-pp-add--wide ' : 'lb-add-btn ') + 'accept';
                btn.disabled = false;
                btn.onclick = (e) => {
                    e.stopPropagation();
                    window._socialRespond(rel.id, 'accept');
                };
            } else {
                btn.setAttribute('data-bxf-skip-i18n', '1');
                btn.textContent = L.pending;
                btn.className = (isProfile ? 'bxf-pp-add bxf-pp-add--wide ' : 'lb-add-btn ') + 'pending';
                btn.disabled = true;
                btn.onclick = null;
            }
        } else {
            setDefault();
        }
    }

    function syncAddFriendRequestButtons() {
        document
            .querySelectorAll('.lb-add-btn[data-peer-id], .bxf-pp-add[data-peer-id]')
            .forEach((b) => applyFriendRequestButtonState(b));
    }

    window._socialGetFriendState = function (peerId) {
        if (!currentUserId || !peerId) return 'none';
        const f = friendships.find(
            (x) =>
                (x.requester_id === currentUserId && x.addressee_id === peerId) ||
                (x.requester_id === peerId && x.addressee_id === currentUserId)
        );
        if (!f) return 'none';
        if (f.status === 'accepted') return 'accepted';
        if (f.status === 'pending') {
            return f.requester_id === currentUserId ? 'pending_out' : 'pending_in';
        }
        return 'none';
    };

    window._socialAddFriend = async function (addresseeId, btn) {
        if (!sb || !currentUserId || addresseeId === currentUserId) return;

        // Visual feedback
        if (btn) {
            btn.disabled = true;
            btn.textContent = '...';
        }

        // Check if relationship already exists
        const existing = friendships.find(
            (f) =>
                (f.requester_id === currentUserId && f.addressee_id === addresseeId) ||
                (f.requester_id === addresseeId && f.addressee_id === currentUserId)
        );

        if (existing) {
            if (btn) btn.disabled = false;
            syncAddFriendRequestButtons();
            return;
        }

        const { error } = await sb.from('friendships').insert({
            requester_id: currentUserId,
            addressee_id: addresseeId,
            status: 'pending'
        });

        if (error) {
            console.error('ADD_FRIEND_ERROR:', error);
            if (btn) btn.disabled = false;
            await refreshFriendships();
            syncAddFriendRequestButtons();
            return;
        }

        await refreshFriendships();
        syncAddFriendRequestButtons();
    };

    // ── Panel close / chat close ──────────────────────────────────────────────
    function closeChatWindow() {
        clearInterval(chatPoll);
        if (chatWindow) chatWindow.classList.remove('open');
        if (activeChatSub) { activeChatSub.unsubscribe(); activeChatSub = null; }
        activeChatPeerId = null;
    }

    // ── Realtime for friendship changes + global message notifications ────────
    function subscribeRealtime() {
        realtimeChannel = sb.channel(`social-${currentUserId}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'friendships',
                filter: `addressee_id=eq.${currentUserId}`
            }, (payload) => {
                if (payload.eventType === 'INSERT') triggerMsgNotification();
                refreshFriendships();
            })
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'friendships',
                filter: `requester_id=eq.${currentUserId}`
            }, () => { refreshFriendships(); })
            // Global new-message listener — only fires when chat with sender is NOT open
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'messages',
                filter: `receiver_id=eq.${currentUserId}`
            }, (payload) => {
                const m = payload.new;
                const chatIsOpenWithSender = activeChatPeerId === m.sender_id;
                if (!chatIsOpenWithSender) {
                    triggerMsgNotification();
                    loadLastMessage(m.sender_id);
                    loadUnreadCount(m.sender_id);
                    window.dispatchEvent(new CustomEvent('bxf-social-refresh'));
                }
            })
            .subscribe();
    }

    // Expose globally so main.js can call it after rendering leaderboard / public profile
    window._socialSyncLeaderboard = syncAddFriendRequestButtons;

    // ── Wire UI events ────────────────────────────────────────────────────────
    function wireUI() {
        const panelHeader = socialPanel ? socialPanel.querySelector('.social-panel-header') : null;
        let panelCloseBtn = $id('social-panel-close-btn');
        if (!panelCloseBtn && panelHeader) {
            panelCloseBtn = document.createElement('button');
            panelCloseBtn.id = 'social-panel-close-btn';
            panelCloseBtn.className = 'social-panel-close-btn';
            panelCloseBtn.type = 'button';
            panelCloseBtn.setAttribute('aria-label', 'Cerrar panel social');
            panelCloseBtn.textContent = '✕';
            panelHeader.appendChild(panelCloseBtn);
        }

        socialToggleBtn && socialToggleBtn.addEventListener('click', togglePanel);
        tabFriends && tabFriends.addEventListener('click', () => switchTab('friends'));
        tabRequests && tabRequests.addEventListener('click', () => switchTab('requests'));
        panelCloseBtn && panelCloseBtn.addEventListener('click', closePanel);

        chatBackBtn && chatBackBtn.addEventListener('click', () => {
            closeChatWindow();
        });
        chatCloseBtn && chatCloseBtn.addEventListener('click', () => {
            closeChatWindow();
            if (socialPanel) socialPanel.classList.remove('open');
        });

        document.addEventListener('click', (e) => {
            if (!socialPanel || !socialPanel.classList.contains('open')) return;
            const target = e.target;
            if (!target) return;
            if (socialPanel.contains(target)) return;
            if (socialToggleBtn && socialToggleBtn.contains(target)) return;
            if (chatWindow && chatWindow.contains(target)) return;
            closePanel();
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && socialPanel && socialPanel.classList.contains('open')) {
                closePanel();
            }
        });

        mountSearch();
        // Respaldo del tiempo real para solicitudes y mensajes sin leer.
        setInterval(() => { if (!document.hidden) refreshFriendships(); }, 45000);

        chatSendBtn && chatSendBtn.addEventListener('click', sendMessage);
        const comp = chatComposer();
        comp && comp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
        });
    }

    // ── Boot ──────────────────────────────────────────────────────────────────
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        // Slight delay to ensure main.js has registered _sbClient
        setTimeout(init, 600);
    }

})();
