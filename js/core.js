// Lógica pura do roteiro. Sem DOM, para poder testar isolada.
export const pad2 = n => String(n).padStart(2, '0');
export const hm = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
export const fmtMin = m => `${pad2(Math.floor(m / 60))}h${pad2(m % 60)}`;
export const fmtHM = s => s ? fmtMin(hm(s)) : '';
export const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Hora de parede no fuso da edição. */
export function zoned(tz, date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}

/** Relógio da interface. sim = "HH:MM" escolhido explicitamente pelo usuário. */
export function clock(D, sim, date = new Date()) {
  const z = zoned(D.tz, date);
  if (sim && /^\d{1,2}:\d{2}$/.test(sim)) return { mode: 'sim', min: hm(sim), real: z };
  if (z.day === D.date) return { mode: 'live', min: z.min, real: z };
  return { mode: 'consulta', min: null, real: z, when: z.day < D.date ? 'antes' : 'depois' };
}

/** Trecho de metrô. Índices base zero em D.l1: [embarque, desembarque]. A estação de embarque não conta. */
export function leg(D, s, dirs = { up: 'Los Dominicos', down: 'San Pablo' }) {
  if (!Array.isArray(s.line) || s.line.length !== 2) return null;
  const [a, b] = s.line, step = a < b ? 1 : -1, seq = [];
  for (let i = a; i !== b + step; i += step) seq.push(D.l1[i]);
  return { dir: a < b ? dirs.up : dirs.down, seq, n: seq.length - 1, from: seq[0], to: seq[seq.length - 1] };
}

export const isTransit = s => !!s.line || /^a pé$/i.test(s.kind || '');
export const stState = (state, id) => { const p = state.progress[id]; return p ? p.st : ''; };
export const isOpen = (state, id) => !['done', 'skip'].includes(stState(state, id));

/** Situação do roteiro. Nunca altera o estado. */
export function schedule(D, E, state, ck) {
  const S = D.stops, pend = S.map((s, i) => i).filter(i => isOpen(state, S[i].id));
  let focus = -1;
  if (state.focus) { const i = S.findIndex(s => s.id === state.focus); if (i >= 0 && isOpen(state, S[i].id)) focus = i; }
  if (focus < 0) focus = pend.length ? pend[0] : -1;
  let sched = -1;
  if (ck.min != null) S.forEach((s, i) => { if (hm(s.at) <= ck.min) sched = i; });
  const before = ck.min != null && ck.min < hm(S[0].at);
  // alvo de "Ir para o horário atual": a primeira pendente a partir da etapa do horário
  let jump = -1;
  if (sched > focus && focus >= 0) jump = pend.find(i => i >= sched) ?? -1;
  const f = S[focus];
  let late = 0;
  if (f && ck.min != null) {
    const lim = f.end ? hm(f.end) : null;
    if (lim != null && ck.min > lim) late = ck.min - lim;
  }
  const skipped = pend.filter(i => i < focus);
  const next = pend.find(i => i > focus) ?? -1;
  // conselho de atraso: só sugere, nunca aplica
  let advice = null;
  const protIdx = Math.min(...(E.protect || []).map(id => S.findIndex(s => s.id === id)).filter(i => i >= 0), Infinity);
  const flexIdx = (E.flex || []).map(id => S.findIndex(s => s.id === id)).filter(i => i >= 0);
  // só faz sentido sugerir corte quando o atraso está no trecho que antecede a visita protegida
  if (f && late > 0 && focus < protIdx && flexIdx.length && focus >= Math.min(...flexIdx) - 2) {
    const flex = (E.flex || []).map(id => S.find(s => s.id === id)).filter(s => s && isOpen(state, s.id));
    if (flex.length) advice = { late, flex: flex.map(s => s.id), protect: (E.protect || []).slice() };
  }
  return { focus, sched, before, jump, late, skipped, next, advice, pend, done: S.filter(s => stState(state, s.id) === 'done').length, skip: S.filter(s => stState(state, s.id) === 'skip').length };
}

