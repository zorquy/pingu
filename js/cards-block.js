import { escapeHtml } from './app.js'
import { cardsByIds, cardImageUrl, refCarta, parseRefCarta, MERCADO_POR_DEFECTO } from './tcgdex.js'
import { rutaDeCarta } from './carta-ruta.js'
// La cadena de escaneos, compartida con el catálogo (tanda 370).
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeSet } from './catalogo-series.js'

const MAX_CARTAS = 60

export function parseDeckIds(valor) {
  return String(valor || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9.]+-[a-zA-Z0-9.]+(@[A-Z]{2,4})?$/.test(s))
    .slice(0, MAX_CARTAS)
}

export function deckAttrValue(ids) {
  return parseDeckIds(ids.join(',')).join(',')
}

function cartaHtml(carta) {
  const escaneo = atributosDeEscaneo(
    cadenaDeEscaneo(carta, null, 'low', (ruta, calidad) => cardImageUrl(ruta, calidad, carta.market)),
    "this.replaceWith(Object.assign(document.createElement('span'),{className:'deck-card-noimg',textContent:this.alt}))"
  )
  const setName = nombreDeSet(carta.tcg_sets) || carta.set_id
  const pie = `${carta.name} · ${setName} #${carta.local_id}`
  const img = escaneo
    ? `<img ${escaneo} alt="${escapeHtml(carta.name)}" loading="lazy">`
    : `<span class="deck-card-noimg">${escapeHtml(carta.name)}</span>`
  const dentro =
    `${img}` +
    `<span class="deck-card-name">${escapeHtml(carta.name)}</span>` +
    `<span class="deck-card-set">${escapeHtml(setName)} #${escapeHtml(carta.local_id)}</span>`
  const esOccidental = !carta.market || carta.market === 'WEST'
  return `<li class="deck-card" title="${escapeHtml(pie)}">` +
    (esOccidental
      ? `<a class="deck-card-enlace" href="${escapeHtml(rutaDeCarta(carta))}" data-marca-carta="${escapeHtml(carta.id)}">${dentro}</a>`
      : dentro) +
    '</li>'
}

export function renderDeckHtml(cartas, idsPedidos = []) {
  if (cartas.length === 0) {
    return `<p class="deck-empty">No se han podido cargar las cartas de esta lista.</p>`
  }
  const porId = Object.fromEntries(cartas.map((c) => [c.id, c]))
  const ordenadas = idsPedidos.length ? idsPedidos.map((id) => porId[id]).filter(Boolean) : cartas
  const faltan = idsPedidos.length - ordenadas.length
  return `
    <ul class="deck-grid">${ordenadas.map(cartaHtml).join('')}</ul>
    ${faltan > 0 ? `<p class="deck-note">${faltan} carta(s) de esta lista ya no están en el catálogo.</p>` : ''}`
}

export async function hydrateDecks(raiz) {
  const bloques = [...(raiz?.querySelectorAll?.('tcg-deck') || [])]
  if (bloques.length === 0) return

  const porBloque = bloques.map((el) => parseDeckIds(el.getAttribute('data-cards')))
  const todos = porBloque.flat()
  if (todos.length === 0) {
    bloques.forEach((el) => { el.innerHTML = `<p class="deck-empty">Lista de cartas vacía.</p>` })
    return
  }

  let cartas = []
  try {
    cartas = await cardsByIds(todos)
  } catch {
    bloques.forEach((el) => { el.innerHTML = `<p class="deck-empty">No se han podido cargar las cartas.</p>` })
    return
  }

  const porId = Object.fromEntries(cartas.map((c) => [c.id, c]))
  bloques.forEach((el, i) => {
    const ids = porBloque[i]
    el.setAttribute('contenteditable', 'false')
    el.innerHTML = renderDeckHtml(ids.map((id) => porId[id]).filter(Boolean), ids)
  })
  // «La tienes» y «La quieres» en cada carta de la guía (943).
  import('./marcas-carta.js').then((m) => m.marcarCartas(raiz)).catch(() => {})
}
