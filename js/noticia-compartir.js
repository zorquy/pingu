import { cargarImagen } from './imagen-compartir.js'
import { rutaDeArticulo } from './articulos.js'
import { textoParaX, textoConEnlace } from './compartir-x.js'
import { pintarMarco, tarjetaGirada, prepararMarco } from './redes-marco.js'

const SITIO = 'https://pokedoc.es'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fechaCorta = (iso) => {
  const d = new Date(iso || '')
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`
}

export function pintarNoticia(lienzo, { titulo, descripcion = '', portada = null, formato = 'historia', fecha = '' }) {
  const apaisada = formato === 'apaisada'
  const { ctx, caja } = pintarMarco(lienzo, {
    formato,
    seccion: 'noticias',
    chapa: 'Noticia',
    titulo,
    entradilla: descripcion,
    enlace: 'pokedoc.es/noticias',
    linea: apaisada ? '' : formato === 'larga' ? 'Enlace en la bio' : 'La noticia entera, en español',
    chapaPie: apaisada ? '' : fechaCorta(fecha),
    maxLineas: portada ? null : apaisada ? 5 : 6,
  })
  if (portada && caja.h > 80) tarjetaGirada(ctx, portada, { x: caja.x, y: caja.y, w: caja.w, h: caja.h, angulo: apaisada ? 2 : -1.6, borde: apaisada ? 10 : 14 })
  return lienzo
}

export async function compartirNoticia(guide) {
  const url = `${SITIO}${rutaDeArticulo('news', guide.slug)}`
  const datos = { titulo: guide.title, descripcion: guide.description || '', fecha: guide.published_at || '' }
  const { abrirHojaCompartir } = await import('./compartir-hoja.js')
  let portada = null
  let portadaPedida = false
  const imagen = async (formato) => {
    await prepararMarco()
    if (!portadaPedida) {
      portadaPedida = true
      if (guide.cover_image) portada = await cargarImagen(guide.cover_image).catch(() => null)
    }
    return pintarNoticia(document.createElement('canvas'), { ...datos, portada, formato })
  }
  return abrirHojaCompartir({
    invitar: false, // (1327) ya es una invitación, o es de PokeDoc y no de quien la comparte
    enviar: 'enlace', // (1598) WhatsApp ya pinta su tarjeta, con su portada
    titulo: 'Compartir la noticia',
    texto: textoConEnlace({ ...datos, url }),
    imagen,
    nombre: `noticia-${guide.slug || 'pokedoc'}`,
    historiaPropia: true,
    x: { texto: textoParaX(datos), url },
  })
}

export async function tarjetaDeEnlace(guia) {
  await prepararMarco()
  const datos = { titulo: guia.title || '', descripcion: guia.description || '', fecha: guia.published_at || '', formato: 'apaisada' }
  const portada = guia.cover_image ? await cargarImagen(guia.cover_image).catch(() => null) : null
  const aBlob = (lienzo) => new Promise((res) => {
    try { lienzo.toBlob((b) => res(b), 'image/jpeg', 0.9) } catch { res(null) }
  })
  return (await aBlob(pintarNoticia(document.createElement('canvas'), { ...datos, portada })))
    || (portada ? aBlob(pintarNoticia(document.createElement('canvas'), { ...datos, portada: null })) : null)
}

// ¿Hay que rehacerla? Solo si cambia lo que se ve en ella, o no la hay.
export function tarjetaCaducada(antes, ahora) {
  if (!antes?.og_image) return true
  return ['title', 'description', 'cover_image'].some((k) => (antes?.[k] || '') !== (ahora?.[k] || ''))
}
