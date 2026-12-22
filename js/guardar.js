// Guardar e levar: preparo offline verificado, backup ZIP e restauração com prévia.
import * as C from './core.js';
import * as store from './store.js';
import { ctx, $, on, save, flush, toast, refresh } from './ctx.js';
import { zip, unzip } from './zip.js';
import { photoBlob, putPhotoBlob, hasPhoto } from './photos.js';
const { esc } = C;
const P = { man: null, rows: {}, running: false, err: '', controlled: false, sw: 'serviceWorker' in navigator && isSecureContext, est: null, plan: null, checked: false };
const kB = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB';
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
const GN = { app: 'Aplicativo', roteiro: 'Roteiro e contatos', fontes: 'Fontes', mapa: 'Mapa de ruas' };

function level() {
  const m = P.man; let lv = 0, label = P.sw ? 'Só com rede' : 'Só com rede';
  if (m) {
    const ok = g => m.files.filter(f => (g ? f.group === 'mapa' : f.group !== 'mapa'));
    const core = ok(false), geo = ok(true), coreOk = core.every(f => P.rows[f.u] === 'ok'), geoOk = geo.filter(f => P.rows[f.u] === 'ok').length;
    if (coreOk && P.controlled) {
      if (m.hasMap && geoOk === geo.length) { lv = 3; label = 'Pronto sem internet'; }
      else if (geoOk > 0 || P.checked && m.hasMap) { lv = 2; label = 'Mapa incompleto'; }
      else { lv = 1; label = 'Roteiro salvo'; }
      if (lv === 2 && geoOk === 0 && !P.checked) { lv = 1; label = 'Roteiro salvo'; }
    }
  }
  ctx.prep = { level: lv, label, short: ['Só com rede', 'Roteiro salvo', 'Mapa incompleto', 'Offline pronto'][lv], hasMap: !!(m && m.hasMap), mapReady: lv === 3 };
  if (ctx.renders.chrome) ctx.renders.chrome();
  return ctx.prep;
}
async function loadMan() { if (P.man) return P.man; const r = await fetch('precache.json'); if (!r.ok) throw new Error('sem manifesto de build'); P.man = await r.json(); return P.man; }
async function verify(download) {
  if (P.running) return; P.running = true; P.err = ''; paint();
  try {
    const m = await loadMan(); if (!P.sw) throw new Error('nosw');
    const reg = await navigator.serviceWorker.ready; P.controlled = !!navigator.serviceWorker.controller;
    if (!P.controlled) { await new Promise(r => { const t = setTimeout(r, 4000); navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(t); r(); }, { once: true }); }); P.controlled = !!navigator.serviceWorker.controller; }
    const cache = await caches.open('emcampo-' + m.version);
    for (const f of m.files) {
      let stt = 'falta';
      try { const r = await cache.match(f.u); if (r) stt = (await sha(await r.arrayBuffer())) === f.sha256 ? 'ok' : 'corrompido'; } catch { stt = 'erro'; }
      if (stt !== 'ok' && download) {
        P.rows[f.u] = 'baixando'; paintRow(f);
        try {
          const r = await fetch(new Request(f.u, { cache: 'no-store' })); if (!r.ok) throw new Error(r.status);
          const buf = await r.clone().arrayBuffer(); if (await sha(buf) !== f.sha256) throw new Error('integridade');
          await cache.put(f.u, r);
          const back = await cache.match(f.u); stt = back && (await sha(await back.arrayBuffer())) === f.sha256 ? 'ok' : 'corrompido'; // leitura real
        } catch (e) { stt = store.isQuota(e) ? 'sem espaço' : navigator.onLine ? 'falhou' : 'sem rede'; }
      }
      P.rows[f.u] = stt; paintRow(f);
    }
    if (download) P.checked = true;
    const bad = m.files.filter(f => P.rows[f.u] !== 'ok');
    if (bad.length && download) P.err = bad.some(f => P.rows[f.u] === 'sem espaço') ? 'Faltou espaço no aparelho. O que já estava salvo continua valendo. Libera espaço e toca de novo para retomar.' : `${bad.length === 1 ? 'Faltou 1 recurso' : 'Faltaram ' + bad.length + ' recursos'}. O que já estava salvo continua valendo. Toca de novo para retomar do ponto em que parou.`;
  } catch (e) {
    P.err = e.message === 'nosw' ? (isSecureContext ? 'Este navegador não oferece service worker.' : 'Esta página veio por HTTP comum. O iPhone só guarda o app para uso sem internet quando o endereço é HTTPS.') : e.message === 'sem manifesto de build' ? 'Esta é a versão de desenvolvimento. O preparo offline existe na build de produção (dist/).' : 'Não consegui conferir: ' + e.message;
  }
  P.running = false; try { P.est = await store.estimate(); } catch { } level(); paint();
}
function paintRow(f) { const el = document.querySelector(`[data-res="${CSS.escape(f.u)}"]`); if (el) { const s = P.rows[f.u]; el.textContent = s; el.className = s === 'ok' ? 'ok' : s === 'baixando' ? '' : 'bad'; } const m = P.man, done = m.files.filter(x => P.rows[x.u] === 'ok').reduce((a, b) => a + b.size, 0), bar = $('#prepbar'); if (bar) bar.style.width = Math.round(100 * done / m.total) + '%'; const t = $('#prepnum'); if (t) t.textContent = `${kB(done)} de ${kB(m.total)}`; }
function paint() { if (ctx.tab === 'caderno' && ctx.cadView === 'guardar') ctx.renders.caderno(); else if (ctx.tab === 'roteiro' && !document.querySelector('.layer')) ctx.renders.roteiro(); }

