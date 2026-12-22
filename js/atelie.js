// Ateliê: coleção de cinco vermelhos, conta-gotas sobre foto salva e cartaz 1080 × 1350.
import * as C from './core.js';
import { ctx, $, on, save, toast, copyText } from './ctx.js';
import { photoURL, photoBlob, hydrate } from './photos.js';
import { download } from './guardar.js';
import { INK } from './art.js';
const { esc } = C;
const A = { slot: 0, photo: null, cand: null, img: null, poster: null, posterURL: null };
const photosOf = () => ctx.state.notes.filter(n => n.photo);
function setColor(i, hex, photo) {
  hex = C.normHex(hex); if (!hex) return toast('HEX inválido. Usa o formato #C8102E.');
  ctx.state.colors[i] = { hex, photo: photo || null, at: new Date().toISOString() };
  ctx.state.colorLog = [hex, ...ctx.state.colorLog.filter(h => h !== hex)].slice(0, 8);
  save(); A.cand = null; render(); toast(`${ctx.D.red[i]}: ${hex}. Um recorte da capa mudou.`);
}
function render() {
  const D = ctx.D, E = ctx.E, st = ctx.state, n = Object.keys(st.colors).length, i = A.slot, cur = st.colors[i], ph = photosOf();
  let h = `<div class="heading pk"><div><small>Experimento ${E.number} · ${n} de ${D.red.length}</small><h2>${esc(E.collection)}</h2></div></div>
<div class="slots" role="group" aria-label="Categorias da coleção">${D.red.map((r, j) => { const c = st.colors[j]; return `<button data-a="at-slot" data-v="${j}" aria-pressed="${j === i}" style="background:${c ? c.hex : 'var(--paper)'};color:${c ? C.inkOn(c.hex) : 'var(--ink)'}" aria-label="${esc(r)}: ${c ? c.hex : 'vazio'}"><span>${esc(r)}</span><span>${c ? c.hex : 'vazio'}</span></button>`; }).join('')}</div>
<section class="blk"><small>Espaço ${i + 1} de ${D.red.length}</small><h3>${esc(D.red[i])}</h3>
<div class="hexrow" style="margin:10px 0"><span class="sw" style="background:${cur ? cur.hex : 'var(--paper)'}"></span><b class="mono" style="font-size:1rem;flex:1">${cur ? cur.hex : 'Vazio'}</b>${cur ? `<button style="border:var(--line)" data-a="copy" data-v="${cur.hex}">Copiar</button><button style="border:var(--line)" data-a="at-clear">Esvaziar</button>` : ''}</div>`;
  if (A.photo) {
    h += `<p class="mono" style="text-transform:none">Toca e arrasta sobre a foto. A lupa mostra o ponto exato; a cor é a média de uma área pequena.</p>
<div class="sampler" id="sampler"><canvas id="samp" aria-label="Foto para colher a cor. Sem visão, usa o campo HEX abaixo."></canvas><canvas class="loupe" id="loupe" width="112" height="112"></canvas></div>
<div class="hexrow"><span class="sw" id="candsw" style="background:${A.cand || 'var(--paper)'}"></span><b class="mono" id="candhex" style="font-size:1rem;flex:1">${A.cand || 'Toca na foto'}</b></div>
<div class="actions"><button class="black" data-a="at-use" ${A.cand ? '' : 'disabled'} id="canduse">Usar em ${esc(D.red[i])}</button><button data-a="at-photo-x">Trocar foto</button></div>`;
  } else {
    h += ph.length ? `<p>Abre uma foto do caderno para colher a cor no ponto certo.</p><div class="sheetc" style="border:var(--line)">${ph.map(nt => `<button class="ph" style="aspect-ratio:1;border-right:var(--hair);border-bottom:var(--hair)" data-a="at-photo" data-v="${nt.photo}" aria-label="Abrir foto de ${esc((D.stops.find(s => s.id === nt.stop) || {}).title || 'nota')}"><img data-photo="${nt.photo}" alt=""></button>`).join('')}</div>`
      : `<p>Ainda não há fotos no caderno. Registra uma foto numa parada, ou digita o HEX abaixo.</p><button class="fill yellow" data-a="registrar">Registrar foto</button>`;
  }
  h += `<label for="hexin" style="margin-top:14px">HEX manual</label><div class="hexrow" style="margin:5px 0 12px"><input type="text" id="hexin" inputmode="text" autocapitalize="characters" autocomplete="off" maxlength="7" placeholder="#C8102E" value="${esc(A.cand || (cur ? cur.hex : ''))}"><input type="color" id="hexpick" data-i="at-pick" aria-label="Ajuste fino da cor" value="${(A.cand || (cur ? cur.hex : '#EC1914')).toLowerCase()}" style="width:54px;height:48px;padding:2px;border:var(--line);background:var(--paper);flex:none"><button style="border:var(--line);flex:none" class="paper" data-a="at-hex">Aplicar</button></div>
${st.colorLog.length ? `<small>Histórico</small><div class="hist">${st.colorLog.map(x => `<button data-a="at-hist" data-v="${x}" style="background:${x}" aria-label="Usar ${x}"></button>`).join('')}</div>` : ''}</section>`;
  // prancha
  h += `<div class="heading"><h2>Prancha</h2><small>1080 × 1350</small></div><section class="blk">
<p>${n ? `Paleta colhida: ${n} de ${D.red.length}.` : 'Sem amostras ainda.'} Espaços vazios ficam em papel no cartaz. Nada é inventado para preencher.</p>
<label>Frase do cartaz<textarea id="phrase" data-i="at-phrase" style="min-height:84px" maxlength="200" placeholder="Uma frase tua sobre o vermelho de hoje">${esc(st.poster.phrase)}</textarea></label>
${ph.length ? `<label>Foto de capa, opcional<select data-c="at-cover"><option value="">Sem foto</option>${ph.map((nt, k) => `<option value="${nt.photo}" ${st.poster.cover === nt.photo ? 'selected' : ''}>Foto ${k + 1} · ${esc((D.stops.find(s => s.id === nt.stop) || {}).title || 'sem parada')}</option>`).join('')}</select></label>` : ''}
<button class="fill black" data-a="at-poster">Gerar cartaz</button>
<div id="posterbox">${A.posterURL ? posterBox() : ''}</div>
<p class="mono" style="text-transform:none">O cartaz leva título, data, cidade, paleta e créditos. Sem endereços, sem publicar sozinho. Um PNG não é backup: o ZIP fica em Caderno → Guardar.</p></section>`;
  const el = $('#tab-atelie'); el.innerHTML = h; hydrate(el); if (A.photo) setupSampler();
}
ctx.renders.atelie = render;
const posterBox = () => `<img class="posterprev" src="${A.posterURL}" alt="Prévia do cartaz com a paleta colhida"><div class="actions"><button class="black" data-a="at-share">Compartilhar</button><button data-a="at-down">Baixar PNG</button></div>`;
on('at-slot', el => { A.slot = Number(el.dataset.v); A.cand = null; render(); });
on('at-clear', () => { if (!confirm('Esvaziar este espaço da coleção?')) return; delete ctx.state.colors[A.slot]; save(); render(); });
on('at-photo', async el => { A.photo = el.dataset.v; A.cand = null; A.img = null; render(); });
on('at-photo-x', () => { A.photo = null; A.cand = null; A.img = null; render(); });
on('at-use', () => { if (A.cand) setColor(A.slot, A.cand, A.photo); });
on('at-hex', () => { const v = C.normHex($('#hexin').value); if (!v) return toast('HEX inválido. Usa o formato #C8102E.'); setColor(A.slot, v, null); });
on('at-pick', el => { $('#hexin').value = el.value.toUpperCase(); });
on('at-hist', el => { $('#hexin').value = el.dataset.v; $('#hexpick').value = el.dataset.v.toLowerCase(); toast('No campo HEX. Toca em Aplicar para usar.'); });
on('at-phrase', el => { ctx.state.poster.phrase = el.value.slice(0, 200); save(); });
on('at-cover', el => { ctx.state.poster.cover = el.value || null; save(); });

