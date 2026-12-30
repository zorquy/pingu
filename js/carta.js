import { supabase } from './supabase.js'
import { esDelTCG } from './catalogo-series.js'
import { faltanNombres } from './carta-detalle.js'
import { conDetalleDeTCGdex, conNombresDeTCGdex, versionesHtml, mencionesHtml } from './carta-otras.js'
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
  nucleoDeCarta,
  rutaDeColeccion,
  COLUMNAS_FICHA,
} from './carta-nucleo.js'
import { codigoDeHoy, mercadoDeRuta, elegirCartaDeRuta } from './carta-ruta.js'
import { apuntarVisto } from './vistos.js'

let mercado = 'WEST'

const COLUMNAS = COLUMNAS_FICHA

const $ = (id) => document.getElementById(id)

async function cargar() {
  const candidatos = candidatosDeRuta(location.pathname)
  const sueltoEnQuery = new URLSearchParams(location.search).get('id')
  const buscar = sueltoEnQuery ? [codigoDeHoy(sueltoEnQuery)] : candidatos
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

// Cuáles de las otras versiones tienes o quieres (943).
const versiones = async (carta) => {
  const html = await versionesHtml(carta, mercado)
  const caja = $('listaVersiones')
  if (!html || !caja) return
  caja.innerHTML = html
  $('cartaVersiones')?.classList.remove('hidden')
  import('./marcas-carta.js').then((m) => m.marcarCartas(caja)).catch(() => {})
}
const menciones = async (carta) => {
  const html = await mencionesHtml(carta)
  if (!html) return
  $('listaMenciones').innerHTML = html
  $('cartaMenciones')?.classList.remove('hidden')
}

function fallo() {
  const caja = $('cartaNucleo')
  if (caja?.dataset.servidor === '1') return
  if (caja) caja.innerHTML = '<div class="carta-cabecera"><h1>Carta no encontrada</h1></div>'
  $('cartaError')?.classList.remove('hidden')
}

cargar().catch(fallo)
