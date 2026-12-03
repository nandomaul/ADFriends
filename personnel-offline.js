const files = ["index.html"];
const release = "PER-123";
const indexHash = "14c2dfeead1873ebf5680f85f23ff9fede53f02e7c4851778a1c8f863c921aff";
const scope = new URL(self.registration.scope);
const prefix = `personnel-shell:${scope.pathname}:`;
const key = prefix + "cadf55ff669981ec2074";
const urls = new Set(files.map(file => new URL(file, scope).href));
const indexUrl = new URL('index.html', scope);
const assets = new URL('assets/', scope);
const priorCaches = async () => (await caches.keys()).filter(name => name.startsWith(prefix) && name !== key);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const index = await fetch(indexUrl, { cache: 'reload' });
    if (!index.ok) throw new Error('Halaman utama belum tersedia untuk mode offline.');
    const digest = await crypto.subtle.digest('SHA-256', await index.clone().arrayBuffer());
    const actualHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (actualHash !== indexHash) throw new Error('Halaman utama dan service worker berbeda versi.');

    const cache = await caches.open(key);
    const previousKey = (await priorCaches()).at(-1);
    const previousCache = previousKey ? await caches.open(previousKey) : undefined;
    const downloads = await Promise.all([...urls].filter(url => url !== indexUrl.href).map(async url => {
      const reused = await previousCache?.match(url);
      if (!reused) return new Request(url, { cache: 'force-cache' });
      await cache.put(url, reused);
    }));
    await cache.addAll(downloads.filter(Boolean));
    await cache.put(indexUrl.href, index);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const previous = await priorCaches();
    // Leave one prior shell's assets for tabs that still have that build open.
    await Promise.all(previous.slice(0, -1).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'personnel-release') {
    event.waitUntil(caches.match(indexUrl.href, { cacheName: key }).then(index => event.ports[0]?.postMessage(index ? release : null)));
  }
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.origin === scope.origin && (url.pathname === indexUrl.pathname || url.pathname === scope.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response.ok) return response;
      } catch { /* Use the previously installed application shell. */ }
      return (await (await caches.open(key)).match(indexUrl.href)) ?? Response.error();
    })());
  } else if (urls.has(url.href)) {
    event.respondWith((async () => (await (await caches.open(key)).match(request)) ?? fetch(request))());
  } else if (url.origin === assets.origin && url.pathname.startsWith(assets.pathname)) {
    event.respondWith((async () => {
      const previous = await priorCaches();
      for (const name of previous.reverse()) {
        const response = await (await caches.open(name)).match(request);
        if (response) return response;
      }
      return fetch(request);
    })());
  }
});
