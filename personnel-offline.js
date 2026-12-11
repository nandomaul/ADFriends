const files = ["assets/ADFriends_Chinese-Bdg152Fy.pdf","assets/ADFriends_English-DGsyCqJ7.pdf","assets/ADFriends_Indonesia-CW4Cbg4D.pdf","assets/PdfWorkspace-B_YzJ7kJ.js","assets/PdfWorkspace-Ci2QC5xn.css","assets/Tools-0QN0Vu3-.js","assets/access-art-rssLlIml.webp","assets/adf-demo-portraits-dLmOYBR4.webp","assets/adf-demo-portraits-expanded-8BRPGbf0.webp","assets/adf-demo-team-cbcozHDB.webp","assets/adf-directory-portraits-D80q8mZl.webp","assets/adf-favicon-Djc1yRPD.png","assets/adf-formal-wallpaper-BDWmtr6h.webp","assets/adf-mark-BSAUPPob.webp","assets/adf-personnel-text-sc.ttf-U3g5_Ut-.zlib","assets/adf-personnel-text-sc.ttf-iooGZSVt.js","assets/adf-sidebar-mark-D7A9HVvL.webp","assets/agent-actions-BEEtNW8l.webp","assets/agent-welcome-pulse-CtuHxSQN.webp","assets/agent-welcome-pulse-still-Efpv0pxI.webp","assets/approval-Bqz0cf6_.png","assets/approval-Dkr1rQKv.webp","assets/approval@2x-Cz-nB5aa.webp","assets/archive-BJuTIKQi.webp","assets/archive-category-1-BY_bIrk2.webp","assets/archive-category-2-DdR4T19U.webp","assets/archive-category-3-BVpb1hmQ.webp","assets/archive@2x-CsqZVgR3.webp","assets/calendar-CTAwSfpn.webp","assets/calendar@2x-CQSiVDxM.webp","assets/contract-sikwv2Fx.png","assets/documentTools-CymVckOa.js","assets/documentTools.worker-CtlhDbRw.js","assets/draft-C9m9An9Q.webp","assets/draft@2x-zAogZEZS.webp","assets/firebaseOfflineSdk-DryEsIMM.js","assets/fontkit.es-DM6Cy_gE.js","assets/index-BQYef9yk.css","assets/index-DhgTOOZy.js","assets/pdf.worker.min-C8PGFc0r.mjs","assets/pdfEditor-DlhtBUyB.js","assets/pdfReader-Boi4YZvw.js","assets/pdfToWord-DRC6Tn3m.js","assets/people-DU-1udQa.png","assets/personnel-team-photo-BvpN7yLO.webp","assets/personnel-team-popup-B-tbJ0iD.webp","assets/progress-PqEy6WyG.webp","assets/progress@2x-DVvaGFRi.webp","assets/resources-J9Ggdfux.zip","assets/stamp-mRTNPSsh.png","assets/tool-compress-D5R5uW7D.webp","assets/tool-edit-DcDVKHE3.webp","assets/tool-extract-C3xAzf53.webp","assets/tool-merge-D9XQXuS6.webp","assets/tool-resize-DSsJ9a8P.webp","assets/tool-sign-Wbs475mO.webp","assets/tool-word-CeBUWXfR.webp","assets/tool-zip-A3IOwXOD.webp","assets/tools-Eq6Qnigw.webp","assets/tools@2x-BMVG_hL-.webp","assets/vault-category-1-CbGMMcBR.webp","assets/vault-category-2-DbtQVDxD.webp","assets/vault-category-3-CvAvhW9X.webp","index.html"];
const release = "PER-167";
const indexHash = "9b1716e9ddaa9c83693a6975e7ac26004a35b2a6c7c9f74f8a8ffdc0d7946828";
const scope = new URL(self.registration.scope);
const prefix = `personnel-shell:${scope.pathname}:`;
const key = prefix + "f9eb9a7594e3a1068f4e";
const urls = new Set(files.map(file => new URL(file, scope).href));
const indexUrl = new URL('index.html', scope);
const assets = new URL('assets/', scope);
// Precache and module requests can carry different Origin headers for the same built asset.
const assetMatch = { ignoreVary: true };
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
      const reused = await previousCache?.match(url, assetMatch);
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
    event.respondWith((async () => {
      const cache = await caches.open(key);
      return (await cache.match(request, url.href === indexUrl.href ? undefined : assetMatch)) ?? fetch(request);
    })());
  } else if (url.origin === assets.origin && url.pathname.startsWith(assets.pathname)) {
    event.respondWith((async () => {
      const previous = await priorCaches();
      for (const name of previous.reverse()) {
        const response = await (await caches.open(name)).match(request, assetMatch);
        if (response) return response;
      }
      return fetch(request);
    })());
  }
});
