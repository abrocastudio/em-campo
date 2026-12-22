// Service worker da edição. Gerado por tools/build.py: não editar em dist/.
const VERSION = 'f6ffaf8b23c1';
const CACHE = 'emcampo-' + VERSION;
const FILES = [{"u":"css/app.css","size":21672,"sha256":"162bbe0c38deae8e70163da3cca6d88745491f15e5dd8933b0483c87b37e186f","group":"app"},{"u":"data/edition.json","size":1034,"sha256":"1f07e89ee34f24d0e6989dbe871b1b6ec377a9e90de25176a1fa0e42c08583b9","group":"roteiro"},{"u":"data/geo/detail.json","size":369894,"sha256":"df979fdc94938bfef451b3afd0c26e63e67aef4162594e69081952ac02cc4597","group":"mapa"},{"u":"data/geo/manifest.json","size":2392,"sha256":"af089bdb135bcad67a733293ca0530eae701ba2f17d71bec6c766815ecc1a28d","group":"mapa"},{"u":"data/geo/overview.json","size":59898,"sha256":"5d034a3cee6630cc53dd44473f7eacd0534b3bfa20d7d62fd04fcc6703ef8b87","group":"mapa"},{"u":"data/geo/points.json","size":4049,"sha256":"b8076b55c2c792058679dd53539b21fadd64b6420e12fd7650f3d82575536e78","group":"mapa"},{"u":"data/geo/routes.json","size":1345,"sha256":"d1b4fb21a90efb5e7fcc0c384725114825732d0a0597dc68e9a396d6cf8717d5","group":"mapa"},{"u":"data/santiago.json","size":9205,"sha256":"41d4a28d7471329f22dea04833c3aaca2b34aa482e48bfc9aa237578ad6af3d7","group":"roteiro"},{"u":"fonts/Archivo-var-italic.woff2","size":101676,"sha256":"d63de74ee5ad92cd506c8dd0f795e84bd084aea8eef90173b5d2464096c5fa4a","group":"fontes"},{"u":"fonts/Archivo-var.woff2","size":90104,"sha256":"e3a28eade21a900c7155a247757f4b2834c07bb7ef07ad7efa55cebaac1e8f5e","group":"fontes"},{"u":"fonts/IBMPlexMono-500.woff2","size":14904,"sha256":"6e618344335cc436ffd25deba4f4cb5a60ca6c3a4832e67f236ca43922f74eea","group":"fontes"},{"u":"fonts/IBMPlexMono-600.woff2","size":15588,"sha256":"cecb8f0bc58b996a828bc0a23e2814e4acec33f0f531adf565c0248e242061e1","group":"fontes"},{"u":"icons/icon-180.png","size":1117,"sha256":"be71ecd1b9c4bcc98946db26de5122d2daef40791cff877b3e5e047729d73657","group":"app"},{"u":"icons/icon-192.png","size":1207,"sha256":"ff152be56b27ecfc6c1053df50853bb82a0c2b6b130d52c7a2dc3c047727bde2","group":"app"},{"u":"icons/icon-512.png","size":4240,"sha256":"29fedb878ffcc68725361a52ab0f388eaf4c30838a1b384c43160db9af6e8a52","group":"app"},{"u":"icons/icon.svg","size":490,"sha256":"ca6ceebaca856b0e878c7c013d6d15a54691469640f987c04672951f578afc4a","group":"app"},{"u":"index.html","size":2212,"sha256":"3073c49129c420e2ec394ef1c7deec62cbb7c7735c35a7fa45f62b009fcc1d02","group":"app"},{"u":"js/app.js","size":38626,"sha256":"dbedfb8f53ef0d5595fcc1b741034bd8422973a22d611733a2a835fb93697f0f","group":"app"},{"u":"js/art.js","size":7670,"sha256":"89279004fddeb5bb6d75b011b5104edc3baec1ffbdc51b45691469227122ec73","group":"app"},{"u":"js/atelie.js","size":15988,"sha256":"39181fe33e6208d1e0584b51a056d6827a65cead4d82f2c4c3946ae81afec909","group":"app"},{"u":"js/core.js","size":13483,"sha256":"f9096ddde5551fdb7477c562820d2e0dd89e76c05a68d72f236bac95f3060397","group":"app"},{"u":"js/ctx.js","size":4450,"sha256":"73de43d39c83dc231ef8d78afd27096d80d93ca73971a39adbaf0389fcdeca72","group":"app"},{"u":"js/guardar.js","size":16365,"sha256":"3d774ad83cecf51a0abc9795fd37f800d285447fa8cd4b046286174623b7e3cf","group":"app"},{"u":"js/mapa.js","size":25300,"sha256":"9ac6adbbbd9a48edd5a0a83d58bd68cb8dcb0f1005e59629a62b52b99fa2ddba","group":"app"},{"u":"js/photos.js","size":3498,"sha256":"31008eb3fdaac1067af3c8ed9981a37e5d5c6de15496c718421def11b2cf06cb","group":"app"},{"u":"js/store.js","size":2597,"sha256":"aaaef85603412d10e532259dfe8c39f20f2151ffacb3251dba223183e7427507","group":"app"},{"u":"js/zip.js","size":3577,"sha256":"39bfb31a2244f09037bf66cf8a1d067fca23d522939b27b02f987cb493458b7b","group":"app"},{"u":"manifest.webmanifest","size":538,"sha256":"265d3d6a9fff9694c9f5c3d21b4f6801a70104ccc3e9942d1550ff576eb128c3","group":"app"},{"u":"precache.json","size":3669,"sha256":"8f055c4e2c878be3282b5d880121999a60e1e7296ec85f4da2e759fe24d756e3","group":"app"}]; // [{u, size, sha256, group}]
const CORE = FILES.filter(f => f.group !== 'mapa');
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
async function fetchInto(cache, f) {
  const r = await fetch(new Request(f.u, { cache: 'no-store' }));
  if (!r.ok) throw new Error(f.u + ' ' + r.status);
  const buf = await r.clone().arrayBuffer();
  if (await sha(buf) !== f.sha256) throw new Error('integridade ' + f.u);
  await cache.put(f.u, r);
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Se qualquer recurso essencial falhar, a instalação falha e a edição anterior continua valendo.
    for (const f of CORE) { if (!(await cache.match(f.u))) await fetchInto(cache, f); }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const old = (await caches.keys()).filter(k => k.startsWith('emcampo-') && k !== CACHE);
    // Aproveita o que a edição anterior já tinha baixado (por exemplo o mapa), conferindo a integridade.
    for (const f of FILES) {
      if (await cache.match(f.u)) continue;
      for (const k of old) { const r = await (await caches.open(k)).match(f.u); if (r) { try { if (await sha(await r.clone().arrayBuffer()) === f.sha256) { await cache.put(f.u, r); break; } } catch (_) { } } }
    }
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const base = new URL('./', self.registration.scope).pathname;
    let key = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
    if (key === '' || req.mode === 'navigate') key = 'index.html';
    const hit = await cache.match(key);
    if (hit) return hit;
    try { return await fetch(req); }
    catch (_) { return new Response('Sem rede e sem cópia local de ' + key, { status: 504, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  })());
});
self.addEventListener('message', e => { if (e.data === 'version' && e.source) e.source.postMessage({ version: VERSION }); });