/** Custo de entrada: cada lugar conta uma vez, só quando há valor em CLP. */
export function costs(D) {
  const seen = new Set(), items = [];
  for (const s of D.stops) {
    if (isTransit(s) || !s.venue || seen.has(s.venue)) continue;
    seen.add(s.venue);
    const v = D.venues[s.venue]; if (!v || !v.price) continue;
    const m = /CLP\s*([\d.]+)/.exec(v.price);
    items.push({ venue: s.venue, name: v.name, label: v.price, clp: m ? Number(m[1].replace(/\./g, '')) : 0 });
  }
  return { items, total: items.reduce((a, b) => a + b.clp, 0) };
}
export const clp = n => 'CLP ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const HEX = /^#[0-9a-f]{6}$/i;
export function normHex(v) {
  let s = String(v || '').trim().replace(/^#?/, '#');
  if (/^#[0-9a-f]{3}$/i.test(s)) s = '#' + [...s.slice(1)].map(c => c + c).join('');
  return HEX.test(s) ? s.toUpperCase() : null;
}
export const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => pad2(Math.max(0, Math.min(255, Math.round(v))).toString(16))).join('').toUpperCase();
export function inkOn(hex) { // preto ou branco com melhor contraste
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const L = .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  return (1.05) / (L + .05) > (L + .05) / .05 ? '#FFFFFF' : '#101010';
}

export function uid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

export function freshState(E) {
  return { v: 2, edition: E.id, progress: {}, focus: null, checks: {}, extraTasks: [], notes: [], colors: {}, colorLog: [], drafts: {}, metro: {}, poster: { phrase: '', cover: null }, updated: null };
}

/** Normaliza e valida um estado importado (v2 do app ou v1 da prévia). Devolve {state, problems}. Texto é tratado como texto. */
export function normalizeImport(raw, D, E) {
  const problems = [], out = freshState(E), ids = new Set(D.stops.map(s => s.id));
  if (!raw || typeof raw !== 'object') return { state: out, problems: ['Arquivo sem objeto JSON.'] };
  const v = Number(raw.v) || 1; out.sourceV = v;
  const str = (x, max = 20000) => typeof x === 'string' ? x.slice(0, max) : '';
  const iso = x => { const d = new Date(x); return typeof x === 'string' && !isNaN(d) ? d.toISOString() : null; };
  for (const [id, val] of Object.entries(raw.progress || {})) {
    const st = typeof val === 'string' ? val : val && val.st;
    if (!ids.has(id) || !['here', 'done', 'skip'].includes(st)) { problems.push(`Estado ignorado: ${String(id).slice(0, 30)}`); continue; }
    out.progress[id] = { st, at: (val && iso(val.at)) || null };
  }
  const extras = Array.isArray(raw.extraTasks) ? raw.extraTasks : [];
  for (const t of extras) if (t && typeof t.key === 'string' && /^x-[\w-]{3,40}$/.test(t.key) && str(t.text, 300)) out.extraTasks.push({ key: t.key, text: str(t.text, 300), stop: ids.has(t.stop) ? t.stop : null });
  const xk = new Set(out.extraTasks.map(t => t.key));
  for (const [k, val] of Object.entries(raw.checks || {})) {
    const m = /^(.+)-(\d+)$/.exec(k), s = m && D.stops.find(x => x.id === m[1]);
    if ((s && Number(m[2]) < s.tasks.length) || xk.has(k)) { if (val) out.checks[k] = true; } else problems.push(`Tarefa ignorada: ${String(k).slice(0, 30)}`);
  }
  for (const n of Array.isArray(raw.notes) ? raw.notes : []) {
    if (!n || typeof n !== 'object') { problems.push('Nota inválida ignorada.'); continue; }
    const stop = v === 1 ? n.id : n.stop, body = str(n.body), at = iso(n.at);
    if (!at || (stop && !ids.has(stop))) { problems.push('Nota com etapa ou data inválida ignorada.'); continue; }
    const project = D.projects.includes(n.project) ? n.project : '';
    const note = { uid: v === 1 || typeof n.uid !== 'string' ? 'p1-' + hashStr([stop, at, body].join('|')) : n.uid.slice(0, 60), stop: stop || null, body, project, tags: Array.isArray(n.tags) ? n.tags.filter(t => typeof t === 'string').map(t => t.slice(0, 30)).slice(0, 12) : [], at, edited: iso(n.edited), photo: typeof n.photo === 'string' ? n.photo.slice(0, 60) : null, sony: str(n.sony, 120), noPhoto: !!n.noPhoto };
    if (!note.body && !note.photo && !note.sony) { problems.push('Nota vazia ignorada.'); continue; }
    out.notes.push(note);
  }
  for (const [i, val] of Object.entries(raw.colors || {})) {
    const hex = normHex(typeof val === 'string' ? val : val && val.hex);
    if (!/^\d+$/.test(i) || Number(i) >= D.red.length || !hex) { problems.push(`Cor ignorada: ${String(i).slice(0, 10)}`); continue; }
    out.colors[i] = { hex, photo: (val && typeof val.photo === 'string') ? val.photo.slice(0, 60) : null, at: (val && iso(val.at)) || null };
  }
  out.colorLog = (Array.isArray(raw.colorLog) ? raw.colorLog : []).map(normHex).filter(Boolean).slice(0, 12);
  const dr = raw.drafts || raw.draft || {};
  for (const [id, val] of Object.entries(dr)) if (ids.has(id)) { const b = str(typeof val === 'string' ? val : val && val.body); if (b) out.drafts[id] = { body: b }; }
  if (raw.poster && typeof raw.poster === 'object') out.poster = { phrase: str(raw.poster.phrase, 200), cover: typeof raw.poster.cover === 'string' ? raw.poster.cover.slice(0, 60) : null };
  for (const [id, val] of Object.entries(raw.metro || {})) if (ids.has(id) && Number.isInteger(val) && val >= 0 && val < D.l1.length) out.metro[id] = val;
  return { state: out, problems };
}

const sameNote = (a, b) => a.body === b.body && a.stop === b.stop && a.project === b.project && a.at === b.at && (a.photo || null) === (b.photo || null) && (a.sony || '') === (b.sony || '') && (a.tags || []).join('|') === (b.tags || []).join('|');

/** Plano de fusão: nada é sobrescrito. Conflito = mesmo uid com conteúdo diferente. */
export function planMerge(cur, inc) {
  const byUid = new Map(cur.notes.map(n => [n.uid, n])), plan = { newNotes: [], dupNotes: 0, conflicts: [], progress: [], progressKept: [], checks: [], colors: [], colorConflicts: [], extras: [], drafts: [] };
  for (const n of inc.notes) { const m = byUid.get(n.uid); if (!m) plan.newNotes.push(n); else if (sameNote(m, n)) plan.dupNotes++; else plan.conflicts.push({ mine: m, theirs: n }); }
  for (const [id, p] of Object.entries(inc.progress)) { if (!cur.progress[id]) plan.progress.push([id, p]); else if (cur.progress[id].st !== p.st) plan.progressKept.push(id); }
  for (const k of Object.keys(inc.checks)) if (!cur.checks[k]) plan.checks.push(k);
  for (const [i, c] of Object.entries(inc.colors)) { if (!cur.colors[i]) plan.colors.push([i, c]); else if (cur.colors[i].hex !== c.hex) plan.colorConflicts.push([i, c]); }
  const ck = new Set(cur.extraTasks.map(t => t.key)); for (const t of inc.extraTasks) if (!ck.has(t.key)) plan.extras.push(t);
  for (const [id, d] of Object.entries(inc.drafts)) if (!cur.drafts[id] || !cur.drafts[id].body) plan.drafts.push([id, d]);
  return plan;
}
/** Aplica o plano. keepBoth: notas em conflito entram como cópia com novo uid. */
export function applyMerge(cur, plan, keepBoth = true) {
  cur.notes.push(...plan.newNotes);
  if (keepBoth) for (const c of plan.conflicts) cur.notes.push({ ...c.theirs, uid: c.theirs.uid + '-imp-' + hashStr(JSON.stringify(c.theirs)), imported: true });
  for (const [id, p] of plan.progress) cur.progress[id] = p;
  for (const k of plan.checks) cur.checks[k] = true;
  for (const [i, c] of plan.colors) cur.colors[i] = c;
  for (const [, c] of plan.colorConflicts) if (!cur.colorLog.includes(c.hex)) cur.colorLog.unshift(c.hex);
  cur.extraTasks.push(...plan.extras);
  for (const [id, d] of plan.drafts) cur.drafts[id] = d;
  cur.notes.sort((a, b) => b.at.localeCompare(a.at));
  return cur;
}

export function diaryMarkdown(D, E, state, tz = D.tz) {
  const t = iso => new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  const L = [`# ${E.brand} / ${E.mode} · ${E.code}`, `## ${D.title} · ${D.date}`, ''];
  L.push('### Roteiro', '');
  D.stops.forEach((s, i) => { const p = state.progress[s.id]; L.push(`- ${pad2(i + 1)} · ${fmtHM(s.at)} ${s.title} — ${p ? ({ done: 'concluída', skip: 'pulada', here: 'cheguei' }[p.st]) + (p.at ? ' ' + t(p.at) : '') : 'pendente'}`); });
  L.push('', `### ${E.collection}`, '');
  D.red.forEach((r, i) => L.push(`- ${r}: ${state.colors[i] ? state.colors[i].hex : 'vazio'}`));
  if (state.poster && state.poster.phrase) L.push('', '> ' + state.poster.phrase.replace(/\n/g, '\n> '));
  L.push('', '### Notas', '');
  for (const n of [...state.notes].sort((a, b) => a.at.localeCompare(b.at))) {
    const s = D.stops.find(x => x.id === n.stop);
    L.push(`#### ${t(n.at)} · ${s ? s.title : 'Sem parada'}`);
    const meta = [n.project && `Projeto: ${n.project}`, n.tags && n.tags.length && `Etiquetas: ${n.tags.join(', ')}`, n.sony && `Sony: ${n.sony}`].filter(Boolean);
    if (meta.length) L.push(meta.join(' · '));
    if (n.body) L.push('', n.body);
    if (n.photo) L.push('', `![foto](fotos/${n.photo}.jpg)`);
    L.push('');
  }
  L.push('### Checklist', '');
  D.stops.forEach(s => s.tasks.forEach((x, j) => L.push(`- [${state.checks[s.id + '-' + j] ? 'x' : ' '}] ${s.title}: ${x}`)));
  state.extraTasks.forEach(x => L.push(`- [${state.checks[x.key] ? 'x' : ' '}] ${x.text}`));
  return L.join('\n') + '\n';
}
