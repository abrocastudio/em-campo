// Mapa local desenhado em canvas a partir de vetores do OSM guardados no aparelho. Sem tiles, sem rede.
import * as C from './core.js';
import { ctx, $, on, toast } from './ctx.js';
const { esc, pad2, fmtHM } = C;
const M = { ready: false, failed: '', mode: 'ruas', layers: { est: true, par: true, rota: true }, cx: 0, cy: 0, s: .2, w: 0, h: 0, sel: null, gps: null, gpsMsg: '', built: false, raf: 0, moving: false };
let G = null; // geometria decodificada
const K = 111320; let lon0 = 0, lat0 = 0, kx = 1;
const X = lon => (lon - lon0) * kx, Y = lat => -(lat - lat0) * K;
function dec(d) { const n = d.length / 2, a = new Float32Array(d.length); let x = 0, y = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { x += d[2 * i]; y += d[2 * i + 1]; const px = X(x / 1e5), py = Y(y / 1e5); a[2 * i] = px; a[2 * i + 1] = py; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } return { a, b: [x0, y0, x1, y1] }; }
const pairs = d => { const a = new Float32Array(d.length); for (let i = 0; i < d.length; i += 2) { a[i] = X(d[i] / 1e5); a[i + 1] = Y(d[i + 1] / 1e5); } return a; };

async function load() {
  if (G || M.failed) return;
  try {
    const j = async u => { const r = await fetch(ctx.E.geo + u); if (!r.ok) throw new Error(u); return r.json(); };
    const [d, o, p, r, man] = await Promise.all([j('detail.json'), j('overview.json'), j('points.json'), j('routes.json'), j('manifest.json')]);
    const [W, S, E, N] = d.bbox; lon0 = (W + E) / 2; lat0 = (S + N) / 2; kx = K * Math.cos(lat0 * Math.PI / 180);
    const cls = [[], [], [], [], [], []]; for (const [c, n, line] of d.roads) cls[c].push({ n: n < 0 ? '' : d.names[n], ...dec(line) });
    const ov = [[], []]; for (const [c, n, line] of o.roads) ov[c].push({ n: n < 0 ? '' : o.names[n], ...dec(line) });
    G = { box: [X(W), Y(N), X(E), Y(S)], obox: [X(o.bbox[0]), Y(o.bbox[3]), X(o.bbox[2]), Y(o.bbox[1])], cls, ov, parks: d.parks.map(([n, l]) => ({ n, ...dec(l) })), water: d.water.map(dec), river: d.river.map(([n, l]) => ({ n, ...dec(l) })), oriver: o.river.map(([n, l]) => ({ n, ...dec(l) })), oparks: o.parks.map(([n, l]) => ({ n, ...dec(l) })), osub: o.subway.map(dec),
      cross: pairs(d.crossings), l1: p.l1.map(dec), st: p.stations.map(s => ({ ...s, x: X(s.lon), y: Y(s.lat) })), ost: p.otherStations.map(s => ({ ...s, x: X(s.lon), y: Y(s.lat) })), places: o.places.map(s => ({ ...s, x: X(s.lon), y: Y(s.lat) })),
      ven: Object.fromEntries(Object.entries(p.venues).map(([k, v]) => [k, { ...v, x: X(v.lon), y: Y(v.lat) }])), routes: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.parts.map(q => dec(q.line))])), man };
    M.ready = true;
  } catch (e) { M.failed = navigator.onLine ? 'Esta build não traz o mapa de ruas.' : 'O mapa de ruas não foi baixado neste navegador antes de ficar sem rede.'; M.mode = 'l1'; }
}

