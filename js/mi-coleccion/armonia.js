import { cadenaDeEscaneo } from '../escaneo-carta.js'
import { oklab, hexDe, colorDePixeles } from './color-de-carta.js'

export { oklab, hexDe }
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const dt = (a, b) => Math.hypot(0.6 * (a[0] - b[0]), 1.4 * (a[1] - b[1]), 1.4 * (a[2] - b[2]))

function kMedias(puntos, k = 3, vueltas = 12, dist = d3) {
  if (!puntos.length) return []
  const ord = [...puntos].sort((a, b) => a.l[0] - b.l[0])
  let c = Array.from({ length: k }, (_, j) => [...ord[Math.floor(((j + 0.5) / k) * (ord.length - 1))].l])
  let g = []
  for (let v = 0; v < vueltas; v++) {
    g = c.map(() => ({ s: [0, 0, 0], w: 0 }))
    for (const p of puntos) {
      let mj = 0, md = Infinity
      c.forEach((q, j) => { const dd = dist(p.l, q); if (dd < md) { md = dd; mj = j } })
      g[mj].w += p.w
      for (let t = 0; t < 3; t++) g[mj].s[t] += p.w * p.l[t]
    }
    c = g.map((x, j) => (x.w ? x.s.map((s) => s / x.w) : c[j]))
  }
  const tot = g.reduce((s, x) => s + x.w, 0) || 1
  return c.map((l, j) => ({ l, w: g[j].w / tot })).sort((a, b) => b.w - a.w)
}

export const ANCHO = 64
export const ALTO = 90
export function huellaDePixeles(datos, ancho = ANCHO, alto = ALTO) {
  const x0 = 4, x1 = ancho - 4, y0 = 5, y1 = Math.round(alto * 0.82)
  const px = []
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * ancho + x) * 4
      px.push({ l: oklab(datos[i], datos[i + 1], datos[i + 2]), w: 1, x, y })
    }
  }
  const grupos = kMedias(px, 3)
  const croma = px.reduce((s, p) => s + Math.hypot(p.l[1], p.l[2]), 0) / px.length
  const luz = px.reduce((s, p) => s + p.l[0], 0) / px.length
  const fx = (x1 - x0) * 0.18, fy = (y1 - y0) * 0.18
  const media = (f) => {
    const g = px.filter(f)
    return [0, 1, 2].map((t) => g.reduce((s, p) => s + p.l[t], 0) / g.length)
  }
  return redondear({
    labs: grupos.map((g) => g.l),
    pesos: grupos.map((g) => g.w),
    croma,
    luz,
    bordes: { izq: media((p) => p.x < x0 + fx), der: media((p) => p.x >= x1 - fx), arr: media((p) => p.y < y0 + fy), aba: media((p) => p.y >= y1 - fy) },
    colores: colorDePixeles(datos, ancho, alto),
  })
}
const r3 = (n) => Math.round(n * 1000) / 1000
function redondear(h) {
  return {
    labs: h.labs.map((l) => l.map(r3)),
    pesos: h.pesos.map(r3),
    croma: r3(h.croma),
    luz: r3(h.luz),
    bordes: Object.fromEntries(Object.entries(h.bordes).map(([k, v]) => [k, v.map(r3)])),
    ...(h.colores ? { colores: h.colores } : {}),
  }
}

// ── Los 3 colores de una PÁGINA ──
export function paletaDePagina(huellas) {
  const pts = huellas.filter(Boolean).flatMap((h) => h.labs.map((l, i) => ({ l, w: h.pesos[i] })))
  const g = kMedias(pts, 3, 15, dt)
  return { labs: g.map((x) => x.l), pesos: g.map((x) => x.w), hex: g.map((x) => hexDe(x.l)) }
}
const chamfer = (A, B) => A.labs.reduce((s, l, i) => s + A.pesos[i] * Math.min(...B.labs.map((m) => dt(l, m))), 0)

export function notaDeColor(h, huellasDePagina) {
  const pag = huellasDePagina.filter(Boolean)
  if (!h || !pag.length) return 0
  const P = paletaDePagina(pag)
  const dist = 0.5 * chamfer(h, P) + 0.5 * chamfer(P, h)
  const croma = pag.reduce((s, p) => s + p.croma, 0) / pag.length
  const luz = pag.reduce((s, p) => s + p.luz, 0) / pag.length
  return Math.round(100 * Math.exp(-(dist + 1.5 * Math.abs(h.croma - croma) + 0.4 * Math.abs(h.luz - luz)) / 0.13))
}

