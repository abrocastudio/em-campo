import * as C from './core.js';
import * as store from './store.js';
import { ctx, $, on, save, flush, toast, warn, openLayer, closeLayer, refresh, repaintTop, topLayer, copyText } from './ctx.js';
import { cover, band, icons } from './art.js';
import { addPhoto, delPhoto, hydrate } from './photos.js';
import './mapa.js';
import './atelie.js';
import './guardar.js';

const { esc, pad2, fmtHM, fmtMin } = C;
const S = () => ctx.D.stops, V = id => ctx.D.venues[id];
const idx = id => S().findIndex(s => s.id === id);
const num = id => pad2(idx(id) + 1);
const st = id => C.stState(ctx.state, id);
const legOf = s => C.leg(ctx.D, s, ctx.E.lineDir);
const ck = () => C.clock(ctx.D, ctx.sim);
const win = s => fmtHM(s.at) + (s.end ? '–' + fmtHM(s.end) : '');
const tLocal = iso => iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: ctx.D.tz, hour: '2-digit', minute: '2-digit' }).format(new Date(iso)).replace(':', 'h') : '';
const stLabel = id => { const p = ctx.state.progress[id]; return p ? ({ done: 'Concluída', skip: 'Pulada', here: 'Cheguei' }[p.st] + (p.at && p.st !== 'skip' ? ' ' + tLocal(p.at) : '')) : ''; };
const way = s => { const l = legOf(s); return l ? `${ctx.E.lineName} sentido ${l.dir}. ${l.from} até ${l.to}, ${l.n} paradas.` : s.route; };
const routeM = id => ctx.geo && ctx.geo.routes && ctx.geo.routes[id] ? ctx.geo.routes[id].m : null;
const distTxt = id => { const m = routeM(id); return m ? `≈ ${m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m'} a pé` : ''; };
const walkURL = v => 'https://maps.apple.com/?dirflg=w&daddr=' + encodeURIComponent(v.address + ', Chile');
ctx.h = { S, V, idx, num, st, legOf, ck, win, tLocal, stLabel, way, distTxt };

