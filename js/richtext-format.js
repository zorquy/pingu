import DOMPurify from './vendor/dompurify.js'
import { esIdYoutube } from './video-youtube.js'
import { parseDeckIds } from './cards-block.js'

export const COLORES_TEXTO = [
  { clase: 'rt-c-rojo', nombre: 'Rojo', hex: '#c0392b' },
  { clase: 'rt-c-naranja', nombre: 'Naranja', hex: '#c8720a' },
  { clase: 'rt-c-verde', nombre: 'Verde', hex: '#0d9e6e' },
  { clase: 'rt-c-azul', nombre: 'Azul', hex: '#1e5175' },
  { clase: 'rt-c-morado', nombre: 'Morado', hex: '#4f46e5' },
  { clase: 'rt-c-rosa', nombre: 'Rosa', hex: '#be185d' },
  { clase: 'rt-c-gris', nombre: 'Gris', hex: '#52717f' },
]

export const COLORES_FONDO = [
  { clase: 'rt-h-amarillo', nombre: 'Amarillo', hex: '#fff3a3' },
  { clase: 'rt-h-verde', nombre: 'Verde', hex: '#c8f2e2' },
  { clase: 'rt-h-azul', nombre: 'Azul', hex: '#cfe8f7' },
  { clase: 'rt-h-rosa', nombre: 'Rosa', hex: '#fbd5e5' },
]

export const CLASES_ALINEACION = ['rt-al-i', 'rt-al-c', 'rt-al-d']
export const CLASES_FIGURA = ['rt-fig', 'rt-fig-i', 'rt-fig-c', 'rt-fig-d', 'rt-fila', 'rt-fig-carta']

export const COLUMNAS_MAX = 6

export function columnasParaCartas(n) {
  const cuantas = Math.max(1, Math.min(40, Math.floor(n) || 0))
  if (cuantas <= 4) return cuantas
  let mejor = 4
  let mejorSobra = -1
  for (const cols of [4, 3]) {
    const sobra = cuantas % cols === 0 ? cols : cuantas % cols
    if (sobra > mejorSobra) {
      mejorSobra = sobra
      mejor = cols
    }
  }
  return mejor
}

export const CLASES_PERMITIDAS = new Set([
  ...COLORES_TEXTO.map((c) => c.clase),
  ...COLORES_FONDO.map((c) => c.clase),
  ...CLASES_ALINEACION,
  ...CLASES_FIGURA,
  // Las cajas de un artículo (1283): Consejo, Ojo y Dato.
  'caja-consejo', 'caja-ojo', 'caja-dato',
])

const PORHEX_TEXTO = Object.fromEntries(COLORES_TEXTO.map((c) => [c.hex, c.clase]))
const PORHEX_FONDO = Object.fromEntries(COLORES_FONDO.map((c) => [c.hex, c.clase]))

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
  'h2', 'h3', 'ul', 'ol', 'li', 'a', 'img', 'blockquote',
  'span', 'font', 'div', 'figure', 'figcaption', 'tcg-deck', 'yt-video',
  'details', 'summary',
]
const ALLOWED_ATTR = ['href', 'src', 'alt', 'target', 'rel', 'data-cards', 'data-yt', 'data-cols', 'class', 'style', 'color', 'align', 'width', 'height', 'loading', 'decoding']

const ADMITEN_ANCHURA = new Set(['FIGURE', 'IMG', 'TCG-DECK'])