// ESCENA, de 0 a 100: el borde que toca a cada vecina contra el de ella.
export const OPUESTO = { izq: 'der', der: 'izq', arr: 'aba', aba: 'arr' }
export function notaDeEscena(h, vecinas) {
  const v = vecinas.filter((x) => x?.huella)
  if (!h || !v.length) return 0
  const ds = v.map(({ lado, huella }) => d3(h.bordes[lado], huella.bordes[OPUESTO[lado]]))
  return Math.round(100 * Math.exp(-(ds.reduce((s, x) => s + x, 0) / ds.length) / 0.16))
}

export function vecinasDe(indice, columnas, porPagina) {
  const base = indice - (indice % porPagina)
  const k = indice - base
  const f = Math.floor(k / columnas), c = k % columnas, filas = porPagina / columnas
  const out = []
  if (c > 0) out.push({ lado: 'izq', indice: indice - 1 })
  if (c < columnas - 1) out.push({ lado: 'der', indice: indice + 1 })
  if (f > 0) out.push({ lado: 'arr', indice: indice - columnas })
  if (f < filas - 1) out.push({ lado: 'aba', indice: indice + columnas })
  return out
}

export function nombreDeColor([L, a, b]) {
  const c = Math.hypot(a, b)
  if (c < 0.035) return L > 0.8 ? 'blanco' : L < 0.3 ? 'negro' : 'gris'
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  if (L < 0.5 && h >= 40 && h < 100) return 'marrón'
  if (h < 20 || h >= 345) return 'rosa'
  if (h < 45) return 'rojo'
  if (h < 75) return 'naranja'
  if (h < 110) return 'amarillo'
  if (h < 165) return 'verde'
  if (h < 210) return 'turquesa'
  if (h < 270) return L > 0.7 ? 'celeste' : 'azul'
  if (h < 310) return 'morado'
  return 'rosa'
}
const LADO_TEXTO = { izq: 'a la izquierda', der: 'a la derecha', arr: 'hacia arriba', aba: 'hacia abajo' }

export function porqueDe(h, huellasDePagina, vecinas, { color = true, escena = true } = {}) {
  const partes = []
  const pag = huellasDePagina.filter(Boolean)
  if (color && pag.length) {
    const P = paletaDePagina(pag)
    const neutro = (l) => (Math.hypot(l[1], l[2]) < 0.035 ? 0.04 : 0)
    const suyo = h.labs.map((l, i) => ({ l, w: h.pesos[i], d: Math.min(...P.labs.map((m) => dt(l, m))) })).filter((x) => x.w > 0.18).sort((a, b) => a.d + neutro(a.l) - (b.d + neutro(b.l)))[0]
    const croma = pag.reduce((s, p) => s + p.croma, 0) / pag.length
    const viveza = Math.abs(h.croma - croma) < 0.02 ? (croma < 0.055 ? 'tonos suaves, como la página' : 'colores vivos, como la página') : null
    if (suyo && suyo.d < 0.09) {
      partes.push(`su ${nombreDeColor(suyo.l)} es el de la página`)
    }
    if (viveza) partes.push(viveza)
  }
  const v = vecinas.filter((x) => x?.huella)
  if (escena && v.length) {
    const mejor = v.map((x) => ({ ...x, d: d3(h.bordes[x.lado], x.huella.bordes[OPUESTO[x.lado]]) })).sort((a, b) => a.d - b.d)[0]
    if (mejor.d < 0.12) partes.push(mejor.nombre ? `la escena sigue hacia ${mejor.nombre}` : `la escena sigue ${LADO_TEXTO[mejor.lado]}`)
  }
  if (!partes.length) return 'Es la que menos desentona de las tuyas'
  const t = partes.slice(0, 2).join('; ')
  return t[0].toUpperCase() + t.slice(1)
}

export function puntosDe(nota) {
  return nota >= 44 ? 5 : nota >= 38 ? 4 : nota >= 30 ? 3 : nota >= 20 ? 2 : 1
}

export function sugerir({ candidatas, huellasDePagina, vecinas, modo = 'las-dos' }) {
  return candidatas
    .filter((c) => c.huella)
    .map((c) => {
      const color = notaDeColor(c.huella, huellasDePagina)
      const escena = notaDeEscena(c.huella, vecinas)
      // Sin vecinas, la escena no dice nada: manda el color.
      const nota = modo === 'color' ? color : modo === 'escena' ? (vecinas.some((x) => x?.huella) ? escena : color) : vecinas.some((x) => x?.huella) ? Math.round((color + escena) / 2) : color
      return { ...c, color, escena, nota }
    })
    .sort((a, b) => b.nota - a.nota)
}

