// De lo que guardan el editor de guías y el del foro a un árbol sencillo. Las etiquetas son
// pocas y conocidas (js/richtext-format.js las limpia al guardar); lo que no se conoce se lee
// como texto, nunca se ejecuta nada.
const SUELTAS = new Set(['br', 'img', 'hr'])
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', apos: "'", hellip: '…', mdash: '—', ndash: '–', euro: '€', laquo: '«', raquo: '»' }
const texto = (s) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, c) => (c[0] === '#' ? String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : Number(c.slice(1))) : ENTIDADES[c.toLowerCase()] ?? m))
export function leerHtml(html) {
  html = String(html || '').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, '')
  const raiz = { t: 'raiz', h: [] }
  const pila = [raiz]
  const cima = () => pila[pila.length - 1]
  for (const m of String(html || '').matchAll(/<!--[\s\S]*?-->|<\/?([a-z][\w-]*)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>|([^<]+|<)/gi)) {
    if (m[3] != null) { const s = texto(m[3]); if (s) cima().h.push(s); continue }
    if (!m[1]) continue
    const t = m[1].toLowerCase()
    if (m[0][1] === '/') { const i = pila.map((x) => x.t).lastIndexOf(t); if (i > 0) pila.length = i; continue }
    const a = {}
    for (const x of m[2].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[x[1].toLowerCase()] = texto(x[2] ?? x[3] ?? x[4] ?? '')
    if (t === 'script' || t === 'style') continue
    const n = { t, a, h: [] }
    cima().h.push(n)
    if (!SUELTAS.has(t)) pila.push(n)
  }
  return raiz.h
}
const EN_LINEA = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'span', 'a', 'br', 'code', 'sub', 'sup', 'mark', 'small'])
export const enLinea = (n) => typeof n === 'string' || (EN_LINEA.has(n.t) && n.h.every(enLinea))
// En bloques: lo que va suelto en línea se junta en un párrafo.
export function bloquesDe(hijos) {
  const out = []
  let suelto = null
  const cerrar = () => { if (suelto && suelto.h.some((x) => (typeof x === 'string' ? x.trim() : x.t !== 'br'))) out.push(suelto); suelto = null }
  for (const n of hijos) {
    if (enLinea(n)) { (suelto ||= { t: 'p', a: {}, h: [] }).h.push(n); continue }
    cerrar()
    // Un párrafo con una foto dentro: el texto por un lado y la foto por otro.
    if (['p', 'div', 'span', 'strong', 'b', 'em', 'a'].includes(n.t) && !n.h.every(enLinea) && !/rt-fila/.test(n.a.class || '')) out.push(...bloquesDe(n.h))
    else out.push(n)
  }
  cerrar()
  return out.filter((n) => n.t !== 'p' || n.h.some((x) => (typeof x === 'string' ? x.trim() : x.t !== 'br')))
}
export const textoPlano = (html) => String(html || '').replace(/<\/(p|li|h\d|blockquote|div|figcaption)>|<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&\w+;|&#\d+;/g, (m) => texto(m)).replace(/\s+/g, ' ').trim()

// El texto de un nodo ya leído (los títulos del índice).
export const textoDe = (n) => (typeof n === 'string' ? n : n.t === 'br' ? ' ' : n.h.map(textoDe).join('')).replace(/\s+/g, ' ')