ctx.renders.prepBoot = async () => {
  level();
  if (P.sw) {
    try { await loadMan(); } catch { level(); return; }
    try { await navigator.serviceWorker.register('sw.js'); } catch (e) { P.err = 'O service worker não instalou: ' + e.message; level(); return; }
    navigator.serviceWorker.addEventListener('controllerchange', () => { P.controlled = true; level(); });
    await verify(false);
    // primeira visita com rede: baixa o mapa sem esperar o toque; o botão serve para retomar
    if (navigator.onLine && ctx.prep.level > 0 && ctx.prep.level < 3 && P.man.hasMap) await verify(true);
  } else { try { await loadMan(); } catch { } level(); }
};
on('prep', async () => { await store.askPersist(); await verify(true); toast(ctx.prep.level === 3 ? 'Pronto sem internet. Testa em modo avião antes de sair.' : ctx.prep.label + '.'); });

ctx.renders.guardarHTML = () => {
  const m = P.man, p = ctx.prep, D = ctx.D, st = ctx.state;
  let h = `<div class="heading ic"><h2>Guardar</h2><small>levar sem rede</small></div><section class="blk"><h3>Preparar para sair</h3>
<div class="state3 s${p.level}"><i></i><span>${esc(p.label)}</span></div>
<p>${p.level === 3 ? 'Aplicativo, roteiro, fontes e mapa de ruas foram lidos de volta do armazenamento deste navegador, um a um.' : p.level === 2 ? 'O roteiro abre sem rede, mas faltam partes do mapa de ruas. O esquema da L1 funciona.' : p.level === 1 ? (m && !m.hasMap ? 'O roteiro abre sem rede. Esta build não traz mapa de ruas, só o esquema da L1.' : 'O roteiro abre sem rede. O mapa de ruas ainda não foi baixado.') : 'Nada garantido sem internet ainda.'}</p>`;
  if (P.err) h += `<p class="alert" style="border:var(--line)">${esc(P.err)}</p>`;
  if (m) {
    const done = m.files.filter(x => P.rows[x.u] === 'ok').reduce((a, b) => a + b.size, 0);
    h += `<p class="mono">Download total ${kB(m.total)} · <span id="prepnum">${kB(done)} de ${kB(m.total)}</span></p><div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100 * done / m.total)}"><i id="prepbar" style="width:${Math.round(100 * done / m.total)}%"></i></div>
<button class="fill black" data-a="prep" ${P.running || !P.sw ? 'disabled' : ''}>${P.running ? 'Conferindo…' : p.level === 3 ? 'Conferir de novo' : 'Baixar e conferir tudo'}</button>
<p class="mono" style="text-transform:none">Página controlada pelo service worker: ${P.controlled ? 'sim' : 'não'} · versão ${esc(m.version)}</p>`;
    for (const g of ['app', 'roteiro', 'fontes', 'mapa']) { const fs = m.files.filter(f => f.group === g); if (!fs.length) continue; const ok = fs.filter(f => P.rows[f.u] === 'ok').length;
      h += `<details style="border:var(--line);margin-top:8px"><summary style="padding:10px 12px">${GN[g]} · ${ok} de ${fs.length} · ${kB(fs.reduce((a, b) => a + b.size, 0))}</summary><div style="padding:0 12px 10px">${fs.map(f => `<div class="res"><span>${esc(f.u)} · ${kB(f.size)}</span><b data-res="${esc(f.u)}" class="${P.rows[f.u] === 'ok' ? 'ok' : 'bad'}">${P.rows[f.u] || '—'}</b></div>`).join('')}</div></details>`; }
  }
  h += `<p class="mono" style="text-transform:none;margin-top:12px">Este selo não substitui o teste: liga o modo avião, fecha e reabre o app, e só então marca a tarefa no checklist.</p></section>
<section class="blk y"><h3>No iPhone</h3><ol class="steps"><li>No Wi-Fi, abre o endereço <b>HTTPS</b> no Safari.</li><li>Compartilhar → Adicionar à Tela de Início.</li><li>Abre pelo ícone e toca em “Baixar e conferir tudo” aqui dentro.</li><li>Espera o selo “Pronto sem internet”.</li><li>Modo avião, fecha o app e reabre. Confere roteiro e mapa.</li></ol>
<p>O ícone e a aba do Safari guardam dados separados: prepara e anota no mesmo lugar onde vais usar. O sistema pode apagar dados locais de sites pouco usados, então exporta uma cópia no fim do dia.</p>
<p class="mono" style="text-transform:none">Armazenamento ${store.status.volatile ? 'indisponível (só memória)' : store.status.durable ? 'persistente concedido' : 'comum, sem garantia de permanência'}${P.est && P.est.usage != null ? ` · em uso ${kB(P.est.usage)}${P.est.quota ? ' de ' + kB(P.est.quota) : ''}` : ''}</p></section>
<section class="blk p"><h3>Cópia do diário</h3><p>${C.pad2(st.notes.length)} notas, ${st.notes.filter(n => n.photo).length} fotos, ${Object.keys(st.colors).length} cores, ${Object.keys(st.checks).length} tarefas marcadas.</p>
<button class="fill black" data-a="export">Exportar ZIP do diário</button><p class="mono" style="text-transform:none">Markdown, JSON versionado e imagens. O ponto de partida privado não entra. Um PNG do cartaz não é backup.</p>
<label class="btn fill paper" style="font:750 1.0625rem var(--sans);text-transform:none;letter-spacing:-.01em;margin-top:14px"><input type="file" accept=".zip,.json,application/zip,application/json" data-c="import-file" hidden>Restaurar ZIP ou importar JSON da prévia</label>
<div id="importbox">${importHTML()}</div></section>
<footer class="cred">Mapa: © OpenStreetMap contributors, licença ODbL. Dados derivados em data/geo/, com manifesto e script de geração no projeto.<br>Fontes: Archivo e IBM Plex Mono, SIL Open Font License.<br>Sem contas, sem analytics, sem envio de notas ou fotos a serviços externos.</footer>`;
  return h;
};