export function costeDePagina(huellas, columnas) {
  let s = 0
  for (let i = 0; i < huellas.length; i++) {
    const a = huellas[i]
    if (!a) continue
    const der = (i % columnas) < columnas - 1 ? huellas[i + 1] : null
    const aba = huellas[i + columnas]
    if (der) s += d3(a.bordes.der, der.bordes.izq)
    if (aba) s += d3(a.bordes.aba, aba.bordes.arr)
  }
  return s
}
// La mejor colocación de una página. Con nueve cartas o menos es la mejor de TODAS, pero sin mirarlas todas (1709): se coloca hueco a
// hueco, empezando por la vecina que mejor casa, y un camino se deja en cuanto ya no puede ganar. Mirar las 362.880 eran 0,3 segundos por
// página en un PC y más de uno en un móvil: «Tus colores» dejaba la app congelada hasta un minuto.
export function ordenarPagina(huellas, columnas) {
  const llenos = huellas.map((h, i) => (h ? i : -1)).filter((i) => i >= 0), n = llenos.length
  // Lo que cuesta poner la carta `a` a la izquierda (o encima) de la `b`, una sola vez por pareja.
  const DER = llenos.map((a) => llenos.map((b) => d3(huellas[a].bordes.der, huellas[b].bordes.izq)))
  const ABA = llenos.map((a) => llenos.map((b) => d3(huellas[a].bordes.aba, huellas[b].bordes.arr)))
  const hueco = new Map(llenos.map((sitio, k) => [sitio, k]))
  // De cada sitio, qué sitio ya puesto tiene a la izquierda y cuál encima (-1: ninguno).
  const izq = llenos.map((s) => (s % columnas ? hueco.get(s - 1) ?? -1 : -1)), arr = llenos.map((s) => hueco.get(s - columnas) ?? -1)
  const poner = (perm, k, c) => (izq[k] >= 0 ? DER[perm[izq[k]]][c] : 0) + (arr[k] >= 0 ? ABA[perm[arr[k]]][c] : 0)
  const coste = (perm) => { let s = 0; for (let k = 0; k < n; k++) s += poner(perm, k, perm[k]); return s }
  let mejor = llenos.map((_, k) => k), mc = coste(mejor)
  const antes = mc
  // De la que hay, cambiar dos de sitio mientras mejore. Da ya una muy buena, y cuanto mejor es, antes se descartan las demás.
  const pulir = (p) => {
    let c = coste(p), mejora = true
    while (mejora) {
      mejora = false
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        ;[p[i], p[j]] = [p[j], p[i]]
        const cc = coste(p)
        if (cc < c - 1e-9) { c = cc; mejora = true } else [p[i], p[j]] = [p[j], p[i]]
      }
    }
    if (c < mc - 1e-9) { mc = c; mejor = [...p] }
  }
  let semilla = 7
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647)
  for (let salida = 0; salida < 6; salida++) {
    const p = llenos.map((_, k) => k)
    if (salida) for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] }
    pulir(p)
  }
  if (n <= 9 && n > 1) {
    const perm = new Array(n), usada = new Array(n).fill(false)
    // Lo mínimo que costará lo que queda: cada carta sin poner, con la mejor vecina que podría tocarle.
    const minIzq = llenos.map((_, c) => Math.min(...llenos.map((__, a) => (a === c ? Infinity : DER[a][c])))), minArr = llenos.map((_, c) => Math.min(...llenos.map((__, a) => (a === c ? Infinity : ABA[a][c]))))
    const quedanIzq = new Array(n + 1).fill(0), quedanArr = new Array(n + 1).fill(0)
    for (let k = n - 1; k >= 0; k--) { quedanIzq[k] = quedanIzq[k + 1] + (izq[k] >= 0 ? 1 : 0); quedanArr[k] = quedanArr[k + 1] + (arr[k] >= 0 ? 1 : 0) }
    const orIzq = llenos.map((_, k) => k).sort((a, b) => minIzq[a] - minIzq[b]), orArr = llenos.map((_, k) => k).sort((a, b) => minArr[a] - minArr[b])
    const suelo = (k) => {
      let s = 0
      for (let i = 0, q = quedanIzq[k]; q > 0 && i < n; i++) if (!usada[orIzq[i]]) { s += minIzq[orIzq[i]]; q-- }
      for (let i = 0, q = quedanArr[k]; q > 0 && i < n; i++) if (!usada[orArr[i]]) { s += minArr[orArr[i]]; q-- }
      return s
    }
    const seguir = (k, c) => {
      if (k === n) { if (c < mc - 1e-9) { mc = c; mejor = [...perm] } return }
      const op = []
      for (let x = 0; x < n; x++) if (!usada[x]) op.push([x, poner(perm, k, x)])
      op.sort((a, b) => a[1] - b[1])
      for (const [x, p] of op) {
        if (c + p >= mc - 1e-9) break
        perm[k] = x; usada[x] = true
        if (c + p + suelo(k + 1) < mc - 1e-9) seguir(k + 1, c + p)
        usada[x] = false
      }
    }
    seguir(0, 0)
  }
  const orden = huellas.map((_, i) => i)
  llenos.forEach((sitio, k) => { orden[sitio] = llenos[mejor[k]] })
  return { orden, antes, despues: mc }
}