/* ---------- moldura ---------- */
const TABS = [['roteiro', 'Roteiro'], ['mapa', 'Mapa'], ['caderno', 'Caderno'], ['atelie', 'Ateliê']];
const scrolls = {};
function chrome() {
  $('#nav').innerHTML = TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" ${ctx.tab === k ? 'aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 24 24">${icons[k]}</svg>${n}</button>`).join('');
  $('#fab').hidden = !(ctx.tab === 'roteiro' || ctx.tab === 'mapa');
  const n = $('#netst'), p = ctx.prep; n.textContent = p.short; n.className = 'netst ' + (p.level === 3 ? 'ok' : p.level > 0 ? 'part' : '');
  n.setAttribute('aria-label', 'Estado offline: ' + p.label + '. Abrir Guardar.');
  document.body.classList.toggle('offline', !navigator.onLine);
  $('#edcode').textContent = ctx.E.code;
}
ctx.renders.chrome = chrome;
export function go(tab) {
  scrolls[ctx.tab] = scrollY; ctx.tab = tab;
  for (const [k] of TABS) $('#tab-' + k).hidden = k !== tab;
  refresh(); scrollTo(0, scrolls[tab] || 0);
}
ctx.go = go;
on('tab', el => { while (topLayer()) { history.back(); return setTimeout(() => go(el.dataset.v), 30); } go(el.dataset.v); });
addEventListener('online', chrome); addEventListener('offline', chrome);

/* ---------- roteiro ---------- */
function ticket(s, i, focus) {
  const stt = st(s.id), lab = stLabel(s.id);
  return `<button class="ticket ${stt} ${i === focus ? 'focus' : ''}" data-a="ficha" data-v="${s.id}" aria-label="${pad2(i + 1)}, ${fmtHM(s.at)}, ${esc(s.title)}, ${lab || 'pendente'}">
<span class="n" aria-hidden="true">${pad2(i + 1)}</span><time>${fmtHM(s.at)}</time>
<span class="t"><b>${esc(s.title)}</b><small>${lab ? `<span class="stamp ${stt} ${ctx.hit === s.id ? 'hit' : ''}">${lab}</span>` : `Previsto ${win(s)} · ${esc(s.kind)}`}</small></span><span aria-hidden="true">›</span></button>`;
}
function roteiro() {
  const D = ctx.D, E = ctx.E, k = ck(), sc = C.schedule(D, E, ctx.state, k), f = S()[sc.focus], started = Object.keys(ctx.state.progress).length > 0;
  const hora = fmtMin(k.mode === 'sim' ? k.min : k.real.min);
  let h = cover({ colors: ctx.state.colors, word: E.coverWord, outline: E.coverOutline, number: E.number, caption: E.caption, day: 'TER 22.12.2026', time: (k.mode === 'sim' ? 'SIM ' : '') + hora + ' SCL', strip: started || (k.mode === 'live' && !sc.before) || k.mode === 'sim' });
  if (k.mode === 'sim') h += `<div class="simbar"><span>Simulação · ${hora} · não é a hora real</span><button data-a="sim-off">Relógio real</button></div>`;
  h += `<div class="rail"><span>${k.mode === 'consulta' ? `Consulta · hoje não é 22/12 · ${fmtMin(k.real.min)} em Santiago` : `Terça 22.12 · ${hora} em Santiago`}</span><span class="num">${pad2(sc.done)} de ${S().length}</span></div>`;
  if (sc.before || (k.mode === 'consulta' && !started)) {
    const pt = E.preTasks.filter(key => !ctx.state.checks[key]).length;
    h += `<section class="blk p"><div class="meta"><span class="chip">Preparar saída</span><b>Saída ${fmtHM(S()[0].at)}</b></div>
${E.preTasks.map(taskRow).join('')}
<p style="margin:10px 0 0">${ctx.prep.level === 3 ? 'Pronto sem internet neste navegador.' : 'Antes de sair do Wi-Fi, baixa tudo em Guardar.'} ${pt ? '' : 'Checklist de saída completo.'}</p>
<button class="fill ${ctx.prep.level === 3 ? 'paper' : 'black'}" data-a="go-guardar">Preparar para sair · ${esc(ctx.prep.label)}</button></section>`;
  }
  if (sc.jump >= 0) { const j = S()[sc.jump]; h += `<div class="alert y"><b>Pelo horário já seria ${num(j.id)} ${esc(j.title)} (${fmtHM(j.at)}).</b> As etapas anteriores continuam pendentes.<div class="actions"><button class="black" data-a="jump" data-v="${j.id}">Ir para o horário atual</button></div></div>`; }
  if (sc.advice) { const a = sc.advice, names = a.flex.map(id => S()[idx(id)].title).join(' ou '), prot = a.protect.map(id => S()[idx(id)].title).join(', ');
    h += `<div class="alert"><b>${a.late ? `Atraso de ${a.late} min sobre o previsto.` : 'Plano atrasado.'}</b> Sugestão: encurtar ${esc(names)}. ${esc(prot)} fica como está. Nada muda sem o teu toque.<div class="actions">${a.flex.map(id => `<button data-a="skip" data-v="${id}">Pular ${esc(S()[idx(id)].title)}</button>`).join('')}</div></div>`; }
  if (f) {
    const here = st(f.id) === 'here', lim = f.end ? `Até ${fmtHM(f.end)}` : `Partida ${fmtHM(f.at)}`, d = distTxt(f.id);
    h += `<section class="now ${here ? 'here' : ''}" aria-label="Agora"><div class="meta"><span class="chip">${here ? 'Aqui' : sc.before ? 'Primeiro' : k.mode === 'consulta' ? 'Próxima pendente' : 'Agora'}</span><b class="num">${num(f.id)} · ${win(f)}</b>${f.line ? `<span class="chip line">${E.lineName}</span>` : ''}</div>
<h1>${esc(f.title)}</h1><ul class="lines"><li>${esc(way(f))}</li><li><b>${lim}</b>${d ? ' · ' + d : ''}${here ? ' · ' + stLabel(f.id).toLowerCase() : ''}</li>${f.alert ? `<li><b>Atenção.</b> ${esc(f.alert)}</li>` : ''}</ul>
<div class="actions"><button class="black" data-a="rua" data-v="${f.id}">Como chegar</button>${here ? `<button class="greenb" data-a="done" data-v="${f.id}">Concluir</button>` : `<button class="yellow" data-a="here" data-v="${f.id}">Cheguei</button>`}</div></section>`;
    const nx = S()[sc.next];
    if (nx) h += `<button class="next" data-a="ficha" data-v="${nx.id}"><span class="chip mono">Depois</span><b>${esc(nx.title)}</b><time>${fmtHM(nx.at)}</time></button>`;
  } else h += `<section class="now"><div class="meta"><span class="chip">Fim de percurso</span></div><h1>Roteiro fechado</h1><ul class="lines"><li>${sc.done} concluídas, ${sc.skip} puladas. Reabre qualquer etapa pela agenda.</li><li>Exporta o diário no Caderno antes de dormir.</li></ul><div class="actions"><button class="black" data-a="go-guardar">Guardar e levar</button></div></section>`;
  if (sc.skipped.length) h += `<div class="alert y">Pendências deixadas para trás: ${sc.skipped.map(i => `${pad2(i + 1)} ${esc(S()[i].title)}`).join(', ')}.<div class="actions"><button data-a="unjump">Voltar às pendências</button></div></div>`;
  const co = C.costs(D);
  h += `<div class="heading"><h2>Agenda</h2><small>Previsto × feito</small></div>` + S().map((s, i) => ticket(s, i, sc.focus)).join('');
  h += `<section class="sum"><h3>Resumo</h3><dl class="kv">
<div><dt>Entradas</dt><dd>${co.items.map(x => `${esc(x.name)}: ${esc(x.label)}`).join('<br>') || 'Sem custo informado'}${co.total ? `<br><b>Total previsto ${C.clp(co.total)}</b>, cada lugar contado uma vez.` : ''}</dd></div>
<div><dt>Checklist de saída</dt><dd>${E.preTasks.filter(key => ctx.state.checks[key]).length} de ${E.preTasks.length} · <button class="btn" style="min-height:44px;padding:0;text-decoration:underline" data-a="go-check">abrir checklist</button></dd></div>
<div><dt>${esc(E.collection)} · ${Object.keys(ctx.state.colors).length} de ${D.red.length}</dt><dd><div class="reds" role="img" aria-label="${D.red.map((r, i) => r + ': ' + (ctx.state.colors[i] ? ctx.state.colors[i].hex : 'vazio')).join(', ')}">${D.red.map((r, i) => `<span style="background:${ctx.state.colors[i] ? ctx.state.colors[i].hex : 'var(--paper)'}"></span>`).join('')}</div></dd></div></dl></section>`;
  h += `<section class="tools"><label>Simular hora em Santiago<input type="time" id="simtime" value="${ctx.sim || ''}"></label><div class="actions" style="margin:0"><button data-a="sim-on">Simular esta hora</button>${ctx.sim ? '<button data-a="sim-off">Relógio real</button>' : ''}</div>
<p class="mono" style="text-transform:none">A simulação só muda o que a tela mostra. Nada é concluído sozinho.</p></section>
<footer class="cred">Dados conferidos em ${D.verified.split('-').reverse().join('/')}. Horários de visita são escolhas de roteiro. Tempos de trânsito e a pausa são estimativas. Sem trem em tempo real.</footer>`;
  $('#tab-roteiro').innerHTML = h; ctx.hit = null;
}
ctx.renders.roteiro = roteiro;

function setSt(id, v) {
  if (v) ctx.state.progress[id] = { st: v, at: new Date().toISOString() }; else delete ctx.state.progress[id];
  if (v === 'done' || v === 'skip') { if (ctx.state.focus === id) ctx.state.focus = null; }
  ctx.hit = id; save(true); refresh();
  toast({ here: 'Chegada marcada.', done: `Concluída. ${C.schedule(ctx.D, ctx.E, ctx.state, ck()).done} de ${S().length}.`, skip: 'Pulada. Dá para devolver pela ficha.', '': 'Desfeito. Voltou a pendente.' }[v || '']);
}
on('here', el => setSt(el.dataset.v, 'here'));
on('done', el => setSt(el.dataset.v, 'done'));
on('skip', el => setSt(el.dataset.v, 'skip'));
on('undo', el => setSt(el.dataset.v, ''));
on('jump', el => { ctx.state.focus = el.dataset.v; save(); refresh(); scrollTo(0, 0); });
on('unjump', () => { ctx.state.focus = null; save(); refresh(); });
on('sim-on', () => { const v = $('#simtime').value; if (!/^\d\d:\d\d$/.test(v)) return toast('Escolhe uma hora para simular.'); ctx.sim = v; refresh(); scrollTo(0, 0); });
on('sim-off', () => { ctx.sim = null; refresh(); });
on('go-guardar', () => { ctx.cadView = 'guardar'; if (topLayer()) { history.back(); setTimeout(() => go('caderno'), 30); } else go('caderno'); scrolls.caderno = 0; scrollTo(0, 0); });
on('go-check', () => { ctx.cadView = 'check'; go('caderno'); scrollTo(0, 0); });

/* ---------- checklist ---------- */
function taskText(key) { const m = /^(.+)-(\d+)$/.exec(key), s = m && S()[idx(m[1])]; if (s && s.tasks[m[2]]) return s.tasks[m[2]]; const x = ctx.state.extraTasks.find(t => t.key === key); return x ? x.text : null; }
function taskRow(key) {
  const t = taskText(key); if (t == null) return '';
  const extra = key.startsWith('x-'), off = key === ctx.E.offlineTask;
  return `<label class="task"><input type="checkbox" data-c="check" data-v="${key}" ${ctx.state.checks[key] ? 'checked' : ''}><span>${esc(t)}${off ? '<small class="mono">Teste manual. Marcar aqui não atesta que o mapa foi salvo.</small>' : ''}${key === ctx.E.collectionTask ? `<small class="mono">${Object.keys(ctx.state.colors).length} de ${ctx.D.red.length} no Ateliê</small>` : ''}</span>${extra ? `<button class="x" data-a="task-del" data-v="${key}" aria-label="Excluir tarefa ${esc(t)}">×</button>` : ''}</label>`;
}
on('check', el => { if (el.checked) ctx.state.checks[el.dataset.v] = true; else delete ctx.state.checks[el.dataset.v]; save(); });
on('task-add', el => { const inp = el.closest('.addtask').querySelector('input'), text = inp.value.trim(); if (!text) return toast('Escreve a tarefa.'); ctx.state.extraTasks.push({ key: 'x-' + C.uid(), text: text.slice(0, 300), stop: el.dataset.v || null }); save(); refresh(); });
on('task-del', el => { if (!confirm('Excluir esta tarefa?')) return; ctx.state.extraTasks = ctx.state.extraTasks.filter(t => t.key !== el.dataset.v); delete ctx.state.checks[el.dataset.v]; save(); refresh(); });
const addTask = stop => `<div class="addtask"><label>Nova tarefa<input type="text" maxlength="300" placeholder="Só neste aparelho" enterkeyhint="done"></label><button class="fill" style="margin-top:0" data-a="task-add" data-v="${stop || ''}">Adicionar tarefa</button></div>`;

/* ---------- ficha ---------- */
function metroCard(s, open) {
  const l = legOf(s), passed = ctx.state.metro[s.id] || 0;
  return `<section class="metro" aria-label="Trecho de metrô"><div class="mh"><span class="lbadge">${ctx.E.lineName}</span><div><small>Sentido</small><div class="heavy" style="font-size:1.6rem">${esc(l.dir)}</div></div><b class="mono" style="margin-left:auto">${l.n} paradas</b></div>
${open ? `<ol class="track">${l.seq.map((x, i) => `<li class="${i === 0 || i === l.n ? 'end' : ''} ${i <= passed && i > 0 ? 'passed' : ''} ${i === passed + 1 ? 'cur' : ''}"><span>${esc(x)}<small> · ${i === 0 ? 'embarque' : i === l.n ? 'desembarque' : i + 'ª'}</small></span>${i === passed + 1 ? `<button data-a="passei" data-v="${s.id}">Passei por aqui</button>` : i <= passed && i > 0 ? '<small>passou</small>' : ''}</li>`).join('')}</ol>
<p class="mono" style="padding:0 12px 10px;margin:0;text-transform:none">${passed >= l.n ? 'Desembarque marcado.' : `Faltam ${l.n - passed} paradas. Avanço só pelo teu toque: no túnel o app não adivinha onde estás.`} ${passed ? `<button class="btn" style="min-height:44px;text-decoration:underline;padding:0 4px" data-a="passei-reset" data-v="${s.id}">Recomeçar</button>` : ''}</p>` : ''}</section>`;
}
on('passei', el => { const s = S()[idx(el.dataset.v)], l = legOf(s); ctx.state.metro[s.id] = Math.min(l.n, (ctx.state.metro[s.id] || 0) + 1); save(); refresh(); });
on('passei-reset', el => { delete ctx.state.metro[el.dataset.v]; save(); refresh(); });

function contacts(s, v) {
  const L = [];
  if (v.address) L.push(`<a class="btn needs-net wide" target="_blank" rel="noopener noreferrer" href="${esc(walkURL(v))}">Trajeto a pé<small>abre o Mapas · precisa de rede</small></a>`);
  if (v.phone) L.push(`<a class="btn" href="tel:${esc(v.phone.replace(/[^+\d]/g, ''))}">Ligar<small>${esc(v.phone)}</small></a>`);
  if (v.mail) L.push(`<a class="btn needs-net" href="mailto:${esc(v.mail)}">E-mail<small>${esc(v.mail)}</small></a>`);
  if (v.ig) L.push(`<a class="btn needs-net" target="_blank" rel="noopener noreferrer" href="https://www.instagram.com/${esc(v.ig)}/">Instagram<small>@${esc(v.ig)} · rede</small></a>`);
  if (v.site) L.push(`<a class="btn needs-net" target="_blank" rel="noopener noreferrer" href="${esc(v.site)}">Site oficial<small>precisa de rede</small></a>`);
  if (s.url) L.push(`<a class="btn needs-net" target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">Exposição<small>precisa de rede</small></a>`);
  return L.length ? `<div class="links">${L.join('')}</div>${navigator.onLine ? '' : '<p class="mono" style="text-transform:none">Sem internet agora. Telefone e endereço continuam legíveis aqui.</p>'}` : '';
}
function ficha(id) {
  const D = ctx.D, E = ctx.E, s = S()[idx(id)], i = idx(id), v = s.venue ? V(s.venue) : null, stt = st(id), tr = C.isTransit(s), d = distTxt(id);
  const hours = s.hours || (v && v.hours) || '', srcs = [...(v && v.sources || []), ...(s.url ? [s.url] : []), ...(s.line ? [D.l1Source] : [])];
  let h = band(i, E.motifs[id]);
  h += `<header class="fhead"><span class="bign" aria-hidden="true">${pad2(i + 1)}</span><div class="meta"><span class="chip">${tr ? 'Trecho' : 'Visita'} ${win(s)}</span><span>${esc(s.kind)}</span></div><h1>${esc(s.title)}</h1>
<p style="margin:10px 0 0">${stt ? `<span class="stamp ${stt} ${ctx.hit === id ? 'hit' : ''}">${stLabel(id)}</span>` : '<span class="mono">Pendente · horário previsto, ainda não feito</span>'}</p></header>
<div class="blk" style="padding-top:0;padding-bottom:12px"><div class="actions">${stt !== 'done' ? `<button class="greenb" data-a="done" data-v="${id}">Concluir</button>` : ''}${!stt ? `<button data-a="skip" data-v="${id}">Pular</button>` : `<button data-a="undo" data-v="${id}">Desfazer</button>`}<button class="yellow" data-a="registrar" data-v="${id}">Registrar</button></div>
<div class="actions"><button class="black" data-a="rua" data-v="${id}">Como chegar</button>${!stt ? `<button data-a="here" data-v="${id}">Cheguei</button>` : ''}</div></div>`;
  if (s.alert) h += `<p class="alert"><b>Atenção.</b> ${esc(s.alert)}</p>`;
  if (id === E.tightLeg) h += `<p class="alert y"><b>Pouca folga.</b> Metrô previsto para ${fmtHM(s.at)}. Se atrasar, encurta ${E.flex.map(x => esc(S()[idx(x)].title)).join(' ou ')} e preserva ${E.protect.map(x => esc(S()[idx(x)].title)).join(', ')}.</p>`;
  h += `<section class="blk"><h3>${tr ? 'Trajeto' : 'Acesso'}</h3>${s.line ? metroCard(s, true) : ''}<p>${esc(s.route)}</p>${d ? `<p class="mono">${d} · trecho calculado sobre a malha do OSM</p>` : ''}</section>`;
  if (v) h += `<section class="blk y"><small>${tr ? 'Destino' : 'Lugar'}</small><h3 lang="es">${esc(v.name)}</h3><dl class="kv">
<div><dt>Endereço</dt><dd class="copy"><span lang="es">${esc(v.address)}</span><button data-a="copy" data-v="${esc(v.address)}">Copiar</button></dd></div>
${hours ? `<div><dt>Funcionamento${tr ? ' do destino' : ''}</dt><dd>${esc(hours)}</dd></div>` : ''}
<div><dt>${tr ? 'Janela do trecho' : 'Intervalo da visita'}</dt><dd>${win(s)} · ${tr ? 'estimativa de trânsito' : 'escolha de roteiro'}</dd></div>
${v.price && !tr ? `<div><dt>Entrada</dt><dd>${esc(v.price)}</dd></div>` : ''}
${E.nearStation[s.venue] ? `<div><dt>Estação ${E.lineName}</dt><dd>${esc(E.nearStation[s.venue])}</dd></div>` : ''}
${v.phone ? `<div><dt>Telefone</dt><dd class="copy"><span>${esc(v.phone)}</span><button data-a="copy" data-v="${esc(v.phone)}">Copiar</button></dd></div>` : ''}
${v.note ? `<div><dt>Nota</dt><dd>${esc(v.note)}</dd></div>` : ''}</dl>${contacts(s, v)}
<button class="fill paper" data-a="ver-mapa" data-v="${s.venue}">Ver no mapa</button></section>`;
  if (s.venue === 'base' || id === S()[0].id) h += `<section class="blk"><h3>Ponto de partida</h3><p>Referência pública: ${esc(D.venues.base.name)}. Se quiseres, guarda aqui o teu ponto privado. Fica só neste aparelho e não entra em backup, cartaz nem registro.</p>
<label>Ponto privado<input type="text" id="origin" data-i="origin" value="${esc(ctx.priv.origin)}" autocomplete="off" placeholder="Opcional"></label>${ctx.priv.origin ? '<button class="fill" style="margin-top:0" data-a="origin-del">Apagar ponto privado</button>' : ''}</section>`;
  h += `<div class="quote"><small>Pergunta de pesquisa</small>${esc(s.brief)}</div>`;
  h += `<section class="blk"><h3>Checklist</h3>${s.tasks.map((x, j) => taskRow(id + '-' + j)).join('')}${ctx.state.extraTasks.filter(t => t.stop === id).map(t => taskRow(t.key)).join('')}</section>`;
  h += `<details><summary>Conferir dados</summary><div><p>Consultado em ${D.verified.split('-').reverse().join('/')}. Horário de visita é escolha de roteiro, não horário oficial.</p>${s.venue === 'dos' ? '<p>A fonte abaixo é de uma loja e documenta só a localização da galeria. Não é contato da galeria.</p>' : ''}${srcs.length ? srcs.map(u => `<a class="needs-net" target="_blank" rel="noopener noreferrer" href="${esc(u)}">${esc(u.replace(/^https?:\/\//, ''))}</a>`).join('<br>') : '<p>Sem fonte externa para esta etapa.</p>'}</div></details>`;
  const nx = S()[i + 1]; if (nx) h += `<button class="next" data-a="ficha-swap" data-v="${nx.id}"><span class="chip mono">Depois</span><b>${esc(nx.title)}</b><time>${fmtHM(nx.at)}</time></button>`;
  ctx.hit = null; return h;
}
function openFicha(id) { ctx.fichaId = id; const L = openLayer('ficha', () => ficha(ctx.fichaId), { title: 'Ficha: ' + S()[idx(id)].title, onClose: () => { ctx.fichaId = null; } }); return L; }
on('ficha', el => openFicha(el.dataset.v));
on('ficha-swap', el => { ctx.fichaId = el.dataset.v; repaintTop(); topLayer().el.scrollTop = 0; });
on('copy', el => copyText(el.dataset.v));
let ot; on('origin', el => { ctx.priv.origin = el.value.slice(0, 200); clearTimeout(ot); ot = setTimeout(() => store.put('kv', 'private', { ...ctx.priv }).catch(() => { }), 300); });
on('origin-del', () => { ctx.priv.origin = ''; store.put('kv', 'private', { ...ctx.priv }).catch(() => { }); refresh(); toast('Ponto privado apagado.'); });
on('ver-mapa', el => { ctx.mapFocus = el.dataset.v; const n = document.querySelectorAll('.layer').length; if (n) history.go(-n); setTimeout(() => go('mapa'), 60); });

/* ---------- modo rua ---------- */
function rua(id) {
  const s = S()[idx(id)], v = s.venue ? V(s.venue) : null, l = legOf(s), stt = st(id), d = distTxt(id);
  let h = `<div class="rail"><span>${num(id)} · ${esc(s.title)}</span><span>${win(s)}</span></div><div class="big">`;
  if (l) h += `<p><small>Linha · sentido</small><span class="lbadge" style="font-style:normal;margin-right:8px">${ctx.E.lineName}</span>${esc(l.dir)}</p><p class="sm"><small>Embarque → desembarque</small>${esc(l.from)} → ${esc(l.to)}</p><p><small>Contagem · a estação de embarque não conta</small>${l.n} paradas</p>`;
  else if (v) h += `<p lang="es"><small>Destino</small>${esc(v.name)}</p><p class="sm" lang="es"><small>Endereço</small>${esc(v.address)}</p><p class="sm"><small>${s.end ? 'Chegar até' : 'Partida'}</small>${fmtHM(s.end || s.at)}${d ? ' · ' + d : ''}</p>`;
  else h += `<p><small>Etapa</small>${esc(s.title)}</p><p class="sm"><small>Até</small>${fmtHM(s.end || s.at)}</p>`;
  h += `</div>`;
  if (l) h += `<div class="pad" style="padding-top:8px"><button class="fill black" style="margin-top:0" data-a="rua-est" aria-expanded="${!!ctx.ruaOpen}">${ctx.ruaOpen ? 'Ocultar estações' : 'Ver estações'}</button>${ctx.ruaOpen ? metroCard(s, true) : ''}</div>`;
  h += `<p class="txt">${esc(s.route)}</p>`;
  if (s.alert) h += `<p class="alert"><b>Atenção.</b> ${esc(s.alert)}</p>`;
  h += `<div class="pad" style="padding-top:0"><div class="actions">${stt === 'here' ? `<button class="greenb" data-a="done" data-v="${id}">Concluir</button>` : stt ? `<button data-a="undo" data-v="${id}">Desfazer</button>` : `<button class="yellow" data-a="here" data-v="${id}">Cheguei</button>`}<button data-a="registrar" data-v="${id}">Registrar</button></div>
${v ? `<div class="actions"><button data-a="ver-mapa" data-v="${s.venue}">Ver no mapa</button><a class="btn needs-net" target="_blank" rel="noopener noreferrer" href="${esc(walkURL(v))}">Trajeto a pé · rede</a></div>` : ''}
${stt ? `<p><span class="stamp ${stt} ${ctx.hit === id ? 'hit' : ''}">${stLabel(id)}</span></p>` : ''}
<p class="mono" style="text-transform:none">${l ? 'Sem trem em tempo real. Confere o letreiro da plataforma.' : d ? 'Distância calculada antes do passeio sobre ruas do OSM. Segue a sinalização da rua.' : 'Instrução escrita. O app não simula navegação curva a curva.'}</p></div>`;
  ctx.hit = null; return h;
}
on('rua', el => { ctx.ruaId = el.dataset.v; ctx.ruaOpen = false; openLayer('rua', () => rua(ctx.ruaId), { cls: 'rua', title: 'Como chegar: ' + S()[idx(el.dataset.v)].title }); });
on('rua-est', () => { ctx.ruaOpen = !ctx.ruaOpen; repaintTop(); });

/* ---------- registrar ---------- */
let form = null; // rascunho em edição
const DRAW = 'Forma: \nCor: \nProporção: \nMaterial: \nO que se repete: ';
function regHTML() {
  const f = form, s = f.stop ? S()[idx(f.stop)] : null, E = ctx.E;
  return `<div class="heading pk"><h2>${f.edit ? 'Editar nota' : 'Registrar'}</h2><small>${f.edit ? tLocal(f.at) : 'hora automática'}</small></div><form class="pad" id="regform" onsubmit="return false">
<label>Parada<select data-c="reg-stop">${f.edit || !f.stop ? `<option value="" ${f.stop ? '' : 'selected'}>Sem parada</option>` : ''}${S().map((x, i) => `<option value="${x.id}" ${x.id === f.stop ? 'selected' : ''}>${pad2(i + 1)} · ${fmtHM(x.at)} · ${esc(x.title)}</option>`).join('')}</select></label>
<label>Nota<textarea id="regbody" data-i="reg-body" placeholder="${esc(s ? s.brief : 'Uma frase, uma ideia…')}">${esc(f.body)}</textarea></label>
${s ? `<p class="mono" style="text-transform:none;margin-top:-6px">Sugestão: ${esc(s.brief)}</p>` : ''}
<label class="task" style="border:0"><input type="checkbox" data-c="reg-nophoto" ${f.noPhoto ? 'checked' : ''}><span style="text-decoration:none;color:inherit">Nesta sala não pode fotografar</span></label>
${f.noPhoto ? `<button type="button" class="fill" style="margin-top:0" data-a="reg-draw">Desenhar em palavras</button><p class="mono" style="text-transform:none">Sem foto: descreve forma, cor, proporção e material.</p>` : `
<div id="regphoto">${f.photo ? `<img class="photo-prev" data-photo="${f.photo}" data-kind="full" alt="Foto desta nota"><button type="button" class="btn" style="text-decoration:underline" data-a="reg-photo-del">Remover foto</button>` : ''}${f.photoErr ? `<p class="alert" style="margin:0 0 10px;border:var(--line)"><b>A foto falhou.</b> ${esc(f.photoErr)}. A nota pode ser salva assim mesmo; tenta a foto de novo quando der.</p>` : ''}</div>
<div class="actions" style="margin:0 0 12px"><label class="btn" style="font:750 1.0625rem var(--sans);text-transform:none;letter-spacing:-.01em"><input type="file" accept="image/*" capture="environment" data-c="reg-file" hidden>Tirar foto</label><label class="btn" style="font:750 1.0625rem var(--sans);text-transform:none;letter-spacing:-.01em"><input type="file" accept="image/*" data-c="reg-file" hidden>Escolher foto</label></div>
<label>Foto da Sony, pelo nome do arquivo<input type="text" data-i="reg-sony" value="${esc(f.sony)}" placeholder="DSC01234.ARW" autocapitalize="characters" autocomplete="off"></label>`}
<fieldset style="border:0;padding:0;margin:0"><legend class="mono">Etiquetas</legend><div class="chips">${E.tags.map(t => `<button type="button" data-a="reg-tag" data-v="${esc(t)}" aria-pressed="${f.tags.includes(t)}">${esc(t)}</button>`).join('')}</div></fieldset>
<label>Projeto, se fizer sentido<select data-c="reg-proj"><option value="">Nenhum</option>${ctx.D.projects.map(p => `<option ${p === f.project ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
<div class="actions"><button type="button" class="black" data-a="reg-save">${f.edit ? 'Salvar alterações' : 'Salvar nota'}</button></div>
<p id="regmsg" class="mono" role="status" style="text-transform:none">${f.edit ? '' : 'O rascunho fica guardado se saíres desta tela.'}</p></form>`;
}
function keepDraft() { if (!form || form.edit) return; const k = form.stop || '_'; const { body, tags, project, sony, photo, noPhoto } = form; if (body || photo || sony || tags.length) ctx.state.drafts[k] = { body, tags, project, sony, photo, noPhoto }; else delete ctx.state.drafts[k]; save(); }
function openReg(stopId, note) {
  if (note) form = { edit: note.uid, at: note.at, stop: note.stop, body: note.body, tags: [...(note.tags || [])], project: note.project || '', sony: note.sony || '', photo: note.photo || null, noPhoto: !!note.noPhoto, photo0: note.photo || null };
  else { const d = ctx.state.drafts[stopId || '_'] || {}; form = { stop: stopId || null, body: d.body || '', tags: d.tags || [], project: d.project || '', sony: d.sony || '', photo: d.photo || null, noPhoto: !!d.noPhoto }; }
  const L = openLayer('registrar', regHTML, { title: 'Registrar', fixed: true, onClose: () => { keepDraft(); form = null; } });
  L.after = hydrate; hydrate(L.el);
}
const reReg = () => { const b = $('#regbody'); if (b) form.body = b.value; repaintTop(); };
on('registrar', el => { const sc = C.schedule(ctx.D, ctx.E, ctx.state, ck()); openReg(el.dataset.v || ctx.fichaId || (S()[sc.focus] || {}).id || null); });
on('reg-body', el => { form.body = el.value; keepDraft(); });
on('reg-sony', el => { form.sony = el.value.slice(0, 120); keepDraft(); });
on('reg-stop', el => { const old = form.stop || '_'; form.body = $('#regbody').value; if (!form.edit) { delete ctx.state.drafts[old]; } form.stop = el.value || null; keepDraft(); reReg(); });
on('reg-proj', el => { form.project = el.value; keepDraft(); });
on('reg-tag', el => { const t = el.dataset.v; form.tags = form.tags.includes(t) ? form.tags.filter(x => x !== t) : [...form.tags, t]; el.setAttribute('aria-pressed', form.tags.includes(t)); keepDraft(); });
on('reg-nophoto', el => { form.noPhoto = el.checked; keepDraft(); reReg(); });
on('reg-draw', () => { const b = $('#regbody'); b.value = (b.value ? b.value.replace(/\s*$/, '\n') : '') + DRAW; form.body = b.value; keepDraft(); b.focus(); });
on('reg-file', async el => {
  const file = el.files && el.files[0]; if (!file) return; $('#regmsg').textContent = 'Preparando a foto…';
  try { const p = await addPhoto(file); if (form.photo && form.photo !== form.photo0) await delPhoto(form.photo); form.photo = p.id; form.photoErr = ''; if (!p.original) toast('Foto salva em cópia reduzida. O original não coube.'); }
  catch (e) { form.photoErr = e.message || 'Erro desconhecido'; }
  keepDraft(); reReg();
});
on('reg-photo-del', async () => { if (form.photo && form.photo !== form.photo0) await delPhoto(form.photo); form.photo = null; keepDraft(); reReg(); });
on('reg-save', async () => {
  const f = form; f.body = $('#regbody').value; const body = f.body.replace(/\s+$/, '');
  if (!body && !f.photo && !f.sony.trim()) { $('#regmsg').textContent = 'Escreve uma frase, junta uma foto ou anota o arquivo da Sony.'; $('#regbody').focus(); return; }
  if (f.edit) { const n = ctx.state.notes.find(x => x.uid === f.edit); if (n) { Object.assign(n, { stop: f.stop, body, tags: f.tags, project: f.project, sony: f.sony.trim(), photo: f.photo, noPhoto: f.noPhoto, edited: new Date().toISOString() }); if (f.photo0 && f.photo0 !== f.photo) { await delPhoto(f.photo0); for (const c of Object.values(ctx.state.colors)) if (c.photo === f.photo0) c.photo = null; if (ctx.state.poster.cover === f.photo0) ctx.state.poster.cover = null; } } }
  else { ctx.state.notes.unshift({ uid: 'n-' + C.uid(), stop: f.stop, body, tags: f.tags, project: f.project, sony: f.sony.trim(), photo: f.photo, noPhoto: f.noPhoto, at: new Date().toISOString() }); delete ctx.state.drafts[f.stop || '_']; }
  form = { edit: 'saved' }; // impede regravar o rascunho ao fechar
  const ok = await save(true); toast(ok === false ? 'Nota em memória. O armazenamento falhou: exporta uma cópia.' : store.status.volatile ? 'Nota em memória. Exporta antes de fechar.' : 'Nota salva neste aparelho.');
  closeLayer();
});

/* ---------- caderno ---------- */
ctx.cadView = 'notas'; ctx.nf = { q: '', tag: '', stop: '', project: '' };
function noteCards() {
  const f = ctx.nf, q = f.q.trim().toLocaleLowerCase('pt-BR');
  const list = ctx.state.notes.filter(n => (!f.tag || (n.tags || []).includes(f.tag)) && (!f.stop || n.stop === f.stop) && (!f.project || n.project === f.project) && (!q || [n.body, n.sony, n.project, (n.tags || []).join(' '), (S()[idx(n.stop)] || {}).title].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  if (!ctx.state.notes.length) return `<div class="empty"><h3>Caderno em branco</h3><p>Toca em Registrar em qualquer parada. Uma frase basta. Foto sem texto também vale.</p><button class="fill yellow" data-a="registrar">Registrar agora</button></div>`;
  if (!list.length) return `<div class="empty"><p>Nenhuma nota com este filtro.</p><button class="fill" data-a="nf-clear">Limpar filtros</button></div>`;
  return `<div class="sheetc">${list.map(n => { const s = S()[idx(n.stop)];
    return `<article class="card">${n.photo ? `<button class="ph" data-a="note-edit" data-v="${n.uid}" aria-label="Abrir nota com foto"><img data-photo="${n.photo}" alt="Foto da nota" loading="lazy"></button>` : `<button class="ph tx" data-a="note-edit" data-v="${n.uid}" aria-label="Abrir nota">${esc((n.body || n.sony || '').slice(0, 140))}</button>`}
<div class="cm">${tLocal(n.at)} · ${s ? num(s.id) + ' ' + esc(s.title) : 'Sem parada'}${n.project ? ' · ' + esc(n.project) : ''}</div>
${n.photo && n.body ? `<div class="cb">${esc(n.body)}</div>` : ''}${n.sony ? `<div class="cm">Sony ${esc(n.sony)}</div>` : ''}${(n.tags || []).length ? `<div class="cm">${n.tags.map(esc).join(' · ')}</div>` : ''}
<div class="ca"><button data-a="note-edit" data-v="${n.uid}">Editar</button><button data-a="note-del" data-v="${n.uid}">Excluir</button></div></article>`; }).join('')}</div>`;
}
function caderno() {
  const v = ctx.cadView, E = ctx.E, f = ctx.nf, el = $('#tab-caderno');
  let h = `<div class="seg" role="group" aria-label="Partes do caderno">${[['notas', `Notas ${pad2(ctx.state.notes.length)}`], ['check', 'Checklist'], ['guardar', 'Guardar']].map(([k, n]) => `<button data-a="cad" data-v="${k}" aria-pressed="${v === k}">${n}</button>`).join('')}</div>`;
  if (v === 'notas') h += `<div class="heading pk"><h2>Caderno</h2><small>${pad2(ctx.state.notes.length)} notas</small></div><div class="pad" style="padding-bottom:4px"><button class="fill yellow" style="margin:0 0 12px" data-a="registrar">＋ Registrar</button>
<label>Buscar<input type="search" data-i="nf-q" value="${esc(f.q)}" placeholder="texto, parada, arquivo" enterkeyhint="search"></label>
<div class="chips" role="group" aria-label="Filtrar por etiqueta">${E.tags.map(t => `<button data-a="nf-tag" data-v="${esc(t)}" aria-pressed="${f.tag === t}">${esc(t)}</button>`).join('')}</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Parada<select data-c="nf-stop"><option value="">Todas</option>${S().map((x, i) => `<option value="${x.id}" ${f.stop === x.id ? 'selected' : ''}>${pad2(i + 1)} ${esc(x.title)}</option>`).join('')}</select></label>
<label>Projeto<select data-c="nf-proj"><option value="">Todos</option>${ctx.D.projects.map(p => `<option ${f.project === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label></div></div><div id="notelist">${noteCards()}</div>`;
  else if (v === 'check') {
    const pre = new Set(E.preTasks);
    h += `<div class="heading"><h2>Checklist</h2><small>separado das visitas</small></div><section class="blk p"><h3>Antes de sair</h3>${E.preTasks.map(taskRow).join('')}</section>
<section class="blk"><h3>${esc(E.collection)}</h3><div class="reds" role="img" aria-label="${Object.keys(ctx.state.colors).length} de ${ctx.D.red.length} cores colhidas">${ctx.D.red.map((r, i) => `<span style="background:${ctx.state.colors[i] ? ctx.state.colors[i].hex : 'var(--paper)'}"></span>`).join('')}</div><p class="mono">${Object.keys(ctx.state.colors).length} de ${ctx.D.red.length} · ${ctx.D.red.map(esc).join(' · ')}</p></section>`;
    S().forEach((s, i) => { const ks = s.tasks.map((x, j) => s.id + '-' + j).filter(k => !pre.has(k)), ex = ctx.state.extraTasks.filter(t => t.stop === s.id); if (ks.length + ex.length) h += `<section class="blk"><small>${pad2(i + 1)} · ${fmtHM(s.at)}</small><h3>${esc(s.title)}</h3>${ks.map(taskRow).join('')}${ex.map(t => taskRow(t.key)).join('')}</section>`; });
    h += `<section class="blk i"><h3>Minhas tarefas</h3>${ctx.state.extraTasks.filter(t => !t.stop).map(t => taskRow(t.key)).join('') || '<p>Nenhuma tarefa própria ainda.</p>'}${addTask('')}</section>`;
  } else h += ctx.renders.guardarHTML ? ctx.renders.guardarHTML() : '';
  el.innerHTML = h; hydrate(el); if (v === 'guardar' && ctx.renders.guardarAfter) ctx.renders.guardarAfter();
}
ctx.renders.caderno = caderno;
const relist = () => { const l = $('#notelist'); if (l) { l.innerHTML = noteCards(); hydrate(l); } };
on('cad', el => { ctx.cadView = el.dataset.v; caderno(); });
on('nf-q', el => { ctx.nf.q = el.value; relist(); });
on('nf-tag', el => { ctx.nf.tag = ctx.nf.tag === el.dataset.v ? '' : el.dataset.v; caderno(); });
on('nf-stop', el => { ctx.nf.stop = el.value; relist(); });
on('nf-proj', el => { ctx.nf.project = el.value; relist(); });
on('nf-clear', () => { ctx.nf = { q: '', tag: '', stop: '', project: '' }; caderno(); });
on('note-edit', el => { const n = ctx.state.notes.find(x => x.uid === el.dataset.v); if (n) openReg(null, n); });
on('note-del', async el => {
  const n = ctx.state.notes.find(x => x.uid === el.dataset.v); if (!n || !confirm('Excluir esta nota' + (n.photo ? ' e a foto dela' : '') + '? Não dá para desfazer.')) return;
  ctx.state.notes = ctx.state.notes.filter(x => x !== n);
  if (n.photo) { await delPhoto(n.photo).catch(() => { }); if (ctx.state.poster.cover === n.photo) ctx.state.poster.cover = null; }
  save(true); refresh(); toast('Nota excluída.');
});

/* ---------- início ---------- */
async function boot() {
  try {
    const j = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
    ctx.E = await j('data/edition.json'); ctx.D = await j(ctx.E.data);
    try { const [points, routes] = await Promise.all([j(ctx.E.geo + 'points.json'), j(ctx.E.geo + 'routes.json')]); ctx.geo = { points, routes }; } catch { ctx.geo = null; }
    await store.open();
    let s = null; try { s = await store.get('kv', 'state'); } catch { }
    ctx.state = s && s.v === 2 && s.edition === ctx.E.id ? Object.assign(C.freshState(ctx.E), s) : C.freshState(ctx.E);
    try { ctx.priv = (await store.get('kv', 'private')) || { origin: '' }; } catch { }
    const m = /sim=(\d{1,2}:\d{2})/.exec(location.hash); if (m) ctx.sim = m[1].padStart(5, '0');
    if (store.status.volatile) warn('Sem armazenamento persistente neste navegador. Exporta uma cópia antes de fechar.');
    document.title = `${ctx.E.brand} · ${ctx.E.mode} · ${ctx.E.code}`;
    history.replaceState({ layer: 0 }, '');
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('italic 900 40px Archivo'), document.fonts.load('600 12px "IBM Plex Mono"')]).catch(() => { });
    go('roteiro');
    if (ctx.renders.prepBoot) ctx.renders.prepBoot();
    setInterval(() => { if (ctx.tab === 'roteiro' && !topLayer() && !document.querySelector('input:focus,textarea:focus,select:focus')) roteiro(); }, 20000);
  } catch (e) { $('#tab-roteiro').innerHTML = `<div class="pad"><h2>Não abriu</h2><p>Faltou um arquivo do roteiro. Se estiveres sem rede, este navegador ainda não tinha baixado tudo.</p><p class="mono">${esc(e.message)}</p><button class="fill black" onclick="location.reload()">Tentar de novo</button></div>`; console.error(e); }
}
boot();