/* conta-gotas: o canvas tem a proporção exata da imagem (sem letterboxing); o toque é convertido pela razão entre pixels do canvas e do CSS */
async function setupSampler() {
  const cv = $('#samp'), lp = $('#loupe'); if (!cv) return;
  try {
    if (!A.img) { const u = await photoURL(A.photo, 'full'); if (!u) throw new Error('sem foto'); const im = new Image(); im.src = u; await im.decode(); A.img = im; }
    const im = A.img, k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, cv.width, cv.height);
    const lg = lp.getContext('2d'); let down = false;
    const pick = e => {
      const r = cv.getBoundingClientRect(), fx = cv.width / r.width, fy = cv.height / r.height;
      const x = Math.max(0, Math.min(cv.width - 1, Math.round((e.clientX - r.left) * fx))), y = Math.max(0, Math.min(cv.height - 1, Math.round((e.clientY - r.top) * fy)));
      const R = 2, x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), w = Math.min(cv.width, x + R + 1) - x0, hh = Math.min(cv.height, y + R + 1) - y0, d = g.getImageData(x0, y0, w, hh).data; let a = 0, b = 0, c = 0;
      for (let i = 0; i < d.length; i += 4) { a += d[i]; b += d[i + 1]; c += d[i + 2]; } const nn = d.length / 4; A.cand = C.rgbHex(a / nn, b / nn, c / nn);
      const Z = 14; lg.imageSmoothingEnabled = false; lg.fillStyle = '#222'; lg.fillRect(0, 0, 112, 112); lg.drawImage(cv, x - Z / 2, y - Z / 2, Z, Z, 0, 0, 112, 112); lg.strokeStyle = '#fff'; lg.lineWidth = 2; lg.strokeRect(56 - 20, 56 - 20, 40, 40); lg.strokeStyle = '#101010'; lg.lineWidth = 1; lg.strokeRect(56 - 21, 56 - 21, 42, 42);
      const px = e.clientX - r.left, py = e.clientY - r.top; lp.style.display = 'block'; lp.style.left = Math.max(0, Math.min(r.width - 112, px - 56)) + 'px'; lp.style.top = (py - 150 < 0 ? py + 40 : py - 150) + 'px';
      $('#candsw').style.background = A.cand; $('#candhex').textContent = A.cand; $('#canduse').disabled = false; const hi = $('#hexin'); if (hi) hi.value = A.cand;
    };
    cv.addEventListener('pointerdown', e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch { } pick(e); e.preventDefault(); });
    cv.addEventListener('pointermove', e => { if (down) pick(e); });
    const up = () => { down = false; setTimeout(() => { if (!down) lp.style.display = 'none'; }, 900); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  } catch (e) { $('#sampler').outerHTML = '<p class="alert" style="border:var(--line)">Não consegui abrir esta foto. Digita o HEX ou escolhe outra.</p>'; }
}

