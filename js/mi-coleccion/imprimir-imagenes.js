// Las imágenes de un álbum, en piezas del tamaño del bolsillo (1762): un PDF A4 a tamaño real,
// numerado, y detrás el mapa de dónde va cada pieza.
import { pdfDeImagenes, PUNTOS_POR_MM } from '../tiendas-puro.js'
import { cargarImagen, redondeado } from '../imagen-compartir.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { hojaDe } from './encaje.js'
import { CARTA, POR_HOJA, rejillaA4, marcasDeCorte, comoJpeg, bajar, PX_MM } from './imprimir-huecos.js'
import { pintarImagen } from './imagen-pagina.js'
import { urlDe } from './album-imagenes.js'

// Puro: las piezas de unas páginas, en el orden en que se colocan.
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

const mm = (v) => v * PX_MM
const LETRA = 'Inter, system-ui, sans-serif'
function hojaBlanca() {
  const c = document.createElement('canvas')
  c.width = 210 * PX_MM
  c.height = 297 * PX_MM
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#52717f'
  return { c, ctx }
}
function rotulo(ctx, izq, der) {
  ctx.font = `500 ${mm(2.6)}px ${LETRA}`
  ctx.fillStyle = '#52717f'
  ctx.fillText(izq, mm(10.5), mm(8))
  ctx.textAlign = 'right'
  ctx.fillText(der, mm(199.5), mm(8))
  ctx.textAlign = 'left'
}

