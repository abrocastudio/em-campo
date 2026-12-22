// Família de recortes da A Broca: sol amarelo cortado, elipse vermelha, coluna azul-clara, curva verde, faixa rosa.
export const INK = { paper: '#FAF9F4', ink: '#101010', pink: '#FFB9D6', ice: '#A8DFF5', blue: '#073BB6', yellow: '#FFDA00', red: '#EC1914', green: '#00B77B' };
const F = "font-family=\"Archivo, 'Arial Narrow', Arial, sans-serif\"";
const X = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Capa. colors[i] = HEX colhido (índices da coleção). 0 elipse, 1 faixa, 2 sol, 3 onda, 4 curva. */
export function cover({ colors = {}, word, outline, number, day, time, caption, strip = false }) {
  const c = (i, d) => (colors[i] && colors[i].hex) || d;
  if (strip) return `<svg class="cover strip" role="img" aria-label="${X(word)} ${X(outline)}, edição ${X(number)}" viewBox="0 0 390 56" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<g stroke="#101010" stroke-width="1.3"><path fill="${INK.paper}" d="M-2-2H392V58H-2Z"/><path fill="${c(1, INK.pink)}" d="M-2-2H22V58H-2Z"/><path fill="${INK.ice}" d="M286-2H392V58H286Z"/>
<ellipse fill="${c(2, INK.yellow)}" cx="372" cy="-8" rx="62" ry="38"/><ellipse fill="${c(0, INK.red)}" cx="330" cy="50" rx="52" ry="17"/><ellipse fill="${c(4, INK.green)}" cx="80" cy="76" rx="120" ry="28"/></g>
<text transform="translate(32 41) skewX(-10)" ${F} font-size="38" font-weight="900" font-stretch="62%" letter-spacing="-.5" fill="#101010">${X(word)}</text>
<text x="212" y="24" ${F} font-size="11" font-weight="800" letter-spacing="1" fill="#101010">${X(day.slice(0, 9))}</text><text x="212" y="41" font-family="'IBM Plex Mono', monospace" font-size="12" font-weight="600" fill="#101010">${X(time)}</text></svg>`;
  return `<svg class="cover" role="img" aria-label="${X(word)} ${X(outline)}. ${X(caption)}. Edição ${X(number)}." viewBox="0 0 390 176" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<g stroke="#101010" stroke-width="1.3"><path fill="${INK.paper}" d="M-2-2H392V178H-2Z"/><path fill="${c(1, INK.pink)}" d="M-2-2H28V178H-2Z"/>
<path fill="${INK.ice}" d="M262-2H318V178H262Z"/><ellipse fill="${c(2, INK.yellow)}" cx="356" cy="-14" rx="118" ry="78"/>
<path fill="${c(3, INK.blue)}" d="M150 178Q262 100 392 104V178Z"/><ellipse fill="${c(4, INK.green)}" cx="66" cy="196" rx="150" ry="58"/>
<ellipse fill="${c(0, INK.red)}" cx="372" cy="116" rx="104" ry="36"/></g>
<g fill="none" stroke="#101010" stroke-width=".8"><path d="M28 34H262M318 64H392"/><ellipse cx="204" cy="148" rx="46" ry="15" stroke-dasharray="2 2"/></g>
<g fill="#101010" ${F}>
<text transform="translate(20 168) rotate(-90)" font-size="10.5" font-weight="700" letter-spacing="1.6">${X(day)}</text>
<text x="40" y="23" font-size="11" font-weight="700" letter-spacing="1.6">${X(caption)}</text>
<text x="232" y="23" font-size="11" font-weight="700" letter-spacing=".5" text-anchor="end" font-family="'IBM Plex Mono', monospace">${X(time)}</text>
<text transform="translate(36 96) skewX(-11)" font-size="78" font-weight="900" font-stretch="62%" letter-spacing="-1.5" textLength="${Math.min(282, word.length * 36)}" lengthAdjust="spacingAndGlyphs">${X(word)}</text>
<text transform="translate(40 132) skewX(-11)" font-size="34" font-weight="900" font-stretch="62%" fill="none" stroke="#101010" stroke-width="1.2" letter-spacing="1">${X(outline)}</text>
<text x="204" y="153" font-size="12" font-weight="800" text-anchor="middle" letter-spacing=".5">Nº ${X(number)}</text></g>
<text x="384" y="60" ${F} font-size="60" font-weight="900" font-stretch="62%" font-style="italic" text-anchor="end" fill="#101010">${X(number)}</text></svg>`;
}

