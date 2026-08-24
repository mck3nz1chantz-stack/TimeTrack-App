/* TimeTrack v4.2.9 — app-shell + offline data cache for GitHub Pages / home-screen install */
const CACHE_NAME = 'timetrack-v4.2.9-cache';
const OFFLINE_DATA_PATH = './__offline-data__/snapshot.json';
const SHELL_ASSETS = [
    './',
    './index.html',
    './TimeTrackv4.html',
    './timetrack-v4.js',
    './manifest.json',
    './sw.js',
    './icons/icon-192.svg',
    './icons/icon-512.svg',
    './assets/tt-logo.svg',
    './assets/tt-mark.svg'
];
const CDN_CACHE = 'timetrack-v4.2.9-cdn-cache';
const CDN_HOSTS = new Set([
    'cdn.tailwindcss.com',
    'cdnjs.cloudflare.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
]);

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== CDN_CACHE).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data?.type !== 'CACHE_OFFLINE_DATA') return;
    const body = JSON.stringify(event.data.payload || {});
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            cache.put(OFFLINE_DATA_PATH, new Response(body, {
                headers: { 'Content-Type': 'application/json' }
            }))
        )
    );
});

function isHtmlRequest(request) {
    if (request.mode === 'navigate') return true;
    const accept = request.headers.get('accept') || '';
    return accept.includes('text/html');
}

function isCdnRequest(url) {
    return CDN_HOSTS.has(url.hostname);
}

function cacheResponse(cacheName, request, response) {
    if (!response || response.status !== 200) return;
    const type = response.type;
    if (type !== 'basic' && type !== 'cors') return;
    const clone = response.clone();
    caches.open(cacheName).then((cache) => cache.put(request, clone));
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    const networkFetch = fetch(request)
        .then((response) => {
            cacheResponse(CACHE_NAME, request, response);
            return response;
        })
        .catch(() => null);
    return cached || networkFetch || caches.match('./TimeTrackv4.html');
}

async function networkFirstWithCache(request, cacheName) {
    try {
        const response = await fetch(request);
        cacheResponse(cacheName, request, response);
        return response;
    } catch (_) {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw _;
    }
}

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);

    if (url.origin === self.location.origin && url.pathname.endsWith('/__offline-data__/snapshot.json')) {
        event.respondWith(
            caches.match(OFFLINE_DATA_PATH).then((cached) => {
                if (cached) return cached;
                return new Response('{}', { headers: { 'Content-Type': 'application/json' } });
            })
        );
        return;
    }

    if (isCdnRequest(url)) {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                const networkFetch = fetch(event.request)
                    .then((response) => {
                        cacheResponse(CDN_CACHE, event.request, response);
                        return response;
                    })
                    .catch(() => cached);
                return cached || networkFetch;
            })
        );
        return;
    }

    if (url.origin !== self.location.origin) return;

    if (url.pathname.endsWith('.js') || url.pathname.endsWith('/sw.js')) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    cacheResponse(CACHE_NAME, event.request, response);
                    return response;
                })
                .catch(() => caches.match(event.request).then((cached) => cached || fetch(event.request)))
        );
        return;
    }

    if (isHtmlRequest(event.request)) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    cacheResponse(CACHE_NAME, event.request, response);
                    return response;
                })
                .catch(() => caches.match(event.request).then((cached) =>
                    cached || caches.match('./TimeTrackv4.html') || caches.match('./index.html')
                ))
        );
        return;
    }

    event.respondWith(staleWhileRevalidate(event.request));
});