// ── La foto y la caché (lo único que toca el navegador) ──
const CLAVE = 'pd-armonia-v1'
let memoria = null
function cache() {
  if (memoria) return memoria
  try { memoria = JSON.parse(localStorage.getItem(CLAVE) || '{}') } catch { memoria = {} }
  return memoria
}
let guardarPronto = 0
function guardarCache() {
  clearTimeout(guardarPronto)
  guardarPronto = setTimeout(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify(memoria || {})) } catch { /* sin sitio o sin memoria: se recalcula */ }
  }, 400)
}
export const huellaGuardada = (id) => cache()[id] || null

export function huellaDeImagen(src) {
  return new Promise((ok) => {
    if (!src) return ok(null)
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.decoding = 'async'
    const fin = setTimeout(() => ok(null), 8000)
    im.onload = () => {
      clearTimeout(fin)
      try {
        const lienzo = document.createElement('canvas')
        lienzo.width = ANCHO
        lienzo.height = ALTO
        const c = lienzo.getContext('2d', { willReadFrequently: true })
        c.drawImage(im, 0, 0, ANCHO, ALTO)
        ok(huellaDePixeles(c.getImageData(0, 0, ANCHO, ALTO).data))
      } catch {
        ok(null)
      }
    }
    im.onerror = () => { clearTimeout(fin); ok(null) }
    im.src = src
  })
}

const DEJAN_LEER = /^https:\/\/(assets\.tcgdex\.net|images\.pokemontcg\.io)\//
export function fotosParaLeer(carta, primera = null, cadena = null) {
  const todas = [primera, ...(cadena || (carta ? cadenaDeEscaneo(carta, null, 'low') : []))].filter(Boolean)
  const unicas = [...new Set(todas)]
  return [...unicas.filter((u) => u === primera || DEJAN_LEER.test(u)), ...unicas.filter((u) => u !== primera && !DEJAN_LEER.test(u))].slice(0, 5)
}

// La primera huella que se pueda sacar de una lista de fotos.
async function huellaDeAlguna(fotos) {
  for (const src of fotos) {
    const h = await huellaDeImagen(src)
    if (h) return h
  }
  return null
}

export async function huellasDe(cartas, fotoDe, { alAvanzar = null, aLaVez = 8, conColores = false, delServidor = null } = {}) {
  const c = cache()
  const out = new Map()
  let faltan = []
  for (const carta of cartas) {
    if (c[carta.id] && (!conColores || c[carta.id].colores)) out.set(carta.id, c[carta.id])
    else faltan.push(carta)
  }
  if (faltan.length && delServidor) {
    let delS = new Map()
    try { delS = (await delServidor(faltan)) || new Map() } catch { /* se leen las fotos */ }
    if (delS.size) {
      for (const [id, h] of delS) { if (h) { c[id] = h; out.set(id, h) } }
      faltan = faltan.filter((carta) => !out.has(carta.id))
      guardarCache()
    }
  }
  let hechas = cartas.length - faltan.length
  alAvanzar?.(hechas, cartas.length)
  let i = 0
  const trabajador = async () => {
    while (i < faltan.length) {
      const carta = faltan[i++]
      const h = await huellaDeAlguna(fotosParaLeer(carta, fotoDe(carta)))
      if (h) { c[carta.id] = h; out.set(carta.id, h) }
      alAvanzar?.(++hechas, cartas.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(aLaVez, faltan.length) }, trabajador))
  if (faltan.length) guardarCache()
  return out
}