/* ---------- lugares ---------- */
const visits = v => { const S = ctx.D.stops, a = S.filter(s => s.venue === v && !C.isTransit(s)); return a.length ? a : S.filter(s => s.venue === v).slice(-1); };
const venueIds = () => Object.keys(ctx.D.venues).filter(v => visits(v).length);
function sheetHTML(v) {
  const D = ctx.D, vn = D.venues[v], vs = visits(v), h = ctx.h;
  return `<button class="close" data-a="map-close" aria-label="Fechar ficha do lugar">✕</button><div class="meta"><span class="chip">${vs.map(s => h.num(s.id)).join(' + ')}</span><span>${ctx.E.nearStation[v] ? 'Estação ' + esc(ctx.E.nearStation[v]) : ''}</span></div>
<h3 lang="es">${esc(vn.name)}</h3><p class="copy" style="margin:4px 0 8px"><span lang="es">${esc(vn.address)}</span><button data-a="copy" data-v="${esc(vn.address)}">Copiar</button></p>
${vs.map(s => { const st = h.st(s.id); return `<div style="border-top:var(--line);padding:8px 0"><div class="mono">${h.num(s.id)} · ${h.win(s)} · ${st ? h.stLabel(s.id) : 'pendente'}</div><b style="font-size:1.125rem">${esc(s.title)}</b>
<div class="actions" style="margin-top:8px">${st === 'here' ? `<button class="greenb" data-a="done" data-v="${s.id}">Concluir</button>` : st ? `<button data-a="undo" data-v="${s.id}">Desfazer</button>` : `<button class="yellow" data-a="here" data-v="${s.id}">Cheguei</button>`}<button data-a="registrar" data-v="${s.id}">Registrar aqui</button><button data-a="ficha" data-v="${s.id}">Ficha</button></div></div>`; }).join('')}
${G && G.ven[v] ? `<p class="mono" style="text-transform:none;margin:4px 0 0">Ponto validado no OSM: ${esc(G.ven[v].osm)}</p>` : ''}`;
}
function select(v, center) {
  M.sel = v; const sh = $('#mapsheet'); if (sh) { sh.hidden = !v; if (v) sh.innerHTML = sheetHTML(v); }
  if (v && !center && G && G.ven[v] && sy(G.ven[v].y) > M.h * .42) M.cy += (sy(G.ven[v].y) - M.h * .3) / M.s; // o marcador não pode ficar atrás da ficha
  if (v && center && G && G.ven[v]) { M.cx = G.ven[v].x; M.cy = G.ven[v].y + (M.h * .18) / Math.max(M.s, 1.1); M.s = Math.max(M.s, 1.1); }
  draw();
}
on('map-mk', el => select(el.dataset.v, false));
on('map-close', () => select(null));
on('map-go', el => { if (M.mode !== 'ruas' && M.ready) { M.mode = 'ruas'; render(); } select(el.dataset.v, true); $('#tab-mapa').scrollIntoView(); scrollTo(0, 0); });

