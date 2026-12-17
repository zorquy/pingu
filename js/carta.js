import { supabase } from './supabase.js'
import { esDelTCG } from './catalogo-series.js'
import { detalleEnEspanol, IDIOMAS_DE_FICHA, faltanNombres, completarNombres, detalleDeCarta, urlDeCartaEnIdioma } from './carta-detalle.js'
import { legalidadDeCarta, marcasLegales } from './carta-legalidad.js'
import { logClientError } from './error-log.js'
// El precio de Cardmarket y «Añadir a mi colección» (tanda 365).
import { pintarMercado } from './carta-mercado.js'
import { escapeHtml } from './app.js'
import { urlParaCss } from './html.js'
import { nombreDeSet, nombreDeCarta } from './catalogo-series.js'
import {
  candidatosDeRuta,
  clavesDeJuego,
  unirJuego,
  esLaMismaCarta,
  huellaDeCarta,
  idiomaDeFicha,
  nucleoDeCarta,
  rutaDeCarta,
  rutaDeColeccion,
  urlDeImagen,
  rarezaEs,
  rarezaDeCarta,
  COLUMNAS_FICHA,
} from './carta-nucleo.js'
import { mercadoDeRuta, elegirCartaDeRuta } from './carta-ruta.js'
import { apuntarVisto } from './vistos.js'

let mercado = 'WEST'

const COLUMNAS = COLUMNAS_FICHA

const $ = (id) => document.getElementById(id)

async function cargar() {
  const candidatos = candidatosDeRuta(location.pathname)
  const sueltoEnQuery = new URLSearchParams(location.search).get('id')
  const buscar = sueltoEnQuery ? [sueltoEnQuery] : candidatos
  if (!buscar.length) return fallo()

  const { data, error } = await supabase
    .from('tcg_cards')
    .select(COLUMNAS)
    .in('id', buscar)
    .limit(10)
  if (error || !data?.length) return fallo()

  const carta = elegirCartaDeRuta(data, mercadoDeRuta(location.search))
  mercado = carta.market || 'WEST'
  const set = carta.tcg_sets || null

  if (!esDelTCG({ id: carta.set_id, serie_id: set?.serie_id })) return fallo()

  marcasLegales().catch(() => {})

  const { data: juegoFilas } = await supabase
    .from('tcg_card_play')
    .select('decks,total_copies,tournaments,archetypes')
    .in('name_key', clavesDeJuego(carta))
  const juego = unirJuego(juegoFilas)

  let completa = carta.detalle_at ? carta : await conDetalleDeTCGdex(carta)
  // Las que ya se guardaron con los ataques sin nombre (1601) los cogen del inglés al abrirlas.
  if (faltanNombres(completa)) completa = await conNombresDeTCGdex(completa)

  const ley = await legalidadDeCarta(completa)
  const mejorQueLoPintado = completa !== carta

  pintar(completa, set, juego || null, ley, mejorQueLoPintado)
  import('./carta-holo.js')
    .then(({ montarHolo }) => montarHolo(document.querySelector('.carta-scan-holo')))
    .catch(() => {})
  avisarDeTiposSinTraducir()
  versiones(completa).catch(() => {})
  menciones(completa).catch(() => {})
  pintarMercado(completa).catch(() => {}).finally(() => {
    if (!document.querySelector('#cmPrecios .pv-tarjeta-tuya .pv-cifra:not(.pv-sin)')) $('cartaNucleo')?.classList.add('precio-listo')
  })
  if (window.matchMedia?.('(max-width: 900px)').matches) {
    import('./carta-movil.js').then((m) => m.montarFichaMovil()).catch(() => {})
  } else {
    ponerArteDeLaCarta()
  }
}

function ponerArteDeLaCarta() {
  const nucleo = $('cartaNucleo')
  const img = nucleo?.querySelector('.carta-scan img')
  if (!img) return
  const poner = () => {
    const src = img.currentSrc || img.src
    if (src && nucleo.dataset.arte !== src) {
      nucleo.dataset.arte = src
      nucleo.style.setProperty('--arte', `url("${urlParaCss(src)}")`)
    }
  }
  if (img.complete) poner()
  img.addEventListener('load', poner)
}

async function conDetalleDeTCGdex(carta, idiomas = undefined) {
  try {
    const encontrado = await detalleEnEspanol(carta.id, async (url) => {
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) return null
      return res.json()
    }, idiomas)
    if (!encontrado) return carta
    const mezcla = { ...encontrado.fila, ...carta }
    for (const [k, v] of Object.entries(encontrado.fila)) {
      if (carta[k] === null || carta[k] === undefined) mezcla[k] = v
    }
    if (encontrado.nombre && encontrado.idioma !== 'en') mezcla.name_es = encontrado.nombre
    mezcla.detalle_lang = encontrado.idioma
    mezcla.detalle_at = carta.detalle_at || new Date().toISOString()
    return mezcla
  } catch {
    return carta
  }
}

async function conNombresDeTCGdex(carta) {
  try {
    const res = await fetch(urlDeCartaEnIdioma(carta.id, 'en'), { headers: { Accept: 'application/json' } })
    if (!res.ok) return carta
    const otra = detalleDeCarta(await res.json())
    const lista = completarNombres(carta, otra)
    // Si el inglés tampoco los tiene, la misma carta: así no se repinta para nada.
    return lista.attacks === carta.attacks && lista.abilities === carta.abilities ? carta : lista
  } catch {
    return carta
  }
}

