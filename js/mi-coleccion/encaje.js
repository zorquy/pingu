// Las imágenes que ocupan varios bolsillos de un álbum (1762, el «Michi method»). Puro: lo usan
// la web y la app. Un bolsillo mide 63 × 88 mm; la forma de una zona sale de ahí.
//
// Lo guardado (`user_albums.fondos`), por página desde 0:
//   { titulo, img: [{ r: ruta, x, y, c, f, px, py, z, e }] }
export const ANCHO_MM = 63
export const ALTO_MM = 88
export const MAX_FOTOS = 20
export const LARGO_TITULO = 60
export const CUBO = 'album-fotos'
const RUTA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-z-]{8,60}\.(jpg|png|webp)$/
export const rutaVale = (r) => RUTA.test(String(r || ''))

const entre = (v, a, b) => Math.min(b, Math.max(a, v))
const numero = (v, si) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : si)

// ── En cuántos bolsillos encaja ──
export const proporcionDe = (c, f) => (c * ANCHO_MM) / (f * ALTO_MM)
// Cuánto se ve de una foto (ancho ÷ alto) al llenar una zona de c × f: de 0 a 1.
export const loQueSeVe = (foto, c, f) => { const z = proporcionDe(c, f); return Math.min(foto / z, z / foto) }
export const formaDe = (p) => (p > 1.9 ? 'panorámica' : p > 1.12 ? 'apaisada' : p > 0.9 ? 'cuadrada' : p > 0.62 ? 'vertical' : 'muy alta')
export const comoSeVe = (ve) => (ve >= 0.93 ? 'Se ve casi entera' : ve >= 0.8 ? `Se recorta un poco (${Math.round((1 - ve) * 100)} %)` : `Se recorta un ${Math.round((1 - ve) * 100)} %`)

// El primer sitio de la página donde cabe el bloque sin tapar nada (null: no cabe).
export function sitioLibre(c, f, columnas, filas, ocupados) {
  for (let y = 0; y + f <= filas; y++) {
    for (let x = 0; x + c <= columnas; x++) {
      let libre = true
      for (let j = 0; j < f && libre; j++) for (let i = 0; i < c; i++) if (ocupados.has((y + j) * columnas + x + i)) { libre = false; break }
      if (libre) return { x, y }
    }
  }
  return null
}

// Las formas que se ofrecen, la mejor primero: las que caben en lo que queda libre. De las que se
// ven igual, la más grande. Nunca más de `cuantas`.
export function propuestas(foto, columnas, filas, ocupados, cuantas = 4) {
  const L = []
  for (let c = 1; c <= columnas; c++) {
    for (let f = 1; f <= filas; f++) {
      if (c * f < 2) continue
      const sitio = sitioLibre(c, f, columnas, filas, ocupados)
      if (sitio) L.push({ c, f, n: c * f, ve: loQueSeVe(foto, c, f), ...sitio })
    }
  }
  // Por tramos del 6 %: dentro de un tramo gana la que ocupa más.
  const tramo = (o) => Math.floor((1 - o.ve) / 0.06)
  L.sort((a, b) => tramo(a) - tramo(b) || b.n - a.n)
  if (L.length) return L.slice(0, cuantas)
  const uno = sitioLibre(1, 1, columnas, filas, ocupados)
  return uno ? [{ c: 1, f: 1, n: 1, ve: loQueSeVe(foto, 1, 1), ...uno }] : []
}

// ── Leer y cambiar lo guardado ──
// Lo de una página, limpio y dentro de su rejilla: si el álbum pasó de 4×4 a 3×3, la imagen se
// encoge en vez de salirse.
export function hojaDe(fondos, p, columnas, filas) {
  const h = fondos && typeof fondos === 'object' ? fondos[p] : null
  const img = (Array.isArray(h?.img) ? h.img : []).filter((i) => rutaVale(i?.r)).map((i) => {
    const x = entre(Math.trunc(numero(i.x, 0)), 0, columnas - 1), y = entre(Math.trunc(numero(i.y, 0)), 0, filas - 1)
    return { r: i.r, x, y, c: entre(Math.trunc(numero(i.c, 1)), 1, columnas - x), f: entre(Math.trunc(numero(i.f, 1)), 1, filas - y), px: entre(numero(i.px, 50), 0, 100), py: entre(numero(i.py, 50), 0, 100), z: entre(numero(i.z, 1), 1, 4), e: i.e === true }
  })
  return { titulo: String(h?.titulo || '').slice(0, LARGO_TITULO), img }
}
// Con los cambios de una página; una página sin título ni imágenes se va.
export function conHoja(fondos, p, cambios) {
  const r = { ...(fondos && typeof fondos === 'object' ? fondos : {}) }
  const h = { ...(r[p] || {}), ...cambios }
  if (!h.titulo) delete h.titulo
  if (!h.img?.length) delete h.img
  if (Object.keys(h).length) r[p] = h
  else delete r[p]
  return r
}
export function conImagen(fondos, p, k, cambios) {
  const L = [...(fondos?.[p]?.img || [])]
  if (cambios === null) L.splice(k, 1)
  else if (k == null) L.push(cambios)
  else L[k] = { ...L[k], ...cambios }
  return conHoja(fondos, p, { img: L })
}
export function sinRuta(fondos, r) {
  let f = fondos || {}
  for (const p of Object.keys(f)) if (f[p]?.img?.some((i) => i.r === r)) f = conHoja(f, p, { img: f[p].img.filter((i) => i.r !== r) })
  return f
}
export const hayImagenes = (fondos) => Object.values(fondos || {}).some((h) => h?.img?.length)