export async function pdfDeImagenesDeAlbum({ album, forma, paginas }) {
  const piezas = piezasDe(album, forma, paginas)
  const fotos = new Map()
  await Promise.all([...new Set(piezas.map((x) => x.i.r))].map(async (r) => fotos.set(r, await cargarImagen(urlDe(r)).catch(() => null))))
  if (!piezas.length || [...fotos.values()].every((x) => !x)) throw new Error('No hay ninguna imagen que imprimir en estas páginas.')
  // Cada imagen entera, una vez, a tamaño real: de ahí se recortan sus piezas.
  const enteras = new Map()
  const entera = (x) => {
    const id = `${x.p}:${x.k}`
    if (!enteras.has(id)) {
      const t = document.createElement('canvas')
      t.width = mm(CARTA.w) * x.i.c
      t.height = mm(CARTA.h) * x.i.f
      if (fotos.get(x.i.r)) pintarImagen(t.getContext('2d'), fotos.get(x.i.r), x.i, { x: 0, y: 0, w: t.width, h: t.height, r: 0 }, false)
      enteras.set(id, t)
    }
    return enteras.get(id)
  }
  const hojas = Math.ceil(piezas.length / POR_HOJA)
  const mapas = [...new Set(piezas.map((x) => x.p))]
  const total = hojas + 1
  const salida = []
  const cajas = rejillaA4()
  for (let q = 0; q < hojas; q++) {
    const { c, ctx } = hojaBlanca()
    const suyas = piezas.slice(q * POR_HOJA, (q + 1) * POR_HOJA)
    suyas.forEach((x, k) => {
      const b = cajas[k]
      ctx.drawImage(entera(x), mm(CARTA.w) * x.c, mm(CARTA.h) * x.f, mm(CARTA.w), mm(CARTA.h), mm(b.x), mm(b.y), mm(b.w), mm(b.h))
      // El número, pequeño en la esquina: lo justo para no perderse al recortar.
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      redondeado(ctx, mm(b.x + b.w - 7), mm(b.y + b.h - 5), mm(6), mm(4), mm(1))
      ctx.fill()
      ctx.fillStyle = '#0d1b2a'
      ctx.font = `700 ${mm(2.6)}px ${LETRA}`
      ctx.textAlign = 'center'
      ctx.fillText(String(x.n), mm(b.x + b.w - 4), mm(b.y + b.h - 2))
      ctx.textAlign = 'left'
    })
    marcasDeCorte(ctx, cajas.slice(0, suyas.length))
    rotulo(ctx, `${(album.nombre || 'Mi álbum').slice(0, 60)} · imprime al 100 % (tamaño real)`, `PokeDoc · ${q + 1} de ${total}`)
    salida.push(await comoJpeg(c))
  }
  // El mapa: cada página con el número de cada pieza en su hueco.
  const { c, ctx } = hojaBlanca()
  rotulo(ctx, 'Dónde va cada pieza', `PokeDoc · ${total} de ${total}`)
  const porFila = mapas.length > 1 ? 2 : 1
  const filasDeMapas = Math.ceil(Math.min(mapas.length, 12) / porFila)
  const ancho = (190 - (porFila - 1) * 10) / porFila
  const alto = Math.min(150, (270 - filasDeMapas * 12) / filasDeMapas)
  mapas.slice(0, porFila * filasDeMapas).forEach((p, k) => {
    const w = Math.min((ancho - 2 * (forma.columnas - 1)) / forma.columnas, ((alto - 2 * (forma.filas - 1)) / forma.filas) * (CARTA.w / CARTA.h), 30)
    const h = (w * CARTA.h) / CARTA.w
    const x0 = 10 + (k % porFila) * (ancho + 10), y0 = 22 + Math.floor(k / porFila) * (alto + 12)
    ctx.fillStyle = '#0d1b2a'
    ctx.font = `700 ${mm(3.6)}px ${LETRA}`
    const t = hojaDe(album.fondos, p, forma.columnas, forma.filas).titulo
    ctx.fillText(`Página ${p + 1}${t ? ` · ${t.slice(0, 34)}` : ''}`, mm(x0), mm(y0 - 2.5))
    for (let n = 0; n < forma.porPagina; n++) {
      const x = piezas.find((z) => z.p === p && z.hueco === n)
      const cx = x0 + (n % forma.columnas) * (w + 2), cy = y0 + Math.floor(n / forma.columnas) * (h + 2)
      if (x) {
        ctx.save()
        ctx.globalAlpha = 0.55
        ctx.drawImage(entera(x), mm(CARTA.w) * x.c, mm(CARTA.h) * x.f, mm(CARTA.w), mm(CARTA.h), mm(cx), mm(cy), mm(w), mm(h))
        ctx.restore()
      }
      ctx.strokeStyle = '#9aa7ae'
      ctx.lineWidth = mm(0.25)
      ctx.strokeRect(mm(cx), mm(cy), mm(w), mm(h))
      if (!x) continue
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(mm(cx + w / 2), mm(cy + h / 2), mm(Math.min(5, w / 3)), 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#0d1b2a'
      ctx.textAlign = 'center'
      ctx.font = `700 ${mm(Math.min(4.4, w / 3.4))}px ${LETRA}`
      ctx.fillText(String(x.n), mm(cx + w / 2), mm(cy + h / 2 + Math.min(1.5, w / 10)))
      ctx.textAlign = 'left'
    }
  })
  salida.push(await comoJpeg(c))
  return { bytes: pdfDeImagenes(salida, { anchoPt: 210 * PUNTOS_POR_MM, altoPt: 297 * PUNTOS_POR_MM }), hojas: total, piezas: piezas.length }
}

export async function imprimirImagenes({ album, forma, paginas }) {
  const todas = paginasConImagen(album.fondos)
  const vistas = todas.filter((p) => paginas.includes(p))
  const cuantas = (L) => { const n = piezasDe(album, forma, L).length; return `${n} ${n === 1 ? 'pieza' : 'piezas'}` }
  const opciones = vistas.length && vistas.length < todas.length ? [[vistas, vistas.length > 1 ? 'Estas páginas' : `La página ${vistas[0] + 1}`], [todas, 'Todo el álbum']] : [[todas, 'Todo el álbum']]
  let cual = 0
  const d = document.createElement('dialog')
  d.className = 'mc-idd mc-foto-dlg'
  const pintar = () => {
    d.innerHTML = `<div class="mc-idd-cuerpo"><h2>Imprimir las imágenes</h2>
      ${opciones.length > 1 ? `<div class="mc-idioma-chips" role="radiogroup" aria-label="Qué se imprime">${opciones.map(([, t], i) => `<button type="button" class="mc-idioma-chip${i === cual ? ' activo' : ''}" role="radio" aria-checked="${i === cual}" data-que="${i}">${t}</button>`).join('')}</div>` : ''}
      <p class="mc-idd-carta">${cuantas(opciones[cual][0])} de 63 × 88 mm</p>
      <p class="mc-idd-nota">${icons.printer?.(14) || ''}Imprime al 100 %, recorta por las marcas y mete cada pieza en su bolsillo. La última hoja te dice dónde va cada número. Donde ya hay una carta no sale pieza.</p>
      <div class="mc-idd-pie"><button type="button" class="btn-secondary" data-no>Cancelar</button><button type="button" class="btn-primary" data-si>Descargar PDF</button></div></div>`
  }
  pintar()
  document.body.append(d)
  const si = await new Promise((ok) => {
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button')
      if (b?.dataset.que) { cual = Number(b.dataset.que); return pintar() }
      if (b && 'si' in b.dataset) { ok(true); d.close() } else if (e.target === d || (b && 'no' in b.dataset)) d.close()
    })
    d.addEventListener('close', () => { ok(false); d.remove() })
    d.showModal()
  })
  if (!si) return
  showToast('Preparando las hojas…', 'info')
  const { bytes, hojas } = await pdfDeImagenesDeAlbum({ album, forma, paginas: opciones[cual][0] })
  const slug = String(album.nombre || 'album').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'album'
  bajar(bytes, `imagenes-${slug}.pdf`)
  showToast(`Listo: ${hojas} hojas para imprimir.`, 'success')
}
