import { cargarImagen, fotoParaElLienzo, dibujarCarta, redondeado } from '../imagen-compartir.js'
import { pintarMarco, TEXTO } from '../redes-marco.js'
import { cadenaDeEscaneo } from '../escaneo-carta.js'
import { paletaDePagina, huellasDe } from './armonia.js'
import { hojaDe, trozoDe } from './encaje.js'
import { urlDe } from './album-imagenes.js'

const PROP = 342 / 245

// Puro: el título con la palabra clave en el color (la última, `*así*`).
export function tituloDePagina(nombre) {
  const t = String(nombre || '').trim() || 'Mi álbum'
  const i = t.lastIndexOf(' ')
  return i > 0 ? `${t.slice(0, i)} *${t.slice(i + 1)}*` : `*${t}*`
}

// Puro: lo que acompaña a la imagen (con sus emojis, la norma de la 568).
export function textoDePagina({ nombre = '', pagina = 1, nombres = [] }) {
  const lineas = [`📒 Una página de mi álbum «${nombre || 'Mi álbum'}» (pág. ${pagina}) en PokeDoc`]
  for (const n of nombres.filter(Boolean).slice(0, 12)) lineas.push(`· ${n}`)
  lineas.push('pokedoc.es')
  return lineas.join('\n')
}

// Puro: cómo se reparte la caja entre la hoja y la tira de colores.
export function medidasDeHoja(caja, { columnas, filas, conPaleta = true, apaisada = false }) {
  const tira = conPaleta ? (apaisada ? 34 : 56) : 0
  const entre = conPaleta ? (apaisada ? 14 : 24) : 0
  const pad = apaisada ? 12 : 22
  const hueco = apaisada ? 8 : 14
  const altoHoja = caja.h - tira - entre
  const w = Math.floor(Math.min((caja.w - pad * 2 - hueco * (columnas - 1)) / columnas, (altoHoja - pad * 2 - hueco * (filas - 1)) / filas / PROP))
  const h = Math.round(w * PROP)
  const hojaW = w * columnas + hueco * (columnas - 1) + pad * 2
  const hojaH = h * filas + hueco * (filas - 1) + pad * 2
  const bloque = hojaH + entre + tira
  const x = caja.x + (caja.w - hojaW) / 2
  const y = caja.y + Math.max(0, (caja.h - bloque) / 2)
  return { w, h, pad, hueco, hoja: { x, y, w: hojaW, h: hojaH }, tira: { x, y: y + hojaH + entre, w: hojaW, h: tira } }
}

function pintarTira(ctx, paleta, { x, y, w, h }) {
  if (!paleta || !h) return
  const total = paleta.pesos.reduce((s, p) => s + p, 0) || 1
  const sep = 6
  const util = w - sep * (paleta.hex.length - 1)
  let cx = x
  paleta.hex.forEach((hex, i) => {
    const ancho = Math.max(h, Math.round((util * paleta.pesos[i]) / total))
    const ultimo = i === paleta.hex.length - 1
    const aw = ultimo ? x + w - cx : ancho
    ctx.save()
    redondeado(ctx, cx, y, aw, h, Math.round(h / 3))
    ctx.fillStyle = hex
    ctx.fill()
    const claro = paleta.labs[i][0] > 0.72
    const nombre = hex.toUpperCase()
    ctx.font = `600 ${Math.round(h * 0.4)}px ${TEXTO}`
    if (ctx.measureText(nombre).width < aw - h * 0.6) {
      ctx.fillStyle = claro ? '#0b1219' : '#ffffff'
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      ctx.fillText(nombre, cx + aw / 2, y + h / 2 + 1)
    }
    ctx.restore()
    cx += aw + sep
  })
}

