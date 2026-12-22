// Fotos: cópia local redimensionada (sem EXIF, orientação aplicada), miniatura e original guardado no aparelho.
import * as store from './store.js';
import { uid } from './core.js';
const urls = new Map();
async function decode(file) {
  if (self.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { } }
  return await new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('Formato de imagem não suportado')); }; im.src = u; });
}
function scaled(src, max, q) {
  const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight; if (!w0 || !h0) throw new Error('Imagem vazia');
  const k = Math.min(1, max / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (!g) throw new Error('Sem memória para a imagem');
  g.drawImage(src, 0, 0, w, h);
  return new Promise((ok, no) => c.toBlob(b => b ? ok({ blob: b, w, h }) : no(new Error('Não consegui converter a imagem')), 'image/jpeg', q));
}
/** Processa e grava. Lança erro com .quota quando falta espaço. */
export async function addPhoto(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) throw new Error('O arquivo não é uma imagem');
  const src = await decode(file);
  const full = await scaled(src, 1600, .86), thumb = await scaled(src, 360, .8);
  if (src.close) src.close();
  const id = 'f-' + uid();
  try { await store.put('photos', id, { id, full: full.blob, thumb: thumb.blob, w: full.w, h: full.h, at: new Date().toISOString() }); }
  catch (e) { const er = new Error(store.isQuota(e) ? 'Armazenamento cheio: a foto não coube' : 'Não consegui gravar a foto'); er.quota = store.isQuota(e); throw er; }
  let original = true;
  try { await store.put('originals', id, file); } catch { original = false; } // original é melhor esforço: ocupa mais espaço
  return { id, w: full.w, h: full.h, original };
}
export async function putPhotoBlob(id, blob) { // restauração de backup
  const src = await decode(blob), thumb = await scaled(src, 360, .8), w = src.width, h = src.height; if (src.close) src.close();
  await store.put('photos', id, { id, full: blob, thumb: thumb.blob, w, h, at: new Date().toISOString() });
}
export async function photoBlob(id, kind = 'full') { const r = await store.get('photos', id); return r ? r[kind] : null; }
export async function photoURL(id, kind = 'thumb') {
  const k = id + kind; if (urls.has(k)) return urls.get(k);
  const b = await photoBlob(id, kind); if (!b) return null; const u = URL.createObjectURL(b); urls.set(k, u); return u;
}
export async function delPhoto(id) { for (const k of ['thumb', 'full']) { const u = urls.get(id + k); if (u) { URL.revokeObjectURL(u); urls.delete(id + k); } } await store.del('photos', id); await store.del('originals', id); }
export const hasPhoto = async id => !!(await store.get('photos', id));
/** Preenche <img data-photo="id" data-kind> depois do render. */
export function hydrate(root = document) { root.querySelectorAll('img[data-photo]:not([src])').forEach(async im => { const u = await photoURL(im.dataset.photo, im.dataset.kind || 'thumb'); if (u) im.src = u; else { im.alt = 'Foto não encontrada neste aparelho'; im.closest('.ph')?.classList.add('tx'); } }); }
