// Un PDF de texto, sin ninguna librería: el informe de tu colección en A4. Va con las letras que
// todo lector ya trae (Helvetica), así pesa unos KB aunque tengas miles de cartas.
const DE_WIN = { '€': 128, '–': 150, '—': 151, '’': 146, '“': 147, '”': 148, '•': 149, '…': 133 }
const octeto = (c) => { const n = c.charCodeAt(0); return DE_WIN[c] || (n < 256 ? n : 63) }
const texto = (s) => [...String(s ?? '')].map((c) => { const n = octeto(c); return n === 40 || n === 41 || n === 92 ? `\\${String.fromCharCode(n)}` : String.fromCharCode(n) }).join('')
const NARROW = /[iljtf.,:;'|!()1 ]/, ANCHA = /[mwMW@%]/
export const anchoTexto = (s, t) => [...String(s)].reduce((n, c) => n + (NARROW.test(c) ? 0.3 : ANCHA.test(c) ? 0.86 : /[A-Z0-9€]/.test(c) ? 0.62 : 0.53), 0) * t
export const cortar = (s, t, max) => { s = String(s ?? ''); if (anchoTexto(s, t) <= max) return s; while (s && anchoTexto(`${s}…`, t) > max) s = s.slice(0, -1); return `${s}…` }
const color = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ')
// Cada hoja es una lista de piezas: {t:'texto'} o {t:'caja'}, con el origen arriba a la izquierda.
export function hacerPdf(hojas, W = 595, H = 842) {
  const O = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]>>`, ...['Helvetica', 'Helvetica-Bold'].map((f) => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`)]
  // Las fotos van al final, una vez cada una aunque salga en varias piezas.
  const fotos = [...new Set(hojas.flat().filter((p) => p.foto).map((p) => p.foto))], deFoto = (f) => 5 + hojas.length * 2 + fotos.indexOf(f)
  const n = (v) => Number(v).toFixed(2)
  hojas.forEach((P, i) => {
    const s = P.map((p) => p.foto ? `q ${n(p.x)} ${n(H - p.y - p.alto)} ${n(p.ancho)} ${n(p.alto)} re W n ${n(p.fw)} 0 0 ${n(p.fh)} ${n(p.fx)} ${n(H - p.fy - p.fh)} cm /I${fotos.indexOf(p.foto)} Do Q` : p.raya ? `${color(p.color || '#9aa7ae')} RG 0.6 w ${n(p.x)} ${n(H - p.y)} m ${n(p.x2)} ${n(H - p.y2)} l S` : p.caja ? `${color(p.color)} rg ${p.x} ${(H - p.y - p.alto).toFixed(1)} ${p.ancho} ${p.alto} re f` : `BT /F${p.gordo ? 2 : 1} ${p.t || 10} Tf ${color(p.color || '#0d1b2a')} rg ${(p.fin ? p.x - anchoTexto(p.texto, p.t || 10) : p.x).toFixed(1)} ${(H - p.y).toFixed(1)} Td (${texto(p.texto)}) Tj ET`).join('\n')
    O.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>${fotos.length ? `/XObject<<${fotos.map((f, k) => `/I${k} ${deFoto(f)} 0 R`).join('')}>>` : ''}>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`)
  })
  for (const f of fotos) O.push(`<</Type/XObject/Subtype/Image/Width ${f.ancho}/Height ${f.alto}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Interpolate true/Length ${f.datos.length}>>stream\n${f.datos}\nendstream`)
  let f = '%PDF-1.4\n'; const sitio = []
  O.forEach((o, i) => { sitio.push(f.length); f += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const x = f.length
  f += `xref\n0 ${O.length + 1}\n0000000000 65535 f \n${sitio.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${O.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`
  const B = new Uint8Array(f.length)
  for (let i = 0; i < f.length; i++) B[i] = f.charCodeAt(i)
  return B
}