// Una imagen que ocupa varios bolsillos (1762), con su encuadre y las juntas marcadas.
export function pintarImagen(ctx, img, i, { x, y, w, h, r = 8 }, juntas = true) {
  ctx.save()
  redondeado(ctx, x, y, w, h, r)
  ctx.clip()
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height
  const llena = (e) => { const t = trozoDe(iw, ih, w, h, e); ctx.drawImage(img, t.sx, t.sy, t.sw, t.sh, x, y, w, h) }
  if (i.e) {
    // Entera: detrás, ella misma difuminada. En pequeño y estirada, que Safari no tiene `filter`.
    const mini = document.createElement('canvas')
    mini.width = 24
    mini.height = Math.max(1, Math.round((24 * h) / w))
    const t = trozoDe(iw, ih, w, h, { z: 1.2 })
    mini.getContext('2d').drawImage(img, t.sx, t.sy, t.sw, t.sh, 0, 0, mini.width, mini.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(mini, x, y, w, h)
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.fillRect(x, y, w, h)
    const s = Math.min(w / iw, h / ih)
    ctx.drawImage(img, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s)
  } else llena(i)
  if (juntas) {
    ctx.fillStyle = 'rgba(0,0,0,0.26)'
    for (let k = 1; k < i.c; k++) ctx.fillRect(Math.round(x + (w * k) / i.c), y, 2, h)
    for (let k = 1; k < i.f; k++) ctx.fillRect(x, Math.round(y + (h * k) / i.f), w, 2)
  }
  ctx.restore()
}

export function pintarPagina(lienzo, { fotos = [], imagenes = [], tituloHoja = '', columnas = 3, filas = 3, nombre = '', pagina = 1, paleta = null, formato = 'historia' }) {
  const apaisada = formato === 'apaisada'
  const { ctx, caja } = pintarMarco(lienzo, {
    formato,
    seccion: 'coleccion',
    chapa: 'Mi álbum',
    titulo: tituloDePagina(tituloHoja || nombre),
    entradilla: '',
    enlace: 'pokedoc.es',
    linea: formato === 'larga' ? 'Enlace en la bio' : apaisada ? '' : 'Ordena la tuya en PokeDoc',
    chapaPie: apaisada ? '' : `Página ${pagina}`,
    maxLineas: 2,
  })
  const m = medidasDeHoja(caja, { columnas, filas, conPaleta: Boolean(paleta), apaisada })
  // La hoja: oscura y con sus bolsillos, como la del álbum.
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 18
  redondeado(ctx, m.hoja.x, m.hoja.y, m.hoja.w, m.hoja.h, apaisada ? 14 : 24)
  ctx.fillStyle = '#0e1a25'
  ctx.fill()
  ctx.restore()
  const r = Math.max(4, Math.round(m.w / 18))
  for (const { i, img } of imagenes) {
    pintarImagen(ctx, img, i, {
      x: m.hoja.x + m.pad + i.x * (m.w + m.hueco),
      y: m.hoja.y + m.pad + i.y * (m.h + m.hueco),
      w: i.c * m.w + (i.c - 1) * m.hueco,
      h: i.f * m.h + (i.f - 1) * m.hueco,
      r,
    })
  }
  const tapado = (k) => imagenes.some(({ i }) => k % columnas >= i.x && k % columnas < i.x + i.c && Math.floor(k / columnas) >= i.y && Math.floor(k / columnas) < i.y + i.f)
  for (let i = 0; i < columnas * filas; i++) {
    const x = m.hoja.x + m.pad + (i % columnas) * (m.w + m.hueco)
    const y = m.hoja.y + m.pad + Math.floor(i / columnas) * (m.h + m.hueco)
    const f = fotos[i]
    if (f) {
      dibujarCarta(ctx, f.img, { x, y, w: m.w, h: m.h, r, nombre: f.img ? '' : f.nombre })
      continue
    }
    if (tapado(i)) continue
    ctx.save()
    redondeado(ctx, x + 1, y + 1, m.w - 2, m.h - 2, r)
    ctx.setLineDash([10, 8])
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'
    ctx.stroke()
    ctx.restore()
  }
  pintarTira(ctx, paleta, m.tira)
  return lienzo
}

// Las páginas que se pueden enseñar: las que se ven y tienen alguna carta.
export function paginasParaEnsenar(cartas, porPagina, vistas, fondos = null) {
  return vistas.filter((p) => fondos?.[p]?.img?.length || cartas.slice(p * porPagina, (p + 1) * porPagina).some((c) => c?.id))
}

export async function compartirPagina(c) {
  const { porPagina, columnas, filas } = c.forma
  const paginas = paginasParaEnsenar(c.album.cartas, porPagina, c.paginas, c.album.fondos)
  if (!paginas.length) throw new Error('Esta página está vacía: pon alguna carta y vuelve a probar.')
  const cartasDe = (p) => c.album.cartas.slice(p * porPagina, (p + 1) * porPagina).concat(Array(porPagina).fill(null)).slice(0, porPagina).map((x) => (x?.id ? c.cartaDe(x.id) || { id: x.id } : null))
  const hechas = new Map()
  const dibujoDe = (p) => {
    if (!hechas.has(p)) {
      hechas.set(p, (async () => {
        const lista = cartasDe(p)
        const conCarta = lista.filter(Boolean)
        const hoja = hojaDe(c.album.fondos, p, columnas, filas)
        const [fotos, huellas, imagenes] = await Promise.all([
          Promise.all(lista.map(async (x) => (x ? { img: await fotoParaElLienzo(cadenaDeEscaneo(x, x?.tcg_sets?.tcg_online_code || null, 'high')), nombre: c.nombreDe(x) } : null))),
          huellasDe(conCarta, c.fotoDe).catch(() => new Map()),
          Promise.all(hoja.img.map(async (i) => ({ i, img: await cargarImagen(urlDe(i.r)).catch(() => null) }))),
        ])
        const lasHuellas = conCarta.map((x) => huellas.get(x.id)).filter(Boolean)
        return { fotos, imagenes: imagenes.filter((x) => x.img), tituloHoja: hoja.titulo, paleta: lasHuellas.length ? paletaDePagina(lasHuellas) : null }
      })())
    }
    return hechas.get(p)
  }
  const id = (p) => `p${p + 1}`
  const elegida = (eleccion) => paginas.find((p) => id(p) === eleccion?.diseno) ?? paginas[0]
  const { abrirHojaCompartir } = await import('../compartir-hoja.js')
  return abrirHojaCompartir({
    titulo: 'Compartir la página',
    texto: (eleccion) => textoDePagina({ nombre: c.album.nombre, pagina: elegida(eleccion) + 1, nombres: cartasDe(elegida(eleccion)).filter(Boolean).map(c.nombreDe) }),
    nombre: `pagina-${String(c.album.nombre || 'album').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    historiaPropia: true,
    opciones: paginas.length > 1 ? { disenos: paginas.map((p) => ({ id: id(p), nombre: `Página ${p + 1}` })) } : null,
    imagen: async (formato, eleccion) => {
      const p = elegida(eleccion)
      const { fotos, imagenes, tituloHoja, paleta } = await dibujoDe(p)
      return pintarPagina(document.createElement('canvas'), { fotos, imagenes, tituloHoja, columnas, filas, nombre: c.album.nombre, pagina: p + 1, paleta, formato })
    },
  })
}