/* ---------- exportar ---------- */
export async function buildBackup() {
  await flush(); const st = JSON.parse(JSON.stringify(ctx.state)), enc = new TextEncoder(), files = [], missing = [];
  const ids = new Set([...st.notes.map(n => n.photo), st.poster && st.poster.cover, ...Object.values(st.colors).map(c => c.photo)].filter(Boolean));
  for (const id of ids) { const b = await photoBlob(id, 'full'); if (b) files.push({ name: `fotos/${id}.jpg`, data: new Uint8Array(await b.arrayBuffer()) }); else missing.push(id); }
  const doc = { format: 'abroca-emcampo', v: 2, edition: ctx.E.id, exported: new Date().toISOString(), tz: ctx.D.tz, photos: [...ids].filter(i => !missing.includes(i)), state: st };
  files.unshift({ name: 'diario.md', data: enc.encode(C.diaryMarkdown(ctx.D, ctx.E, st)) }, { name: 'em-campo.json', data: enc.encode(JSON.stringify(doc, null, 1)) });
  return { blob: zip(files), missing, count: ids.size - missing.length };
}
export function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); }
on('export', async () => {
  try { const b = await buildBackup(), name = `em-campo-${ctx.E.id}-${ctx.D.date}.zip`, file = new File([b.blob], name, { type: 'application/zip' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Diário Em Campo' }); toast('Cópia entregue ao sistema.'); return; } catch (e) { if (e.name === 'AbortError') return; } }
    download(b.blob, name); toast(`ZIP gerado com ${b.count} fotos.${b.missing.length ? ' ' + b.missing.length + ' fotos não estavam neste aparelho.' : ''}`);
  } catch (e) { toast('Não consegui exportar: ' + e.message, 5000); }
});

/* ---------- restaurar ---------- */
function importHTML() {
  const p = P.plan; if (!p) return '';
  if (p.error) return `<p class="alert" style="border:var(--line);margin-top:12px"><b>Não importei.</b> ${esc(p.error)}</p>`;
  const m = p.merge, nothing = !m.newNotes.length && !m.conflicts.length && !m.progress.length && !m.checks.length && !m.colors.length && !m.extras.length && !m.drafts.length && !m.colorConflicts.length;
  return `<div style="border:var(--line);background:var(--paper);padding:12px;margin-top:12px"><h3>Prévia da importação</h3><p class="mono">${esc(p.name)} · ${p.v1 ? 'JSON da prévia (v1)' : 'backup v2'}</p><dl class="kv">
<div><dt>Notas novas</dt><dd>${m.newNotes.length}</dd></div><div><dt>Notas idênticas, ignoradas</dt><dd>${m.dupNotes}</dd></div>
<div><dt>Notas em conflito</dt><dd>${m.conflicts.length}${m.conflicts.length ? ' · a tua versão fica; a importada entra como cópia marcada' : ''}</dd></div>
<div><dt>Fotos no arquivo</dt><dd>${p.photos.size}</dd></div>
<div><dt>Estados de visita novos</dt><dd>${m.progress.length}${m.progressKept.length ? ` · ${m.progressKept.length} diferentes dos teus, mantidos como estão` : ''}</dd></div>
<div><dt>Tarefas e cores novas</dt><dd>${m.checks.length} tarefas · ${m.colors.length} cores${m.colorConflicts.length ? ` · ${m.colorConflicts.length} cores diferentes vão para o histórico` : ''}</dd></div>
${p.problems.length ? `<div><dt>Itens inválidos ignorados</dt><dd>${p.problems.slice(0, 6).map(esc).join('<br>')}${p.problems.length > 6 ? `<br>e mais ${p.problems.length - 6}` : ''}</dd></div>` : ''}</dl>
${nothing ? '<p><b>Nada novo neste arquivo.</b></p>' : ''}<div class="actions">${nothing ? '' : '<button class="black" data-a="import-go">Importar sem apagar</button>'}<button data-a="import-no">Fechar</button></div></div>`;
}
export async function readImport(file) {
  const buf = await file.arrayBuffer(); let raw, photos = new Map();
  const isZip = new Uint8Array(buf.slice(0, 2)).join() === '80,75';
  if (isZip) { const z = await unzip(buf), j = z.get('em-campo.json'); if (!j) throw new Error('O ZIP não tem em-campo.json.'); raw = JSON.parse(new TextDecoder().decode(j)); for (const [n, d] of z) { const m = /^fotos\/([\w-]+)\.jpg$/.exec(n); if (m) photos.set(m[1], d); } }
  else raw = JSON.parse(new TextDecoder().decode(buf));
  if (raw && raw.format === 'abroca-emcampo') { if (raw.edition && raw.edition !== ctx.E.id) throw new Error('O backup é de outra edição (' + String(raw.edition).slice(0, 20) + ').'); raw = raw.state; }
  const { state, problems } = C.normalizeImport(raw, ctx.D, ctx.E);
  return { name: file.name, v1: state.sourceV === 1, inc: state, problems, photos, merge: C.planMerge(ctx.state, state) };
}
export async function applyImport(p) {
  let saved = 0, failed = 0;
  for (const [id, data] of p.photos) { if (await hasPhoto(id)) continue; try { await putPhotoBlob(id, new Blob([data], { type: 'image/jpeg' })); saved++; } catch { failed++; } }
  C.applyMerge(ctx.state, p.merge, true);
  if (p.inc.poster && !ctx.state.poster.phrase && p.inc.poster.phrase) ctx.state.poster.phrase = p.inc.poster.phrase;
  if (p.inc.poster && !ctx.state.poster.cover && p.inc.poster.cover) ctx.state.poster.cover = p.inc.poster.cover;
  await save(true); return { saved, failed };
}
on('import-file', async el => { const f = el.files && el.files[0]; if (!f) return; try { P.plan = await readImport(f); } catch (e) { P.plan = { error: e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : e.message }; } el.value = ''; const b = $('#importbox'); if (b) b.innerHTML = importHTML(); });
on('import-no', () => { P.plan = null; const b = $('#importbox'); if (b) b.innerHTML = ''; });
on('import-go', async () => { const p = P.plan; if (!p || p.error) return; const r = await applyImport(p); P.plan = null; refresh(); toast(`Importado. ${p.merge.newNotes.length + p.merge.conflicts.length} notas e ${r.saved} fotos entraram.${r.failed ? ' ' + r.failed + ' fotos falharam.' : ''}`, 4500); });
