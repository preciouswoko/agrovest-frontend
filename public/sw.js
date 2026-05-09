/* AgroVest Service Worker - plain JavaScript (no TypeScript syntax) */

const CACHE_VERSION = 'agrovest-v1';
const STATIC_CACHE  = CACHE_VERSION + '-static';
const API_CACHE     = CACHE_VERSION + '-api';
const SHELL_CACHE   = CACHE_VERSION + '-shell';
const SYNC_TAG      = 'agrovest-sync';

const STATIC_PATTERNS = [
  /\/_next\/static\//,
  /\/fonts\.googleapis\.com/,
  /\/fonts\.gstatic\.com/,
];

const NEVER_CACHE = [
  /\/api\/auth\//,
  /\/api\/sync\//,
  /\/hubs\//,
];

const API_CACHE_PATTERNS = [
  /\/api\/farms/,
  /\/api\/loans/,
  /\/api\/alerts/,
  /\/api\/analytics/,
  /\/api\/cooperatives/,
  /\/api\/marketplace\/inventory/,
];

/* ── Install ── */
self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function(cache) {
        return cache.addAll(['/', '/login']).catch(function() {});
      })
      .then(function() { return self.skipWaiting(); })
  );
});

/* ── Activate ── */
self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys
          .filter(function(k) { return !k.startsWith(CACHE_VERSION); })
          .map(function(k) { return caches.delete(k); })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

/* ── Fetch ── */
self.addEventListener('fetch', function(e) {
  var url = new URL(e.request.url);

  if (!url.protocol.startsWith('http')) return;

  if (NEVER_CACHE.some(function(p) { return p.test(url.pathname); })) return;

  if (STATIC_PATTERNS.some(function(p) { return p.test(url.href); })) {
    e.respondWith(cacheFirst(e.request, STATIC_CACHE));
    return;
  }

  if (e.request.method === 'GET' &&
      API_CACHE_PATTERNS.some(function(p) { return p.test(url.pathname); })) {
    e.respondWith(networkFirstWithCache(e.request, API_CACHE));
    return;
  }

  if (['POST','PATCH','PUT','DELETE'].indexOf(e.request.method) !== -1 &&
      url.pathname.startsWith('/api/')) {
    e.respondWith(networkOrQueue(e.request));
    return;
  }

  if (e.request.mode === 'navigate') {
    e.respondWith(navigationHandler(e.request));
    return;
  }
});

/* ── Background Sync ── */
self.addEventListener('sync', function(e) {
  if (e.tag === SYNC_TAG) {
    e.waitUntil(triggerClientSync());
  }
});

function triggerClientSync() {
  return self.clients.matchAll({ type: 'window' }).then(function(clients) {
    clients.forEach(function(client) {
      client.postMessage({ type: 'SW_SYNC_TRIGGER' });
    });
  });
}

/* ── Push Notifications ── */
self.addEventListener('push', function(e) {
  if (!e.data) return;
  var data = e.data.json();
  e.waitUntil(
    self.registration.showNotification(data.title || 'AgroVest Alert', {
      body:  data.body  || '',
      icon:  '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag:   data.tag   || 'agrovest',
      data:  { url: data.url || '/dashboard/alerts' },
    })
  );
});

self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  e.waitUntil(
    self.clients.openWindow(e.notification.data && e.notification.data.url
      ? e.notification.data.url
      : '/dashboard/alerts')
  );
});

/* ── Strategies ── */
function cacheFirst(request, cacheName) {
  return caches.match(request).then(function(cached) {
    if (cached) return cached;
    return fetch(request).then(function(response) {
      if (response.ok) {
        caches.open(cacheName).then(function(cache) { cache.put(request, response.clone()); });
      }
      return response;
    });
  });
}

function networkFirstWithCache(request, cacheName) {
  return fetch(request).then(function(response) {
    if (response.ok) {
      var headers = new Headers(response.headers);
      headers.set('sw-cached-at', Date.now().toString());
      response.clone().blob().then(function(body) {
        var toCache = new Response(body, {
          status: response.status,
          statusText: response.statusText,
          headers: headers,
        });
        caches.open(cacheName).then(function(cache) { cache.put(request, toCache); });
      });
    }
    return response;
  }).catch(function() {
    return caches.match(request).then(function(cached) {
      if (cached) return cached;
      return offlineFallback();
    });
  });
}

function networkOrQueue(request) {
  return fetch(request).catch(function() {
    if (self.registration.sync) {
      self.registration.sync.register(SYNC_TAG).catch(function() {});
    }
    return new Response(
      JSON.stringify({
        success: false,
        queued: true,
        message: 'You are offline. This action has been queued and will sync when you reconnect.',
      }),
      {
        status: 202,
        headers: {
          'Content-Type': 'application/json',
          'x-agrovest-queued': 'true',
        },
      }
    );
  });
}

function navigationHandler(request) {
  return fetch(request).then(function(response) {
    if (response.ok) {
      caches.open(SHELL_CACHE).then(function(cache) { cache.put(request, response.clone()); });
    }
    return response;
  }).catch(function() {
    return caches.match(request)
      .then(function(c) { return c || caches.match('/'); })
      .then(function(c) { return c || offlineFallback(); });
  });
}

function offlineFallback() {
  return new Response(
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>AgroVest \u2014 Offline</title>' +
    '<style>body{margin:0;font-family:system-ui,sans-serif;background:#0f1a0f;color:#e8f0e8;' +
    'display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center}' +
    '.card{background:#1a2a1a;border:1px solid #2d4a2d;border-radius:16px;padding:2rem;max-width:360px}' +
    'h1{font-size:1.25rem;margin:.5rem 0}p{color:#5a7a5a;font-size:.9rem}</style>' +
    '</head><body><div class="card">' +
    '<div style="font-size:2.5rem">&#127807;</div>' +
    '<h1>You\'re offline</h1>' +
    '<p>Any changes you make will be saved locally and synced automatically when you reconnect.</p>' +
    '</div></body></html>',
    { status: 200, headers: { 'Content-Type': 'text/html' } }
  );
}