/* ---------- cartaz ---------- */
export async function makePoster() {
  const D = ctx.D, E = ctx.E, st = ctx.state, W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  if (document.fonts && document.fonts.load) await Promise.all([document.fonts.load('italic 900 100px Archivo'), document.fonts.load('700 30px Archivo'), document.fonts.load('600 24px "IBM Plex Mono"')]).catch(() => { });
  const col = i => st.colors[i] ? st.colors[i].hex : null, ink = INK.ink;
  const FAM = 'Archivo, "Arial Narrow", Arial';
  g.font = `italic 900 extra-condensed 100px ${FAM}`; const wc = g.measureText('HAMBURGO').width; g.font = `italic 900 100px ${FAM}`; const wn = g.measureText('HAMBURGO').width;
  const KX = wc < wn * .93 ? 1 : .7, hfont = size => `italic 900 ${KX === 1 ? 'extra-condensed ' : ''}${size}px ${FAM}`;
  const hw = (t, size) => { g.font = hfont(size); return g.measureText(t).width * KX; };
  const heavy = (t, x, y, size, mode = 'fill') => { g.save(); g.translate(x, y); g.scale(KX, 1); g.font = hfont(size); if (mode === 'stroke') { g.lineWidth = 5 / KX; g.strokeStyle = ink; g.strokeText(t, 0, 0); g.fillStyle = INK.paper; } g.fillText(t, 0, 0); g.restore(); };
  const shape = (i, fn) => { g.beginPath(); fn(); g.fillStyle = col(i) || INK.paper; g.fill(); g.lineWidth = 4; g.strokeStyle = ink; if (!col(i)) g.setLineDash([10, 10]); g.stroke(); g.setLineDash([]); };
  g.fillStyle = INK.paper; g.fillRect(0, 0, W, H);
  // composição de recortes (clip na área do pôster)
  const top = 96, artH = 640; g.save(); g.beginPath(); g.rect(0, top, W, artH); g.clip();
  shape(1, () => g.rect(-4, top - 4, 84, artH + 8));
  g.fillStyle = INK.ice; g.fillRect(720, top, 150, artH); g.lineWidth = 4; g.strokeStyle = ink; g.strokeRect(720, top - 4, 150, artH + 8);
  let coverOk = false;
  if (st.poster.cover) { try { const b = await photoBlob(st.poster.cover, 'full'); if (b) { const bm = await createImageBitmap(b); const bx = 140, by = top + 60, bw = 520, bh = 420, k = Math.max(bw / bm.width, bh / bm.height), sw = bw / k, sh = bh / k; g.drawImage(bm, (bm.width - sw) / 2, (bm.height - sh) / 2, sw, sh, bx, by, bw, bh); g.lineWidth = 4; g.strokeRect(bx, by, bw, bh); coverOk = true; } } catch { } }
  shape(2, () => g.ellipse(980, top - 30, 330, 220, 0, 0, 7));
  shape(3, () => { g.moveTo(420, top + artH + 4); g.quadraticCurveTo(740, top + 370, W + 4, top + 380); g.lineTo(W + 4, top + artH + 4); g.closePath(); });
  shape(4, () => g.ellipse(190, top + artH + 60, 420, 170, 0, 0, 7));
  shape(0, () => g.ellipse(1030, top + 420, 300, 104, 0, 0, 7));
  g.restore(); g.lineWidth = 4; g.strokeStyle = ink; g.strokeRect(-4, top, W + 8, artH);
  // expediente
  g.fillStyle = ink; g.fillRect(0, 0, W, top); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; heavy(`${E.brand} / ${E.mode}`, 48, top / 2 + 2, 46);
  g.font = '600 26px "IBM Plex Mono", monospace'; g.textAlign = 'right'; g.fillStyle = INK.pink; g.fillText(`${E.code} · Nº ${E.number}`, W - 48, top / 2 + 2);
  // título
  const title = E.collection.toUpperCase(), words = title.split(' '); g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let size = 190; const fit = t => hw(t, size);
  const l1 = words.slice(0, 2).join(' '), l2 = words.slice(2).join(' '); while (size > 80 && Math.max(fit(l1), fit(l2)) > (coverOk ? 560 : 640)) size -= 6;
  if (!coverOk) { g.fillStyle = ink; heavy(l1, 124, top + 60 + size * .82, size); heavy(l2, 124, top + 60 + size * 1.74, size, 'stroke'); g.fillStyle = ink; }
  // rodapé: título (se houver foto), paleta, frase, créditos
  let y = top + artH + 70;
  if (coverOk) { size = 96; while (size > 50 && hw(title, size) > W - 96) size -= 4; heavy(title, 48, y + 30, size); y += 86; }
  const sw = (W - 96) / D.red.length, shh = coverOk ? 150 : 190;
  D.red.forEach((r, i) => { const x = 48 + i * sw, c = col(i); g.fillStyle = c || INK.paper; g.fillRect(x, y, sw, shh); g.lineWidth = 3; g.strokeStyle = ink; if (!c) g.setLineDash([8, 8]); g.strokeRect(x, y, sw, shh); g.setLineDash([]);
    g.fillStyle = c ? C.inkOn(c) : ink; g.font = '600 22px "IBM Plex Mono", monospace'; g.textAlign = 'left'; g.fillText(c || 'vazio', x + 12, y + shh - 16); g.fillStyle = ink; g.font = '700 22px Archivo, Arial'; wrap(g, r.toUpperCase(), x + 2, y + shh + 32, sw - 10, 26, 2); });
  y += shh + 100;
  if (st.poster.phrase) { g.font = '600 36px Archivo, Arial'; g.fillStyle = ink; y = wrap(g, st.poster.phrase, 48, y + 10, W - 96, 44, 3) + 20; }
  g.fillStyle = ink; g.fillRect(48, H - 96, W - 96, 3); g.font = '600 22px "IBM Plex Mono", monospace'; g.textAlign = 'left'; g.fillText(`${D.date.split('-').reverse().join('.')} · ${D.city.toUpperCase()}`, 48, H - 54); g.textAlign = 'right'; g.fillText(E.credits.toUpperCase(), W - 48, H - 54);
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('O navegador não gerou o PNG')), 'image/png'));
}
function wrap(g, text, x, y, maxW, lh, maxLines) { const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } out.slice(0, maxLines).forEach((l, i) => g.fillText(i === maxLines - 1 && out.length > maxLines ? l.replace(/.{0,2}$/, '…') : l, x, y + i * lh)); return y + Math.min(out.length, maxLines) * lh; }
on('at-poster', async () => { try { A.poster = await makePoster(); if (A.posterURL) URL.revokeObjectURL(A.posterURL); A.posterURL = URL.createObjectURL(A.poster); $('#posterbox').innerHTML = posterBox(); toast('Cartaz gerado. Confere a prévia.'); } catch (e) { toast('Não consegui gerar o cartaz: ' + e.message, 5000); } });
const pname = () => `a-broca-${ctx.E.id}-cartaz.png`;
on('at-down', () => { if (A.poster) download(A.poster, pname()); });
on('at-share', async () => { if (!A.poster) return; const f = new File([A.poster], pname(), { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: ctx.E.collection }); } catch (e) { if (e.name !== 'AbortError') toast('O compartilhamento falhou. Usa Baixar PNG.'); } } else { download(A.poster, pname()); toast('Este navegador não compartilha arquivos. Baixei o PNG.'); } });