/* ---------- desenho ---------- */
const sx = x => (x - M.cx) * M.s + M.w / 2, sy = y => (y - M.cy) * M.s + M.h / 2;
function vis(b, r) { return !(b[2] < r[0] || b[0] > r[2] || b[3] < r[1] || b[1] > r[3]); }
function path(g, a) { g.moveTo(sx(a[0]), sy(a[1])); for (let i = 2; i < a.length; i += 2) g.lineTo(sx(a[i]), sy(a[i + 1])); }
function clipSeg(x0, y0, x1, y1, W, H) { let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0, p = [-dx, dx, -dy, dy], q = [x0, W - x0, y0, H - y0]; for (let i = 0; i < 4; i++) { if (p[i] === 0) { if (q[i] < 0) return null; } else { const t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; } } } return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy]; }
const tw = new Map();
function labels(g, list, font, placed, minS) {
  if (M.s < minS) return; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  const r = view();
  for (const rd of list) {
    if (!rd.n || !vis(rd.b, r)) continue;
    const key = font + rd.n; let w = tw.get(key); if (w == null) { w = g.measureText(rd.n).width; tw.set(key, w); }
    let best = null, bl = w * 1.08; const a = rd.a;
    for (let i = 0; i + 3 < a.length; i += 2) { const c = clipSeg(sx(a[i]), sy(a[i + 1]), sx(a[i + 2]), sy(a[i + 3]), M.w, M.h); if (!c) continue; const l = Math.hypot(c[2] - c[0], c[3] - c[1]); if (l > bl) { bl = l; best = c; } }
    if (!best) continue;
    const mx = (best[0] + best[2]) / 2, my = (best[1] + best[3]) / 2; let ang = Math.atan2(best[3] - best[1], best[2] - best[0]); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    if (placed.some(p => (p.n === rd.n && Math.hypot(p.x - mx, p.y - my) < 260) || Math.hypot(p.x - mx, p.y - my) < (p.r + w / 2) * .72)) continue;
    placed.push({ x: mx, y: my, r: w / 2, n: rd.n });
    g.save(); g.translate(mx, my); g.rotate(ang); g.lineWidth = 3.5; g.strokeStyle = 'rgba(250,249,244,.95)'; g.strokeText(rd.n, 0, 0); g.fillStyle = '#101010'; g.fillText(rd.n, 0, 0); g.restore();
  }
}
const view = () => [M.cx - M.w / 2 / M.s, M.cy - M.h / 2 / M.s, M.cx + M.w / 2 / M.s, M.cy + M.h / 2 / M.s];
function strokeSet(g, list, r, width, color, dash) { g.beginPath(); for (const o of list) if (vis(o.b, r)) path(g, o.a); g.lineWidth = width; g.strokeStyle = color; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
function text(g, t, x, y, font, align = 'left') { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(250,249,244,.96)'; g.strokeText(t, x, y); g.fillStyle = '#101010'; g.fillText(t, x, y); }
function draw() { if (!M.raf) M.raf = requestAnimationFrame(() => { M.raf = 0; paint(); }); }
function paint() {
  const cv = $('#mapcv'); if (!cv || !G || M.mode !== 'ruas') return;
  const dpr = Math.min(devicePixelRatio || 1, 3), wrap = cv.parentElement; M.w = wrap.clientWidth; M.h = wrap.clientHeight; if (!M.w || !M.h) return;
  if (M.needFit) { M.needFit = false; fit(); }
  if (cv.width !== Math.round(M.w * dpr) || cv.height !== Math.round(M.h * dpr)) { cv.width = Math.round(M.w * dpr); cv.height = Math.round(M.h * dpr); }
  const g = cv.getContext('2d'), s = M.s, r = view(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = '#E6E3D8'; g.fillRect(0, 0, M.w, M.h);
  // panorama (cidade): só fora do recorte detalhado
  g.fillStyle = '#EFEDE4'; g.fillRect(sx(G.obox[0]), sy(G.obox[1]), (G.obox[2] - G.obox[0]) * s, (G.obox[3] - G.obox[1]) * s);
  g.save(); g.beginPath(); g.rect(0, 0, M.w, M.h); g.rect(sx(G.box[0]), sy(G.box[1]), (G.box[2] - G.box[0]) * s, (G.box[3] - G.box[1]) * s); g.clip('evenodd');
  g.fillStyle = '#D5EBD9'; for (const p of G.oparks) if (vis(p.b, r)) { g.beginPath(); path(g, p.a); g.fill(); }
  strokeSet(g, G.oriver, r, Math.max(2, 30 * s), '#BFE3F2');
  strokeSet(g, G.ov[1], r, Math.max(1, 12 * s), '#FFFFFF'); strokeSet(g, G.ov[0], r, Math.max(1.6, 16 * s), '#F0DE96');
  strokeSet(g, G.osub, r, 1.2, '#8A8778', [3, 3]);
  g.restore();
  // detalhe
  g.save(); g.beginPath(); g.rect(sx(G.box[0]), sy(G.box[1]), (G.box[2] - G.box[0]) * s, (G.box[3] - G.box[1]) * s); g.clip();
  g.fillStyle = '#F4F2EA'; g.fillRect(0, 0, M.w, M.h);
  g.fillStyle = '#D5EBD9'; for (const p of G.parks) if (vis(p.b, r)) { g.beginPath(); path(g, p.a); g.fill(); }
  g.fillStyle = '#BFE3F2'; for (const p of G.water) if (vis(p.b, r)) { g.beginPath(); path(g, p.a); g.fill(); }
  strokeSet(g, G.river, r, Math.max(2.5, 28 * s), '#BFE3F2');
  const wd = [16, 13, 10, 8, 6.5, 2.2], mn = [2.2, 1.8, 1.2, .9, .6, .8], show = [0, 0, .05, .1, .16, .95];
  if (s >= show[5]) strokeSet(g, G.cls[5], r, Math.max(mn[5], wd[5] * s), '#B4AF9C', [4, 4]);
  if (s > .45) for (let c = 4; c >= 0; c--) if (s >= show[c]) strokeSet(g, G.cls[c], r, Math.max(mn[c], wd[c] * s) + 2, '#B9B5A6');
  for (let c = 4; c >= 0; c--) if (s >= show[c]) strokeSet(g, G.cls[c], r, Math.max(mn[c], wd[c] * s), c === 0 ? '#F0DE96' : '#FFFFFF');
  if (s > 2.2) { g.fillStyle = '#101010'; const a = G.cross; for (let i = 0; i < a.length; i += 2) { const x = sx(a[i]), y = sy(a[i + 1]); if (x > 0 && y > 0 && x < M.w && y < M.h) g.fillRect(x - 1.5, y - 1.5, 3, 3); } }
  g.restore();
  // limite do detalhe
  g.setLineDash([6, 5]); g.lineWidth = 1.5; g.strokeStyle = '#101010'; g.strokeRect(sx(G.box[0]), sy(G.box[1]), (G.box[2] - G.box[0]) * s, (G.box[3] - G.box[1]) * s); g.setLineDash([]);
  if (s < .6) text(g, 'limite do detalhe baixado', sx(G.box[0]) + 6, sy(G.box[1]) - 9, '600 11px "IBM Plex Mono", monospace');
  // trechos a pé calculados sobre a malha
  if (M.layers.rota) for (const parts of Object.values(G.routes)) { strokeSet(g, parts, r, 5, '#FAF9F4'); strokeSet(g, parts, r, 3, '#073BB6', [2, 6]); }
  // L1
  if (M.layers.est) { strokeSet(g, G.l1, r, s > .5 ? 7 : 5, '#101010'); strokeSet(g, G.l1, r, s > .5 ? 4.5 : 3, '#EC1914'); }
  // nomes
  const placed = [];
  if (M.layers.est) for (const t of G.st) placed.push({ x: sx(t.x) + 40, y: sy(t.y) - 12, r: 46, n: '§' + t.name });
  if (!M.moving) {
    if (s < .25) { for (const p of G.places) { const x = sx(p.x), y = sy(p.y); if (x > 0 && y > 0 && x < M.w && y < M.h && (s > .05 || p.kind !== 'suburb')) text(g, p.name.toUpperCase(), x, y, '700 11px Archivo, Arial, sans-serif', 'center'); } labels(g, G.ov[0], '600 11px Archivo, Arial, sans-serif', placed, .03); }
    labels(g, G.river, 'italic 600 12px Archivo, Arial, sans-serif', placed, .12);
    labels(g, G.cls[1], '700 12.5px Archivo, Arial, sans-serif', placed, .16); labels(g, G.cls[0], '600 11px Archivo, Arial, sans-serif', placed, .2);
    labels(g, G.cls[2], '600 12px Archivo, Arial, sans-serif', placed, .34); labels(g, G.cls[3], '600 11.5px Archivo, Arial, sans-serif', placed, .5);
    labels(g, G.cls[4], '500 11.5px Archivo, Arial, sans-serif', placed, .85); labels(g, G.cls[5], '500 11px Archivo, Arial, sans-serif', placed, 1.7);
    if (s > .5) { g.fillStyle = '#2F6B45'; for (const p of G.parks) if (p.n && vis(p.b, r) && (p.b[2] - p.b[0]) * s > 70) { const x = sx((p.b[0] + p.b[2]) / 2), y = sy((p.b[1] + p.b[3]) / 2); text(g, p.n, x, y, 'italic 600 11px Archivo, Arial, sans-serif', 'center'); } }
  }
  // estações
  if (M.layers.est) {
    if (s > .35) for (const t of G.ost) { const x = sx(t.x), y = sy(t.y); if (x < -20 || y < -20 || x > M.w + 20 || y > M.h + 20) continue; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#FAF9F4'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#6B6858'; g.stroke(); if (s > .8) text(g, t.name, x + 8, y, '500 11px Archivo, Arial, sans-serif'); }
    for (const t of G.st) { const x = sx(t.x), y = sy(t.y); if (x < -60 || y < -20 || x > M.w + 20 || y > M.h + 20) continue; g.beginPath(); g.arc(x, y, s > .5 ? 7 : 5, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#101010'; g.stroke(); if (s > .16) text(g, (s > .5 ? 'L1 ' : '') + t.name, x + 11, y - 12, '800 12.5px Archivo, Arial, sans-serif'); }
  }
  // onde estou
  if (M.gps) { const x = sx(X(M.gps.lon)), y = sy(Y(M.gps.lat)), rad = Math.max(10, M.gps.acc * s); g.beginPath(); g.arc(x, y, rad, 0, 7); g.fillStyle = 'rgba(7,59,182,.14)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#073BB6'; g.setLineDash([4, 3]); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#073BB6'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
  // escala
  const target = 90 / s, steps = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], m = steps.reduce((a, b) => Math.abs(b - target) < Math.abs(a - target) ? b : a);
  g.fillStyle = '#101010'; g.fillRect(10, M.h - 64, m * s, 3); g.fillRect(10, M.h - 69, 1.5, 8); g.fillRect(10 + m * s - 1.5, M.h - 69, 1.5, 8); text(g, m >= 1000 ? m / 1000 + ' km' : m + ' m', 14, M.h - 76, '600 11px "IBM Plex Mono", monospace');
  // marcadores HTML
  for (const b of document.querySelectorAll('#mapmk .mk')) { const v = G.ven[b.dataset.v]; if (!v) continue; b.style.left = sx(v.x) + 'px'; b.style.top = sy(v.y) + 'px'; b.hidden = !M.layers.par; b.classList.toggle('sel', M.sel === b.dataset.v); }
}
function fit() {
  if (!G) return; if (M.w < 50 || M.h < 50) { M.needFit = true; return; } const pts = [...Object.values(G.ven), ...G.st]; const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
  M.s = Math.max(.02, Math.min((M.w - 150) / (x1 - x0), (M.h - 220) / (y1 - y0))); M.cx = (x0 + x1) / 2 + 28 / M.s; M.cy = (y0 + y1) / 2 - 10 / M.s; draw();
}
function zoomAt(f, px = M.w / 2, py = M.h / 2) { const wx = M.cx + (px - M.w / 2) / M.s, wy = M.cy + (py - M.h / 2) / M.s; M.s = Math.max(.012, Math.min(6, M.s * f)); M.cx = wx - (px - M.w / 2) / M.s; M.cy = wy - (py - M.h / 2) / M.s; draw(); }
on('map-in', () => zoomAt(1.6)); on('map-out', () => zoomAt(1 / 1.6)); on('map-fit', () => { select(null); fit(); });
on('map-city', () => { if (!G) return; M.cx = (G.obox[0] + G.obox[2]) / 2; M.cy = (G.obox[1] + G.obox[3]) / 2; M.s = Math.min(M.w / (G.obox[2] - G.obox[0]), M.h / (G.obox[3] - G.obox[1])) * 1.5; draw(); });
on('map-mode', el => { M.mode = el.dataset.v; render(); });
on('map-layer', el => { M.layers[el.dataset.v] = el.checked; draw(); });
on('map-gps', () => {
  if (!('geolocation' in navigator)) { M.gpsMsg = 'Este navegador não oferece localização. O mapa segue funcionando sem ela.'; return msg(); }
  M.gpsMsg = 'Pedindo a localização…'; msg();
  navigator.geolocation.getCurrentPosition(p => {
    M.gps = { lon: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy || 0 };
    const x = X(M.gps.lon), y = Y(M.gps.lat), inside = G && x > G.obox[0] && x < G.obox[2] && y > G.obox[1] && y < G.obox[3];
    M.gpsMsg = inside ? `Precisão de ±${Math.round(M.gps.acc)} m. O círculo mostra a incerteza. A posição não é gravada.` : 'Estás fora da área do mapa. A posição não é gravada.';
    if (inside) { M.cx = x; M.cy = y; M.s = Math.max(M.s, .9); } msg(); draw();
  }, e => { M.gps = null; M.gpsMsg = e.code === 1 ? 'Localização recusada. Tudo bem: o mapa e o roteiro funcionam sem ela.' : 'Não consegui a posição agora (sem sinal de GPS). Dentro do metrô isso é esperado.'; msg(); draw(); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
});
on('map-gps-x', () => { M.gpsMsg = ''; msg(); });
function msg() { const el = $('#mapmsg'); if (el) { el.hidden = !M.gpsMsg; el.innerHTML = M.gpsMsg ? `${esc(M.gpsMsg)} <button class="btn" style="min-height:44px;text-decoration:underline;padding:0 6px" data-a="map-gps-x">Fechar</button>` : ''; } }

/* ---------- gestos ---------- */
function bind(wrap) {
  const pt = new Map(); let last = null, tap = 0, t0 = 0, moved = 0;
  const stop = () => { M.moving = false; draw(); };
  wrap.addEventListener('pointerdown', e => { if (e.target.closest('button,a,label,input')) return; try { wrap.setPointerCapture(e.pointerId); } catch { } pt.set(e.pointerId, [e.clientX, e.clientY]); last = null; moved = 0; t0 = Date.now(); });
  wrap.addEventListener('pointermove', e => {
    if (!pt.has(e.pointerId)) return; const prev = pt.get(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); const rc = wrap.getBoundingClientRect();
    if (pt.size === 1) { M.cx -= (e.clientX - prev[0]) / M.s; M.cy -= (e.clientY - prev[1]) / M.s; moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]); }
    else if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2 - rc.left, my = (a[1] + b[1]) / 2 - rc.top; if (last) { zoomAt(d / last.d, mx, my); M.cx -= (mx - last.mx) / M.s; M.cy -= (my - last.my) / M.s; } last = { d, mx, my }; moved += 9; }
    if (moved > 6) M.moving = true; draw();
  });
  const up = e => { if (!pt.has(e.pointerId)) return; pt.delete(e.pointerId); last = null; if (!pt.size) { const rc = wrap.getBoundingClientRect(); if (moved < 6 && Date.now() - t0 < 300) { if (Date.now() - tap < 320) { zoomAt(1.8, e.clientX - rc.left, e.clientY - rc.top); tap = 0; } else tap = Date.now(); } stop(); } };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('wheel', e => { e.preventDefault(); const rc = wrap.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .0022), e.clientX - rc.left, e.clientY - rc.top); }, { passive: false });
  wrap.addEventListener('keydown', e => { const k = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (k) { M.cx += k[0] / M.s; M.cy += k[1] / M.s; draw(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') zoomAt(1.4); else if (e.key === '-') zoomAt(1 / 1.4); });
  addEventListener('resize', () => { if (ctx.tab === 'mapa') draw(); });
}

/* ---------- esquema L1 ---------- */
function schema() {
  const D = ctx.D, E = ctx.E, near = E.nearStation;
  return `<div class="pad"><p class="mono" style="margin-top:0">Esquema ${E.lineName} sem escala. Não é mapa de ruas.</p><ol class="track" style="padding-left:14px">${[...D.l1].reverse().map(n => `<li style="min-height:58px;align-items:center"><span><b>${esc(n)}</b></span><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${venueIds().filter(v => near[v] === n).map(v => `<button data-a="map-mk" data-v="${v}" aria-label="${esc(D.venues[v].name)}">${visits(v).map(s => ctx.h.num(s.id)).join('+')} ${esc(visits(v)[0].title)}</button>`).join('')}</span></li>`).join('')}</ol>
<p class="mono" style="text-transform:none">↑ sentido ${esc(E.lineDir.up)} · ↓ sentido ${esc(E.lineDir.down)}. Só o trecho usado no roteiro.</p></div>`;
}

/* ---------- tela ---------- */
function render() {
  const el = $('#tab-mapa'), D = ctx.D;
  if (!M.built) {
    el.innerHTML = `<div class="mapwrap" id="mapwrap" tabindex="0" role="application" aria-label="Mapa de Santiago. Usa as setas para mover e mais ou menos para o zoom. A lista de lugares vem logo abaixo.">
<canvas id="mapcv" aria-hidden="true"></canvas><div id="mapschema" hidden style="position:absolute;inset:56px 0 0;overflow:auto;background:var(--paper)"></div><div id="mapmk"></div>
<div class="maptop"><div class="toggle" role="group" aria-label="Tipo de mapa"><button data-a="map-mode" data-v="ruas">Ruas</button><button data-a="map-mode" data-v="l1">L1</button></div></div>
<div class="mapbtns" id="mapbtns"><button data-a="map-in" aria-label="Aproximar">＋</button><button data-a="map-out" aria-label="Afastar">−</button><button data-a="map-gps" aria-label="Onde estou"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg></button></div>
<p class="mapmsg" id="mapmsg" role="status" hidden></p>
<div class="mapbot" id="mapbot"><button data-a="map-fit">Enquadrar roteiro</button><button data-a="map-city">Cidade</button></div><div class="mapcred" id="mapcred">© OpenStreetMap contributors</div></div>
<div class="sheet" id="mapsheet" role="dialog" aria-label="Lugar selecionado" hidden></div><div id="mapbelow"></div>`;
    bind($('#mapwrap')); M.built = true;
    load().then(() => { render(); if (M.ready) { paintSize(); if (!ctx.mapFocus) fit(); else { const v = ctx.mapFocus; ctx.mapFocus = null; select(v, true); } } });
  }
  const ruas = M.mode === 'ruas' && M.ready;
  $('#mapcv').hidden = !ruas; $('#mapmk').hidden = !ruas; $('#mapbtns').hidden = !ruas; $('#mapbot').hidden = !ruas; $('#mapcred').hidden = !ruas; $('#mapschema').hidden = ruas;
  if (!ruas) $('#mapschema').innerHTML = (M.failed && M.mode !== 'l1x' ? `<p class="alert y" style="border-top:var(--line)"><b>Sem mapa de ruas.</b> ${esc(M.failed)} O esquema da L1 não substitui o mapa.</p>` : !M.ready && !M.failed ? '<p class="pad mono">Abrindo o mapa…</p>' : '') + (M.ready || M.failed ? schema() : '');
  document.querySelectorAll('.toggle [data-a="map-mode"]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.v === M.mode); b.disabled = b.dataset.v === 'ruas' && !!M.failed; });
  if (G) $('#mapmk').innerHTML = venueIds().filter(v => G.ven[v]).map(v => { const vs = visits(v), allDone = vs.every(s => ctx.h.st(s.id) === 'done'); return `<button class="mk ${allDone ? 'done' : ''}" data-a="map-mk" data-v="${v}" aria-label="${vs.map(s => ctx.h.num(s.id)).join(' e ')}: ${esc(D.venues[v].name)}"><span>${vs.map(s => ctx.h.num(s.id)).join('+')}</span></button>`; }).join('');
  if (M.sel) { $('#mapsheet').hidden = false; $('#mapsheet').innerHTML = sheetHTML(M.sel); } else $('#mapsheet').hidden = true;
  const man = G && G.man, p = ctx.prep;
  $('#mapbelow').innerHTML = `<section class="legend"><h3>Legenda</h3>
<p class="mono" style="text-transform:none">${M.ready ? (p.mapReady ? 'Mapa pronto: ruas guardadas e conferidas neste navegador.' : 'Ruas abertas agora. Para garantir sem rede, confere em Guardar.') : M.failed ? esc(M.failed) : ''}</p>
<ul><li><i style="border-color:#EC1914"></i>Linha L1 do metrô, com as estações do roteiro</li><li><i style="border-top:3px dotted #073BB6"></i>Trecho a pé calculado sobre ruas e travessias do OSM</li><li><i style="border-top:2px dashed #101010"></i>Limite do detalhe baixado. Fora dele, só avenidas</li><li><span class="chip" style="background:var(--blue)">00</span>Parada do roteiro, pelo número da agenda</li></ul>
<label class="task"><input type="checkbox" data-c="map-layer" data-v="par" ${M.layers.par ? 'checked' : ''}><span style="text-decoration:none;color:inherit">Paradas culturais</span></label>
<label class="task"><input type="checkbox" data-c="map-layer" data-v="est" ${M.layers.est ? 'checked' : ''}><span style="text-decoration:none;color:inherit">Estações e linha L1</span></label>
<label class="task"><input type="checkbox" data-c="map-layer" data-v="rota" ${M.layers.rota ? 'checked' : ''}><span style="text-decoration:none;color:inherit">Trechos a pé</span></label></section>
<section class="legend"><h3>Lugares</h3>${venueIds().map(v => { const vs = visits(v); return `<button class="next" style="border-bottom:1px dotted var(--ink);padding-inline:0" data-a="map-go" data-v="${v}"><span class="chip mono">${vs.map(s => ctx.h.num(s.id)).join('+')}</span><b>${esc(D.venues[v].name)}<small style="display:block;font-weight:500;text-transform:none">${esc(D.venues[v].address)}</small></b><span aria-hidden="true">›</span></button>`; }).join('')}
<h3 style="margin-top:16px">Estações ${ctx.E.lineName}</h3><p>${D.l1.map(esc).join(' → ')}</p></section>
<footer class="cred">Mapa © OpenStreetMap contributors, licença ODbL (openstreetmap.org/copyright).${man ? ` Recorte de ${esc((man.detail.osm_base || man.detail.fetched).slice(0, 10))}.` : ''} As linhas azuis seguem ruas mapeadas; não são navegação curva a curva. A localização só é pedida no teu toque e não é gravada.</footer>`;
  if (ruas) { paintSize(); if (ctx.mapFocus) { const v = ctx.mapFocus; ctx.mapFocus = null; select(v, true); } draw(); }
}
function paintSize() { const w = $('#mapwrap'); if (w) { M.w = w.clientWidth; M.h = w.clientHeight; } }
ctx.renders.mapa = render;