// Motivos por lugar. Cada um desenha dentro de 390×104.
const motifs = {
  bilhete: () => { let s = ''; for (let i = 0; i < 26; i++) s += `<path d="M${200 + i * 8} 0V104"/>`; for (let j = 0; j < 7; j++) s += `<path d="M200 ${8 + j * 15}H392" stroke-dasharray="${3 + j} 5"/>`; return `<g stroke="#101010" stroke-width=".7" fill="none">${s}</g><circle cx="200" cy="52" r="9" fill="${INK.paper}" stroke="#101010" stroke-width="1.3"/>`; },
  mosaico: i => { const cs = [INK.blue, INK.yellow, INK.pink, INK.green, INK.paper, INK.red, INK.ice]; let s = ''; for (let y = 0; y < 6; y++) for (let x = 0; x < 12; x++) { const k = (x * 7 + y * 13 + x * y + i) % 11; if (k < 7) s += `<rect x="${196 + x * 16.2}" y="${4 + y * 16.2}" width="14" height="14" fill="${cs[k]}"/>`; } return `<g stroke="#101010" stroke-width=".8">${s}</g>`; },
  espirais: () => { const sp = (cx, cy, dir) => { let d = `M${cx} ${cy}`; for (let t = 0; t < 26; t++) { const a = t * .62 * dir, r = 3 + t * 1.75; d += `L${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r * .72).toFixed(1)}`; } return `<path d="${d}"/>`; }; return `<g fill="none" stroke="#101010" stroke-width="1.6">${sp(248, 52, 1)}${sp(338, 52, -1)}</g>`; },
  dobra: () => `<g stroke="#101010" stroke-width="1.3"><path fill="${INK.paper}" d="M214 10H360L330 94H214Z"/><path fill="${INK.ice}" d="M360 10L392 30V104H330V94Z"/><path fill="none" d="M360 10L330 94" stroke-dasharray="4 3"/><path fill="none" stroke-width=".7" d="M226 30H340M226 46H334M226 62H328M226 78H322"/></g>`,
  reticula: () => { let s = ''; for (let y = 0; y < 9; y++) for (let x = 0; x < 18; x++) { const r = Math.max(.6, 5.2 - Math.hypot(x - 13, y - 2) * .46); s += `<circle cx="${200 + x * 11 + (y % 2) * 5.5}" cy="${8 + y * 11}" r="${r.toFixed(1)}"/>`; } return `<g fill="#101010">${s}</g>`; },
  ritmo: () => { let s = ''; for (let x = 0; x < 9; x++) s += `<path d="M${204 + x * 21} 78l10-22 10 22zM${204 + x * 21} 40h20v8h-20z"/>`; return `<g fill="${INK.ink}">${s}</g><path d="M196 88H392M196 30H392" stroke="#101010" stroke-width="1.3"/>`; },
  janela: () => `<g stroke="#101010" stroke-width="1.3"><rect x="236" y="12" width="112" height="80" fill="${INK.ice}"/><path fill="${INK.paper}" d="M236 12h56v80h-56z" opacity=".0"/><path fill="none" d="M292 12V92M236 52H348"/><ellipse cx="318" cy="34" rx="18" ry="9" fill="${INK.paper}"/><path fill="${INK.yellow}" d="M236 92l30-34 26 34z"/></g>`,
};
/** Faixa de recortes de uma parada: varia escala, rotação e posição pelo índice. */
export function band(i, motif) {
  const P = [[INK.pink, INK.yellow, INK.red], [INK.ice, INK.green, INK.yellow], [INK.yellow, INK.blue, INK.pink], [INK.green, INK.pink, INK.blue]][i % 4];
  const rot = [-8, 12, -18, 6, 24, -4][i % 6], sx = 40 + (i * 37) % 90, sy = [118, -14, 110, -8][i % 4], rx = 70 + (i * 23) % 60;
  return `<svg class="bandart" aria-hidden="true" viewBox="0 0 390 104" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<g stroke="#101010" stroke-width="1.3"><path fill="${P[0]}" d="M-2-2H392V106H-2Z"/><path fill="${INK.paper}" d="M${16 + (i % 3) * 6}-2H392V106H${16 + (i % 3) * 6}Z"/>
<ellipse fill="${P[1]}" cx="${sx}" cy="${sy}" rx="${rx}" ry="${34 + (i * 11) % 22}" transform="rotate(${rot} ${sx} ${sy})"/>
<ellipse fill="${P[2]}" cx="${150 + (i * 29) % 40}" cy="${i % 2 ? 96 : 14}" rx="${46 + (i * 7) % 30}" ry="${14 + (i * 5) % 10}" transform="rotate(${-rot / 2} 160 50)"/></g>
${motif && motifs[motif] ? motifs[motif](i) : `<path d="M196 0V104" stroke="#101010" stroke-width="1.3"/><ellipse cx="300" cy="52" rx="62" ry="24" fill="none" stroke="#101010" stroke-dasharray="2 2"/>`}</svg>`;
}
export const icons = {
  roteiro: '<path d="M4 5h3m3 0h10M4 12h3m3 0h10M4 19h3m3 0h10"/>',
  mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  caderno: '<rect x="6" y="3" width="14" height="18"/><path d="M10 3v18M3 7h5M3 12h5M3 17h5"/>',
  atelie: '<circle cx="9" cy="9" r="6"/><circle cx="15" cy="15" r="6"/>',
};
