// Estado compartilhado, ações e camadas.
import * as store from './store.js';
export const ctx = { D: null, E: null, state: null, priv: { origin: '' }, sim: null, tab: 'roteiro', geo: null, prep: { level: 0, label: 'Só com rede', short: '…' }, renders: {}, hit: null };
export const $ = (s, r = document) => r.querySelector(s);
export const acts = {};
export const on = (name, fn) => { acts[name] = fn; };

let timer = null, dirty = false;
export function save(now = false) {
  dirty = true; ctx.state.updated = new Date().toISOString();
  clearTimeout(timer);
  if (now) return flush();
  timer = setTimeout(flush, 350);
}
export async function flush() {
  if (!dirty) return true; dirty = false; clearTimeout(timer);
  try { await store.put('kv', 'state', JSON.parse(JSON.stringify(ctx.state))); warn(store.status.volatile ? 'Sem armazenamento persistente neste navegador. Exporta uma cópia antes de fechar.' : ''); return true; }
  catch (e) { dirty = true; warn(store.isQuota(e) ? 'Armazenamento cheio. A última edição ainda não foi gravada. Exporta o ZIP no Caderno e libera espaço.' : 'Não consegui gravar agora. Exporta uma cópia no Caderno.'); return false; }
}
export function warn(msg) { const w = $('#warn'); if (w) w.innerHTML = msg ? `<p>${msg}</p>` : ''; }
let tt;
export function toast(msg, ms = 2600) { const t = $('#toast'); t.innerHTML = `<p>${msg}</p>`; clearTimeout(tt); tt = setTimeout(() => { t.innerHTML = ''; }, ms); }

// Camadas: cada uma entra no histórico; o voltar do sistema fecha a de cima e preserva o que está por baixo.
const stack = [];
export function openLayer(id, render, { cls = '', title = '', onClose, fixed = false } = {}) {
  const el = document.createElement('section');
  el.className = 'layer ' + cls; el.dataset.layer = id; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title || id);
  const L = { id, el, render, onClose, fixed, opener: document.activeElement };
  stack.push(L); $('#layers').appendChild(el); paint(L);
  history.pushState({ layer: stack.length }, '');
  el.scrollTop = 0; const b = el.querySelector('.lbar button'); if (b) b.focus({ preventScroll: true });
  return L;
}
function paint(L) { L.el.innerHTML = `<div class="lbar"><button data-a="back">← Voltar</button><small>${ctx.E.code}</small></div>` + L.render(); if (L.after) L.after(L.el); }
export const topLayer = () => stack[stack.length - 1] || null;
export function closeLayer() { if (stack.length) history.back(); }
addEventListener('popstate', () => {
  const L = stack.pop(); if (!L) return;
  L.el.remove(); if (L.onClose) L.onClose();
  if (L.opener && document.contains(L.opener)) L.opener.focus({ preventScroll: true });
  refresh();
});
on('back', closeLayer);

export function refresh() {
  const r = ctx.renders[ctx.tab]; if (r) r();
  for (const L of stack) if (!L.fixed) { const st = L.el.scrollTop; paint(L); L.el.scrollTop = st; }
  if (ctx.renders.chrome) ctx.renders.chrome();
}
export function repaintTop() { const L = topLayer(); if (L) { const st = L.el.scrollTop; paint(L); L.el.scrollTop = st; } }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const fn = acts[el.dataset.a]; if (fn) { if (el.tagName !== 'A' && el.type !== 'checkbox') e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && acts[el.dataset.c]) acts[el.dataset.c](el, e); });
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && acts[el.dataset.i]) acts[el.dataset.i](el, e); });
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', () => { flush(); });

addEventListener('error', e => { if (e.message) toast('Erro no app: ' + String(e.message).slice(0, 120), 6000); });
addEventListener('unhandledrejection', e => { toast('Erro no app: ' + String(e.reason && e.reason.message || e.reason).slice(0, 120), 6000); });

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiado.'); }
  catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); toast(ok ? 'Copiado.' : 'Não deu para copiar. Seleciona o texto.'); }
}
