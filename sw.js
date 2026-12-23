// sw.js — the offline shell. Cache the app once, serve it from the cache, and
// let a navigation fall back to the shell when the network is gone.
// Only same-origin GETs are touched: account and sync requests (a later stage)
// must always reach the network.

const CACHE = 'skillquest-shell-v3';

const ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './app/styles.css',
    './app/app.js',
    './app/config.js',
    './app/sync.js',
    './app/state.js',
    './app/ui.js',
    './app/dialogs.js',
    './app/dom.js',
    './app/i18n.js',
    './app/share.js',
    './app/io.js',
    './app/sound.js',
    './app/rewards.js',
    './app/install.js',
    './app/locales/ar.js',
    './app/locales/en.js',
    './app/locales/fr.js',
    './app/locales/es.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE).then((cache) =>
            Promise.all(
                ASSETS.map((url) =>
                    cache.add(url).catch(() => {
                        /* one missing file must not break the install */
                    })
                )
            )
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    let url;
    try {
        url = new URL(request.url);
    } catch (err) {
        return;
    }
    if (url.origin !== self.location.origin) return;
    if (url.pathname.indexOf('/api/') === 0) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
                    return response;
                })
                .catch(() =>
                    caches.match('./index.html').then((hit) => hit || caches.match('./'))
                )
        );
        return;
    }

    event.respondWith(
        caches.match(request).then((hit) => {
            if (hit) return hit;
            return fetch(request).then((response) => {
                if (response && response.ok && response.type === 'basic') {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
                }
                return response;
            });
        })
    );
});
