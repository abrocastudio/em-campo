// ZIP mínimo: escreve sem compressão (store) e lê store ou deflate. Nomes em UTF-8.
const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
const enc = new TextEncoder(), dec = new TextDecoder();
/** files: [{name, data: Uint8Array}] → partes binárias do ZIP */
export function zipParts(files, date = new Date()) {
  const parts = [], central = []; let off = 0;
  const dt = ((date.getFullYear() - 1980) << 25 | (date.getMonth() + 1) << 21 | date.getDate() << 16 | date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1) >>> 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint32(10, dt, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(12, dt, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + n;
  }
  const cs = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return [...parts, ...central, new Uint8Array(e.buffer)];
}
/** files → Blob */
export const zip = (files, date) => new Blob(zipParts(files, date), { type: 'application/zip' });
/** ArrayBuffer → Map(name → Uint8Array). Confere CRC de cada arquivo. */
export async function unzip(buf) {
  const u8 = new Uint8Array(buf), v = new DataView(buf); let p = u8.length - 22;
  while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('Arquivo ZIP inválido.');
  const n = v.getUint16(p + 10, true); let c = v.getUint32(p + 16, true); const out = new Map();
  for (let i = 0; i < n; i++) {
    if (v.getUint32(c, true) !== 0x02014b50) throw new Error('Índice do ZIP corrompido.');
    const method = v.getUint16(c + 10, true), crc = v.getUint32(c + 16, true), cs = v.getUint32(c + 20, true), nl = v.getUint16(c + 28, true), el = v.getUint16(c + 30, true), cl = v.getUint16(c + 32, true), lo = v.getUint32(c + 42, true);
    const name = dec.decode(u8.subarray(c + 46, c + 46 + nl));
    const ds = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true); let data = u8.subarray(ds, ds + cs);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) throw new Error('Compressão não suportada em ' + name);
    if (!name.endsWith('/')) { if (crc32(data) !== crc) throw new Error('Arquivo corrompido no ZIP: ' + name); out.set(name, data); }
    c += 46 + nl + el + cl;
  }
  return out;
}