export function aHex(valor) {
  const v = String(valor || '').trim().toLowerCase()
  const rgb = v.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/)
  if (rgb) {
    return `#${[1, 2, 3].map((i) => Number(rgb[i]).toString(16).padStart(2, '0')).join('')}`
  }
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${v.slice(1).split('').map((c) => c + c).join('')}`
  if (/^#[0-9a-f]{6}$/.test(v)) return v
  return null
}

function declaraciones(style) {
  const fuera = {}
  String(style || '')
    .split(';')
    .forEach((trozo) => {
      const i = trozo.indexOf(':')
      if (i === -1) return
      fuera[trozo.slice(0, i).trim().toLowerCase()] = trozo.slice(i + 1).trim()
    })
  return fuera
}

export function anchuraPorcentaje(valor) {
  const m = String(valor || '').trim().match(/^(\d+(?:\.\d+)?)%$/)
  if (!m) return null
  const n = Math.round(Number(m[1]))
  if (!Number.isFinite(n)) return null
  return Math.min(100, Math.max(10, n))
}

// ── Normalización ──

function quitarClasesNoPermitidas(el) {
  const buenas = [...el.classList].filter((c) => CLASES_PERMITIDAS.has(c))
  if (buenas.length) el.setAttribute('class', buenas.join(' '))
  else el.removeAttribute('class')
  return buenas
}

function envolverEstilosDeTexto(el, d, doc) {
  const envoltorios = []
  if (/^(bold|bolder|[6-9]00)$/.test(String(d['font-weight'] || '').trim())) envoltorios.push('strong')
  if (/italic|oblique/.test(d['font-style'] || '')) envoltorios.push('em')
  const decoracion = `${d['text-decoration'] || ''} ${d['text-decoration-line'] || ''}`
  if (/underline/.test(decoracion)) envoltorios.push('u')
  if (/line-through/.test(decoracion)) envoltorios.push('s')
  if (envoltorios.length === 0) return

  const dentro = doc.createDocumentFragment()
  while (el.firstChild) dentro.appendChild(el.firstChild)
  let nodo = dentro
  for (const etiqueta of envoltorios) {
    const w = doc.createElement(etiqueta)
    w.appendChild(nodo)
    nodo = w
  }
  el.appendChild(nodo)
}

function traducirEstilo(el) {
  const d = declaraciones(el.getAttribute('style'))
  envolverEstilosDeTexto(el, d, el.ownerDocument)

  const claseTexto = PORHEX_TEXTO[aHex(d.color)]
  if (claseTexto) el.classList.add(claseTexto)

  const claseFondo = PORHEX_FONDO[aHex(d['background-color'] || d.background)]
  if (claseFondo) el.classList.add(claseFondo)

  const alineacion = { center: 'rt-al-c', right: 'rt-al-d', left: 'rt-al-i' }[String(d['text-align'] || '').toLowerCase()]
  if (alineacion) el.classList.add(alineacion)

  const ancho = ADMITEN_ANCHURA.has(el.tagName) ? anchuraPorcentaje(d.width) : null
  if (ancho) el.setAttribute('style', `width:${ancho}%`)
  else el.removeAttribute('style')
}

function traducirFont(el) {
  const clase = PORHEX_TEXTO[aHex(el.getAttribute('color'))]
  if (!clase) {
    // Un color que no es de la paleta no se guarda: se queda el texto.
    el.replaceWith(...el.childNodes)
    return
  }
  const span = el.ownerDocument.createElement('span')
  span.className = clase
  while (el.firstChild) span.appendChild(el.firstChild)
  el.replaceWith(span)
}

function esExterno(href) {
  return /^https?:\/\//i.test(String(href || ''))
}

const SP_ABRE = /\[spoiler(?:=([^\]\n]{0,80}))?\]/i
const SP_CIERRA = /\[\/spoiler\]/i
const SP_BLOQUE = /^(P|H[1-6]|UL|OL|BLOCKQUOTE|PRE|FIGURE|DIV|TCG-DECK|YT-VIDEO|DETAILS|HR|TABLE)$/

function aislarCodigo(doc, re, desde = null, saltar = null) {
  const paseo = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT)
  let pasado = !desde
  while (paseo.nextNode()) {
    const n = paseo.currentNode
    if (!pasado) {
      if (n === desde) pasado = true
      continue
    }
    if (saltar?.has(n) || n.parentElement?.closest('a, code, pre, summary')) continue
    const m = re.exec(n.data)
    if (!m) continue
    const codigo = m.index ? n.splitText(m.index) : n
    if (codigo.data.length > m[0].length) codigo.splitText(m[0].length)
    return { nodo: codigo, titulo: (m[1] || '').trim() }
  }
  return null
}

const deCuerpo = (doc, n) => {
  while (n && n.parentNode !== doc.body) n = n.parentNode
  return n
}

export function repartirEnSpoiler(det, nodos) {
  const doc = det.ownerDocument
  let p = null
  for (const n of [...nodos]) {
    if (n.nodeType === 1 && SP_BLOQUE.test(n.tagName)) {
      p = null
      if (n.textContent.trim() || /^(HR|TCG-DECK|YT-VIDEO)$/.test(n.tagName) || n.querySelector?.('img, tcg-deck, yt-video')) det.appendChild(n)
      continue
    }
    if (n.nodeType !== 1 && n.nodeType !== 3) continue
    if (!p) {
      if (n.nodeType === 3 && !n.data.trim()) continue
      p = doc.createElement('p')
      det.appendChild(p)
    }
    p.appendChild(n)
  }
}

export function spoilersDeCodigo(doc) {
  // Un código sin cierre se queda como texto y no se vuelve a mirar.
  const sueltos = new Set()
  for (let vuelta = 0; vuelta < 50; vuelta++) {
    const abre = aislarCodigo(doc, SP_ABRE, null, sueltos)
    if (!abre) return
    const cierra = aislarCodigo(doc, SP_CIERRA, abre.nodo)
    if (!cierra) {
      sueltos.add(abre.nodo)
      continue
    }
    const A = deCuerpo(doc, abre.nodo)
    const B = deCuerpo(doc, cierra.nodo)
    // Lo de dentro, entero.
    const r = doc.createRange()
    r.setStartAfter(abre.nodo)
    r.setEndBefore(cierra.nodo)
    const dentro = r.extractContents()
    // Lo que va detrás del cierre, en su propio párrafo.
    const r2 = doc.createRange()
    r2.setStartAfter(cierra.nodo)
    r2.setEnd(B, B.childNodes.length)
    const detras = r2.extractContents()
    abre.nodo.remove()
    cierra.nodo.remove()

    const det = doc.createElement('details')
    const sum = doc.createElement('summary')
    sum.textContent = abre.titulo || 'Spoiler'
    det.appendChild(sum)
    repartirEnSpoiler(det, dentro.childNodes)
    A.after(det)
    if (detras.textContent.trim() || detras.querySelector?.('img')) {
      const cola = doc.createElement(/^(P|H2|H3)$/.test(B.tagName) ? B.tagName.toLowerCase() : 'p')
      cola.appendChild(detras)
      det.after(cola)
    }
    const vacio = (el) => el && el.isConnected && !el.textContent.trim() && !el.querySelector('img, tcg-deck, yt-video, details')
    if (B !== A && vacio(B)) B.remove()
    if (vacio(A)) A.remove()
  }
}

export function sanitizeRichText(html) {
  const limpio = DOMPurify.sanitize(html || '', {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  })
  if (typeof DOMParser === 'undefined') return limpio

  const doc = new DOMParser().parseFromString(limpio, 'text/html')

  // Los códigos de spoiler, a <details> antes de mirar los spoilers (1383).
  if (/\[spoiler/i.test(limpio)) spoilersDeCodigo(doc)

  doc.querySelectorAll('font').forEach(traducirFont)
  doc.querySelectorAll('strike, del').forEach((el) => {
    const s = doc.createElement('s')
    while (el.firstChild) s.appendChild(el.firstChild)
    el.replaceWith(s)
  })

  doc.querySelectorAll('*').forEach((el) => {
    if (!el.isConnected) return
    traducirEstilo(el)
    const clases = quitarClasesNoPermitidas(el)

    el.removeAttribute('align')
    el.removeAttribute('width')
    el.removeAttribute('height')

    if (el.tagName === 'SPAN' && clases.length === 0) {
      el.replaceWith(...el.childNodes)
      return
    }

    if (el.tagName === 'DIV' && !el.classList.contains('rt-fila')) {
      const p = doc.createElement('p')
      if (clases.length) p.className = clases.join(' ')
      while (el.firstChild) p.appendChild(el.firstChild)
      el.replaceWith(p)
      return
    }

    if (el.tagName === 'A' && esExterno(el.getAttribute('href'))) {
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
  })

  // Un pie de foto vacío deja un hueco raro debajo de la imagen.
  doc.querySelectorAll('figcaption').forEach((fc) => {
    if (!fc.textContent.trim()) fc.remove()
  })

  doc.querySelectorAll('details').forEach((det) => {
    let sum = det.querySelector(':scope > summary')
    if (!sum) {
      sum = doc.createElement('summary')
      det.prepend(sum)
    }
    if (!sum.textContent.trim()) sum.textContent = 'Spoiler'
    const cuerpo = [...det.childNodes].filter((n) => n !== sum)
    const hayAlgo = cuerpo.some(
      (n) => (n.textContent || '').trim() || (n.querySelector?.('img, tcg-deck') ?? false)
    )
    if (!hayAlgo) det.remove()
  })

  doc.querySelectorAll('summary').forEach((sum) => {
    if (sum.parentElement?.tagName !== 'DETAILS') sum.replaceWith(...sum.childNodes)
  })

  doc.querySelectorAll('tcg-deck').forEach((el) => {
    const ids = parseDeckIds(el.getAttribute('data-cards'))
    el.textContent = ''
    if (ids.length === 0) el.remove()
    else el.setAttribute('data-cards', ids.join(','))
  })

  doc.querySelectorAll('yt-video').forEach((el) => {
    const id = el.getAttribute('data-yt')
    el.textContent = ''
    if (!esIdYoutube(id)) el.remove()
  })

  const imagenes = [...doc.querySelectorAll('img')]
  imagenes.forEach((img, i) => {
    if (img.closest('tcg-deck, yt-video')) return
    img.setAttribute('decoding', 'async')
    if (i === 0) img.removeAttribute('loading')
    else img.setAttribute('loading', 'lazy')
  })

  doc.querySelectorAll('.rt-fila').forEach((fila) => {
    const figuras = fila.querySelectorAll(':scope > figure').length
    if (figuras === 0) {
      fila.replaceWith(...fila.childNodes)
      return
    }
    const pedidas = parseInt(fila.getAttribute('data-cols'), 10)
    const cols = Number.isFinite(pedidas) ? pedidas : figuras
    fila.setAttribute('data-cols', String(Math.min(COLUMNAS_MAX, Math.max(2, cols))))
  })

  return doc.body.innerHTML
}