// Los bolsillos (dentro de la página) que tapa una imagen, menos la `salvo`.
export function tapadosPor(imagenes, columnas, salvo = -1) {
  const s = new Set()
  imagenes.forEach((i, k) => { if (k !== salvo) for (let j = 0; j < i.f; j++) for (let n = 0; n < i.c; n++) s.add((i.y + j) * columnas + i.x + n) })
  return s
}
// ¿Hay una imagen en este bolsillo del álbum? (para no poner ahí una carta sin pedirla)
export function tapado(fondos, indice, { columnas, filas, porPagina }) {
  const p = Math.floor(indice / porPagina)
  return Boolean(fondos?.[p]?.img) && tapadosPor(hojaDe(fondos, p, columnas, filas).img, columnas).has(indice % porPagina)
}
// Lo que ya está ocupado en una página: cartas y otras imágenes.
export function ocupadosDe(cartas, p, imagenes, { columnas, porPagina }, salvo = -1) {
  const s = tapadosPor(imagenes, columnas, salvo)
  for (let i = 0; i < porPagina; i++) if (cartas[p * porPagina + i]?.id) s.add(i)
  return s
}

// ── El encuadre ──
// Qué trozo de una foto de `iw × ih` llena una zona de `w × h`: en píxeles de la foto.
export function trozoDe(iw, ih, w, h, { px = 50, py = 50, z = 1 } = {}) {
  const s = Math.max(w / iw, h / ih) * z
  const sw = w / s, sh = h / s
  return { sx: (iw - sw) * (px / 100), sy: (ih - sh) * (py / 100), sw, sh }
}
// Mover el encuadre con el dedo: `dx`, `dy` en píxeles de la zona.
export function encuadreMovido(iw, ih, w, h, e, dx, dy) {
  const { sw, sh } = trozoDe(iw, ih, w, h, e)
  const libreX = (iw - sw) * (w / sw), libreY = (ih - sh) * (h / sh)
  return { px: libreX > 0.5 ? entre(e.px - (dx / libreX) * 100, 0, 100) : e.px, py: libreY > 0.5 ? entre(e.py - (dy / libreY) * 100, 0, 100) : e.py }
}

// ── Para imprimir ──
// Las piezas de unas páginas, en el orden en que se colocan.
export function piezasDe(album, forma, paginas) {
  const L = []
  for (const p of paginas) {
    hojaDe(album.fondos, p, forma.columnas, forma.filas).img.forEach((i, k) => {
      for (let f = 0; f < i.f; f++) for (let c = 0; c < i.c; c++) {
        const hueco = (i.y + f) * forma.columnas + i.x + c
        L.push({ n: 0, p, k, i, c, f, hueco, conCarta: Boolean(album.cartas[p * forma.porPagina + hueco]?.id) })
      }
    })
  }
  // Donde ya hay una carta no hace falta pieza: la tapa.
  return L.filter((x) => !x.conCarta).map((x, n) => ({ ...x, n: n + 1 }))
}
export const paginasConImagen = (fondos) => Object.keys(fondos || {}).filter((p) => fondos[p]?.img?.length).map(Number).sort((a, b) => a - b)

// Al borrar una cuenta se van también sus archivos: la base borra los álbumes, pero no puede
// tocar el cubo. Nunca para el borrado si falla.
export async function vaciarImagenes(supabase, uid) {
  try {
    const { data } = await supabase.storage.from(CUBO).list(uid, { limit: 100 })
    const L = (data || []).map((x) => `${uid}/${x.name}`)
    if (L.length) await supabase.storage.from(CUBO).remove(L)
  } catch { /* sin el cubo, nada que borrar */ }
}
