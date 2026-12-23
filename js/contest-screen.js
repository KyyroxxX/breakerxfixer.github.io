/*
 * Grabación de pantalla de un concurso (la usa js/contest-room.js).
 *
 * Solo en concursos con `screen_required`. El navegador pide permiso siempre y
 * enseña su propio aviso mientras se comparte; aquí se exige la pantalla
 * completa, no una pestaña ni una ventana. No se guarda vídeo: se sube una
 * imagen cada 5 s mientras la persona está fuera de la ventana y, dentro, cada
 * 15 s si ha cambiado algo (y al menos una por minuto, para saber que sigue).
 * Sin sonido y sin cámara.
 *
 * Los archivos van al almacén privado `contest-screens`:
 *   concurso/usuario/reto/sesión/hora-motivo.webp
 */
(function () {
    'use strict';
    const BUCKET = 'contest-screens';
    const EVERY_MS = 15000;
    const EVERY_AWAY_MS = 5000;
    const AT_LEAST_MS = 60000;
    const MAX_WIDTH = 1440;
    const MAX_QUEUE = 40;

    const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);

    /** ¿Ha compartido la pantalla entera? Firefox no siempre lo dice: se deduce por el tamaño. */
    function isWholeScreen(track) {
        const s = track.getSettings ? track.getSettings() : {};
        if (s.displaySurface) return s.displaySurface === 'monitor';
        return (s.width || 0) >= screen.width * 0.98 && (s.height || 0) >= screen.height * 0.98;
    }

    /** Reloj en un worker: el del navegador se frena cuando la pestaña no está a la vista. */
    function ticker(ms, fn) {
        try {
            const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),' + ms + ')'], { type: 'text/javascript' }));
            const w = new Worker(url);
            w.onmessage = fn;
            URL.revokeObjectURL(url);
            return () => w.terminate();
        } catch (_) {
            const id = setInterval(fn, ms);
            return () => clearInterval(id);
        }
    }

    /**
     * opts: { sb, userId, contestId, code, session, onStop(), onTrouble(bool) }
     * start() → 'ok' | 'denied' | 'not-screen' | 'unsupported'
     */
    function create(opts) {
        const folder = [opts.contestId, opts.userId, String(opts.code).replace(/[^A-Za-z0-9_-]/g, '_'), opts.session].join('/');
        const canvas = document.createElement('canvas');
        const tiny = document.createElement('canvas');
        tiny.width = 160;
        tiny.height = 90;
        let track = null;
        let reader = null;
        let latest = null;     // último fotograma (VideoFrame) en navegadores que lo permiten
        let video = null;      // alternativa: un <video> que nunca se ve
        let stopTicker = null;
        let away = false;
        let lastShot = 0;
        let lastUpload = 0;
        let lastThumb = null;
        let uploading = null;
        let usedAt = 0;
        const queue = [];

        const dropFrame = () => { if (latest) { latest.close(); latest = null; } };

        async function openSource(stream) {
            if (window.MediaStreamTrackProcessor) {
                // Funciona también con la pestaña en segundo plano, que es cuando más importa.
                reader = new window.MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader();
                const mine = reader;
                (async () => {
                    for (;;) {
                        const { value, done } = await mine.read();
                        if (done) return;
                        dropFrame();
                        latest = value;
                    }
                })().catch(() => {});
                for (let i = 0; i < 40 && !latest; i++) await new Promise((r) => setTimeout(r, 50));
                return;
            }
            video = document.createElement('video');
            video.muted = true;
            video.playsInline = true;
            video.srcObject = stream;
            await video.play().catch(() => {});
        }

        function draw() {
            const src = latest || video;
            const w = latest ? latest.displayWidth : (video ? video.videoWidth : 0);
            const h = latest ? latest.displayHeight : (video ? video.videoHeight : 0);
            if (!src || !w || !h) return false;
            const k = Math.min(1, MAX_WIDTH / w);
            canvas.width = Math.round(w * k);
            canvas.height = Math.round(h * k);
            canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
            return true;
        }

        /** Parte de la imagen que ha cambiado desde la última subida (0 a 1). */
        function changed() {
            const g = tiny.getContext('2d', { willReadFrequently: true });
            g.drawImage(canvas, 0, 0, tiny.width, tiny.height);
            const now = g.getImageData(0, 0, tiny.width, tiny.height).data;
            if (!lastThumb) return { ratio: 1, now };
            let diff = 0;
            for (let i = 0; i < now.length; i += 4) {
                if (Math.abs(now[i] - lastThumb[i]) + Math.abs(now[i + 1] - lastThumb[i + 1]) + Math.abs(now[i + 2] - lastThumb[i + 2]) > 24) diff++;
            }
            return { ratio: diff / (now.length / 4), now };
        }

        const toBlob = (type, q) => new Promise((r) => canvas.toBlob(r, type, q));

        async function shoot(kind, force) {
            if (!track || track.readyState !== 'live') return;
            const now = Date.now();
            lastShot = now;
            if (!draw()) return;
            const c = changed();
            if (!force && c.ratio < 0.002 && now - usedAt < AT_LEAST_MS) return;
            usedAt = now;
            lastThumb = c.now;
            let blob = await toBlob('image/webp', 0.55);
            let ext = 'webp';
            if (!blob || blob.type !== 'image/webp') { blob = await toBlob('image/jpeg', 0.5); ext = 'jpg'; }
            if (!blob) return;
            if (queue.length >= MAX_QUEUE) queue.shift();
            queue.push({ path: folder + '/' + now + '-' + kind + '.' + ext, blob });
        }

        /** Sube lo pendiente. Si falla, se queda en la cola y se reintenta en el siguiente turno. */
        function flush() {
            if (uploading) return uploading;
            uploading = (async () => {
                while (queue.length) {
                    const item = queue[0];
                    const { error } = await opts.sb.storage.from(BUCKET)
                        .upload(item.path, item.blob, { contentType: item.blob.type, upsert: false });
                    // «ya existe»: llegó en un intento anterior.
                    if (error && !/exist|duplicate/i.test(String(error.message))) throw error;
                    if (queue[0] === item) queue.shift();
                    lastUpload = Date.now();
                }
            })().catch(() => {}).then(() => {
                uploading = null;
                opts.onTrouble(queue.length > 0 && Date.now() - lastUpload > 60000);
            });
            return uploading;
        }

        function release() {
            if (stopTicker) stopTicker();
            stopTicker = null;
            if (reader) reader.cancel().catch(() => {});
            reader = null;
            dropFrame();
            if (video) { video.srcObject = null; video = null; }
            if (track) { track.onended = null; track.stop(); }
            track = null;
        }

        async function start() {
            if (!supported()) return 'unsupported';
            let stream;
            try {
                stream = await navigator.mediaDevices.getDisplayMedia({
                    video: { displaySurface: 'monitor', frameRate: { max: 5 } },
                    audio: false,
                    monitorTypeSurfaces: 'include',
                    selfBrowserSurface: 'exclude',
                    surfaceSwitching: 'exclude'
                });
            } catch (_) {
                return 'denied';
            }
            const t = stream.getVideoTracks()[0];
            if (!t || !isWholeScreen(t)) {
                stream.getTracks().forEach((x) => x.stop());
                return 'not-screen';
            }
            release();
            track = t;
            track.onended = () => { release(); opts.onStop(); };
            lastUpload = Date.now();
            lastThumb = null;
            await openSource(stream);
            if (!track) return 'denied'; // ha dejado de compartir mientras arrancaba
            await shoot('start', true);
            flush();
            stopTicker = ticker(1000, async () => {
                if (Date.now() - lastShot >= (away ? EVERY_AWAY_MS : EVERY_MS)) await shoot(away ? 'away' : 'tick', away);
                if (queue.length) flush();
            });
            return 'ok';
        }

        return {
            start,
            stop: release,
            active: () => !!track && track.readyState === 'live',
            setAway(value) {
                away = value;
                // Al salir se espera un momento, para que ya se vea adónde ha ido.
                if (value) lastShot = Math.min(lastShot, Date.now() - EVERY_AWAY_MS + 1500);
            },
            /** Captura inmediata y espera a que llegue (antes de enviar al juez). */
            async now(kind) {
                await shoot(kind, true);
                for (let i = 0; i < 3 && queue.length; i++) await flush();
                return queue.length === 0;
            }
        };
    }

    window.BXFScreen = { create, supported, isWholeScreen };
})();
