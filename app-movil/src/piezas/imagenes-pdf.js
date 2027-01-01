// Las imágenes de un álbum en piezas del tamaño del bolsillo (1763): un PDF A4 a tamaño real, numerado, y detrás el mapa.
// Puro: se prueba con node. Bajar las fotos y pasarlas a JPEG es cosa de datos/imagenes-de-album.js.
import { ALTO_MM, ANCHO_MM, hojaDe, paginasConImagen, piezasDe, trozoDe } from '../../../js/mi-coleccion/encaje.js'
import { hacerPdf } from './pdf'

const MM = 72 / 25.4, GRIS = '#52717f', NEGRA = '#0d1b2a'
// Cómo se pinta la foto para que en la caja salga justo su trozo. En milímetros.
const enCaja = (foto, x, caja) => {
  const W = ANCHO_MM * x.i.c, H = ALTO_MM * x.i.f, X = caja.x - ANCHO_MM * x.c * caja.k, Y = caja.y - ALTO_MM * x.f * caja.k, pon = (f, t, k = caja.k) => ({ foto: f, x: caja.x * MM, y: caja.y * MM, ancho: caja.w * MM, alto: caja.h * MM, fx: (X - t.sx * t.e * k) * MM, fy: (Y - t.sy * t.e * k) * MM, fw: f.ancho * t.e * k * MM, fh: f.alto * t.e * k * MM })
  const llena = (f, q) => { const t = trozoDe(f.ancho, f.alto, W, H, q); return pon(f, { ...t, e: W / t.sw }) }
  if (!x.i.e) return [llena(foto, x.i)]
  const e = Math.min(W / foto.ancho, H / foto.alto), t = { e, sx: -(W / e - foto.ancho) / 2, sy: -(H / e - foto.alto) / 2 }
  return [llena(foto.mini || foto, { z: 1.2 }), pon(foto, t)]
}
export function hojasDeImagenes(album, forma, fotos) {
  const P = paginasConImagen(album.fondos), L = piezasDe(album, forma, P).filter((x) => fotos.get(x.i.r)), hojas = [], total = Math.ceil(L.length / 9) + 1
  const pie = (a, k) => [{ texto: a, x: 10.5 * MM, y: 8 * MM, t: 8, color: GRIS }, { texto: `PokeDoc · ${k} de ${total}`, x: 199.5 * MM, y: 8 * MM, t: 8, color: GRIS, fin: true }]
  for (let q = 0; q < L.length; q += 9) {
    const S = [], suyas = L.slice(q, q + 9)
    suyas.forEach((x, k) => {
      const c = { x: 10.5 + (k % 3) * ANCHO_MM, y: 16.5 + Math.floor(k / 3) * ALTO_MM, w: ANCHO_MM, h: ALTO_MM, k: 1 }
      S.push(...enCaja(fotos.get(x.i.r), x, c), { caja: true, color: '#ffffff', x: (c.x + c.w - 7) * MM, y: (c.y + c.h - 5) * MM, ancho: 6 * MM, alto: 4 * MM }, { texto: String(x.n), x: (c.x + c.w - 1.8) * MM, y: (c.y + c.h - 2) * MM, t: 8, gordo: true, color: NEGRA, fin: true })
    })
    // Las marcas de corte, fuera de las piezas.
    const col = Math.min(3, suyas.length), fil = Math.ceil(suyas.length / 3), ab = 16.5 + fil * ALTO_MM, de = 10.5 + col * ANCHO_MM, r = (x, y, x2, y2) => ({ raya: true, x: x * MM, y: y * MM, x2: x2 * MM, y2: y2 * MM })
    for (let k = 0; k <= col; k++) { const x = 10.5 + k * ANCHO_MM; S.push(r(x, 10, x, 15.5), r(x, ab + 1, x, ab + 6.5)) }
    for (let k = 0; k <= fil; k++) { const y = 16.5 + k * ALTO_MM; S.push(r(3.5, y, 9.5, y), r(de + 1, y, de + 7, y)) }
    hojas.push([...pie(`${String(album.nombre || 'Mi álbum').slice(0, 50)} · imprime al 100 % (tamaño real)`, hojas.length + 1), ...S])
  }
  if (!hojas.length) return []
  // El mapa: cada página, con el número de cada pieza en su hueco.
  const V = P.slice(0, 12), por = V.length > 1 ? 2 : 1, filas = Math.ceil(V.length / por), an = (190 - (por - 1) * 10) / por, al = Math.min(150, (270 - filas * 12) / filas), S = []
  V.forEach((p, k) => {
    const w = Math.min((an - 2 * (forma.columnas - 1)) / forma.columnas, ((al - 2 * (forma.filas - 1)) / forma.filas) * (ANCHO_MM / ALTO_MM), 30), h = (w * ALTO_MM) / ANCHO_MM, x0 = 10 + (k % por) * (an + 10), y0 = 24 + Math.floor(k / por) * (al + 12), t = hojaDe(album.fondos, p, forma.columnas, forma.filas).titulo
    S.push({ texto: `Página ${p + 1}${t ? ` · ${t.slice(0, 34)}` : ''}`, x: x0 * MM, y: (y0 - 2.5) * MM, t: 10, gordo: true, color: NEGRA })
    for (let n = 0; n < forma.porPagina; n++) {
      const x = L.find((z) => z.p === p && z.hueco === n), cx = x0 + (n % forma.columnas) * (w + 2), cy = y0 + Math.floor(n / forma.columnas) * (h + 2)
      if (x) S.push(...enCaja(fotos.get(x.i.r), x, { x: cx, y: cy, w, h, k: w / ANCHO_MM }), { caja: true, color: '#ffffff', x: (cx + w / 2 - 4) * MM, y: (cy + h / 2 - 3.5) * MM, ancho: 8 * MM, alto: 7 * MM }, { texto: String(x.n), x: (cx + w / 2 - (x.n > 9 ? 2.4 : 1.2)) * MM, y: (cy + h / 2 + 1.5) * MM, t: 12, gordo: true, color: NEGRA })
      else S.push({ caja: true, color: '#e6ebee', x: cx * MM, y: cy * MM, ancho: w * MM, alto: h * MM })
    }
  })
  return [...hojas, [...pie('Dónde va cada pieza', total), ...S]]
}
export const pdfDeAlbum = (album, forma, fotos) => { const H = hojasDeImagenes(album, forma, fotos); if (!H.length) throw new Error('No hay ninguna imagen que imprimir'); return hacerPdf(H) }