function pintar(carta, set, play = null, legalidad = null, repintarIgual = false) {
  // Para «Lo último que has visto» de /buscar (1504).
  apuntarVisto({ tipo: 'carta', id: carta.id })
  document.title = `${nombreDeCarta(carta)} — ${nombreDeSet(set) || 'Pokémon TCG'} — PokeDoc`

  const miga = $('migaColeccion')
  if (miga && set?.name) {
    miga.outerHTML = `<a id="migaColeccion" href="${escapeHtml(rutaDeColeccion(set))}">${escapeHtml(nombreDeSet(set))}</a>`
  }

  const caja = $('cartaNucleo')
  if (!caja) return
  if (caja.dataset.servidor !== '1' || repintarIgual) {
    caja.innerHTML = nucleoDeCarta(carta, set, play, legalidad)
  }
}

function avisarDeTiposSinTraducir() {
  try {
    const sueltos = [...document.querySelectorAll('#cartaNucleo .carta-energia[data-tipo="?"]')]
    if (!sueltos.length) return
    const crudos = [...new Set(sueltos.map((n) => n.getAttribute('title') || ''))]
    logClientError(`Tipo de energía sin traducir en /carta: ${crudos.join(' | ')}`)
  } catch {
    // Avisar de un fallo no puede provocar otro.
  }
}

const CANDIDATAS_QUE_SE_COMPLETAN = 8

function porCercania(carta) {
  return (a, b) => Number(b.set_id === carta.set_id) - Number(a.set_id === carta.set_id)
}

async function conTextoDeReglas(candidatas, carta) {
  const faltan = candidatas
    .filter((v) => !Array.isArray(v.attacks) || !v.attacks.length)
    .sort(porCercania(carta))
    .slice(0, CANDIDATAS_QUE_SE_COMPLETAN)
  if (!faltan.length) return candidatas

  const idiomas = [...new Set([idiomaDeFicha(carta), ...IDIOMAS_DE_FICHA])]
  const completadas = new Map()
  await Promise.all(
    faltan.map(async (v) => {
      const completa = await conDetalleDeTCGdex(v, idiomas)
      if (completa !== v) completadas.set(v.id, completa)
    })
  )
  return candidatas.map((v) => completadas.get(v.id) || v)
}

async function versiones(carta) {
  if (!huellaDeCarta(carta)) return

  const { data, error } = await supabase
    .from('tcg_cards')
    .select('id,market,name,name_es,name_en,local_id,image_path,image_scrydex,image_tcggo,rarity,rarity_en,set_id,category,hp,stage,types,attacks,detalle_lang,tcg_sets(name,name_en,serie_id,serie_name_en)')
    .eq('market', mercado)
    .eq('name', carta.name)
    .neq('id', carta.id)
    .limit(60)
  if (error || !data?.length) return

  const candidatas = data.filter((v) => esDelTCG({ id: v.set_id, serie_id: v.tcg_sets?.serie_id }))

  const mismas = (await conTextoDeReglas(candidatas, carta))
    .filter((v) => esLaMismaCarta(carta, v))
    .slice(0, 12)
  if (!mismas.length) return

  const caja = $('listaVersiones')
  if (!caja) return
  caja.innerHTML = mismas
    .map((v) => {
      const img = urlDeImagen(v.image_path, 'low', mercado)
      const pie = [v.local_id, rarezaDeCarta(v)].filter(Boolean).join(' · ')
      return (
        `<a class="carta-version" href="${escapeHtml(rutaDeCarta(v))}" data-marca-carta="${escapeHtml(v.id)}">` +
        (img
          ? `<img src="${escapeHtml(img)}" alt="" width="245" height="337" loading="lazy" decoding="async">`
          : '<span class="carta-version-vacia"></span>') +
        `<span class="carta-version-pie">${escapeHtml(pie)}</span>` +
        `<span class="carta-version-set">${escapeHtml(nombreDeSet(v.tcg_sets))}</span>` +
        '</a>'
      )
    })
    .join('')
  $('cartaVersiones')?.classList.remove('hidden')
  // Cuáles de las otras versiones tienes o quieres (943).
  import('./marcas-carta.js').then((m) => m.marcarCartas(caja)).catch(() => {})
}

const LETRAS_MINIMAS_PARA_BUSCAR = 4

async function menciones(carta) {
  const nombre = String(nombreDeCarta(carta) || '').trim()
  if (nombre.length < LETRAS_MINIMAS_PARA_BUSCAR) return

  const [guias, temas] = await Promise.all([
    supabase
      .from('guides')
      .select('slug,title')
      .not('published_at', 'is', null)
      .ilike('search_content', `%${nombre}%`)
      .limit(4),
    supabase
      .from('forum_threads')
      .select('id,title')
      .ilike('title', `%${nombre}%`)
      .limit(4),
  ])

  const filas = [
    ...(guias.data || []).map((g) => ({ url: `/guia?slug=${encodeURIComponent(g.slug)}`, titulo: g.title, donde: 'Guía' })),
    ...(temas.data || []).map((t) => ({ url: `/tema/${encodeURIComponent(t.id)}`, titulo: t.title, donde: 'Foro' })),
  ]
  if (!filas.length) return

  $('listaMenciones').innerHTML = filas
    .map(
      (f) =>
        `<li><a href="${escapeHtml(f.url)}">` +
        `<span class="mencion-donde">${escapeHtml(f.donde)}</span>` +
        `<span class="mencion-titulo">${escapeHtml(f.titulo)}</span></a></li>`
    )
    .join('')
  $('cartaMenciones')?.classList.remove('hidden')
}

function fallo() {
  const caja = $('cartaNucleo')
  if (caja?.dataset.servidor === '1') return
  if (caja) caja.innerHTML = '<div class="carta-cabecera"><h1>Carta no encontrada</h1></div>'
  $('cartaError')?.classList.remove('hidden')
}

cargar().catch(fallo)
