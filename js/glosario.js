import { hojaInyectada } from './hoja.js'
import { escapeHtml } from './html.js'
import { GLOSARIO, formasDelGlosario, primerasApariciones } from './glosario-datos.js'
import { normalizeSearch } from './texto.js'
import { glosarioApagado } from './glosario-ajuste.js'
import { icons } from './icons.js'

const POR_ID = new Map(GLOSARIO.map((g) => [g.id, g]))
const NO_ENTRAR = 'a, button, code, pre, h1, h2, h3, h4, .glosa, .glosa-pop, textarea, input, select'
let formas = null

export function subrayarGlosario(raiz, vistos = new Set()) {
  // Apagado en Ajustes › Apariencia (1320): ni subrayado ni globos.
  if (!raiz || glosarioApagado()) return 0
  hojaInyectada('css/glosario.css')
  formas ||= formasDelGlosario()
  const textos = []
  const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.trim().length > 1 && !n.parentElement?.closest(NO_ENTRAR) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  })
  while (andar.nextNode()) textos.push(andar.currentNode)
  let puestos = 0
  for (const nodo of textos) {
    const trozos = primerasApariciones(nodo.nodeValue, formas, vistos)
    if (!trozos.length) continue
    const texto = nodo.nodeValue
    const frag = document.createDocumentFragment()
    let desde = 0
    for (const t of trozos) {
      frag.append(texto.slice(desde, t.inicio))
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'glosa'
      b.dataset.glosa = t.id
      b.setAttribute('aria-expanded', 'false')
      b.textContent = texto.slice(t.inicio, t.fin)
      frag.append(b)
      desde = t.fin
      puestos++
    }
    frag.append(texto.slice(desde))
    nodo.replaceWith(frag)
  }
  if (puestos && !raiz.dataset.glosario) {
    raiz.dataset.glosario = '1'
    raiz.addEventListener('click', alTocar)
    if (globalThis.matchMedia?.('(hover: hover) and (pointer: fine)').matches) {
      raiz.addEventListener('mouseover', (e) => {
        const b = e.target.closest?.('.glosa')
        if (!b || b.getAttribute('aria-expanded') === 'true') return
        clearTimeout(temporizador)
        temporizador = setTimeout(() => abrir(b, { alPasar: true }), 250)
      })
      raiz.addEventListener('mouseout', (e) => {
        if (!e.target.closest?.('.glosa')) return
        clearTimeout(temporizador)
        temporizador = setTimeout(cerrarSiFuera, 250)
      })
    }
  }
  return puestos
}

let temporizador = null
function cerrarSiFuera() {
  if (document.querySelector('.glosa-pop:hover, .glosa:hover')) return
  const pop = document.querySelector('.glosa-pop')
  if (pop?.dataset.alPasar) cerrar()
}

function cerrar() {
  document.querySelector('.glosa-pop')?.remove()
  document.querySelector('.glosa[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false')
}

function alTocar(e) {
  const b = e.target.closest('.glosa')
  if (!b) return
  const abierta = b.getAttribute('aria-expanded') === 'true'
  // Abierto al pasar el ratón, el clic lo deja fijo en vez de cerrarlo.
  const alPasar = document.querySelector('.glosa-pop')?.dataset.alPasar
  if (abierta && alPasar) { delete document.querySelector('.glosa-pop').dataset.alPasar; return }
  cerrar()
  if (abierta) return
  abrir(b)
}

function abrir(b, { alPasar = false } = {}) {
  cerrar()
  const g = POR_ID.get(b.dataset.glosa)
  if (!g) return
  const pop = document.createElement('div')
  pop.className = 'glosa-pop'
  pop.setAttribute('role', 'note')
  pop.innerHTML = `<strong>${escapeHtml(g.termino)}</strong>${g.en && g.en !== g.termino ? ` <span lang="en">(${escapeHtml(g.en)})</span>` : ''}<p>${escapeHtml(g.def)}</p>${g.ejemplo ? `<p class="glosa-ejemplo">${escapeHtml(g.ejemplo)}</p>` : ''}<a href="/glosario#${escapeHtml(g.id)}">Ver en el glosario ›</a>`
  if (alPasar) {
    pop.dataset.alPasar = '1'
    pop.addEventListener('mouseleave', () => { clearTimeout(temporizador); temporizador = setTimeout(cerrarSiFuera, 250) })
  }
  document.body.append(pop)
  b.setAttribute('aria-expanded', 'true')
  setTimeout(() => document.addEventListener('click', (ev) => { if (!ev.target.closest('.glosa-pop, .glosa')) cerrar() }, { once: true }), 0)
  if (globalThis.matchMedia?.('(max-width: 640px)').matches) {
    pop.classList.add('glosa-hoja')
    return
  }
  const r = b.getBoundingClientRect()
  const ancho = Math.min(320, innerWidth - 32)
  pop.style.width = `${ancho}px`
  pop.style.left = `${Math.max(16, Math.min(r.left + scrollX, scrollX + innerWidth - ancho - 16))}px`
  pop.style.top = `${r.bottom + scrollY + 8}px`
}

// La letra por la que se ordena un término (sin acento: «Ñ» y «N» van juntas).
export const letraDe = (termino) => normalizeSearch(termino).charAt(0).toUpperCase()

// LOS TEMAS (tanda 1568, PINGU eligió los recomendados: «Jugar · Cartas ·
// Torneos · Coleccionar»). 64 términos seguidos medían 10.700 px en el móvil;
// por temas y cada uno PLEGADO (su nombre y la primera línea; al tocarlo, lo
// demás) caben en unas tres pantallas. Un término nuevo va en su tema aquí;
// el que no está, cae en «Jugar».
export const TEMAS = [
  { id: 'jugar', nombre: 'Jugar', icono: 'zap', ids: ['activo', 'banca', 'premio', 'ko', 'retirar', 'mulligan', 'basico', 'evolucion', 'brick', 'checkmate', 'donk', 'whiff', 'misplay', 'gust', 'outs', 'wincon', 'stall', 'chip', 'ohko', 'tempo', 'setup', 'sack', 'deckout', 'lock', 'snipe', 'salir'] },
  { id: 'cartas', nombre: 'Cartas', icono: 'layers', ids: ['entrenador', 'partidario', 'objeto', 'estadio', 'herramienta', 'ex', 'tech', 'consistencia', 'motor'] },
  { id: 'torneos', nombre: 'Torneos', icono: 'trophy', ids: ['formato', 'marca', 'rotacion', 'meta', 'decklist', 'suizo', 'topcut', 'tcglive', 'matchup', 'mirror', 'bo3'] },
  { id: 'coleccionar', nombre: 'Coleccionar', icono: 'gem', ids: ['sir', 'ir', 'reverse', 'holo', 'fullart', 'nm', 'gradeo', 'setmaestro', 'secreta', 'binder', 'chase', 'pullrate', 'godpack', 'hit', 'bulk', 'fundas', 'sellado'] },
]
export const temaDe = (id) => TEMAS.find((t) => t.ids.includes(id)) || TEMAS[0]

export function pintarGlosario(caja) {
  const lista = [...GLOSARIO].sort((a, b) => a.termino.localeCompare(b.termino, 'es'))
  caja.innerHTML = lista.map((g) => {
    const tema = temaDe(g.id)
    const vistos = new Set([normalizeSearch(g.termino), normalizeSearch(g.en || '')])
    const otros = g.alias.filter((a) => { const k = normalizeSearch(a); if (vistos.has(k)) return false; vistos.add(k); return true })
    const relacionados = tema.ids.filter((x) => x !== g.id && POR_ID.has(x)).slice(0, 3).map((x) => POR_ID.get(x))
    return `
    <details class="glosario-termino" id="${escapeHtml(g.id)}" data-letra="${letraDe(g.termino)}" data-tema="${tema.id}">
      <summary>
        <span class="glosario-ico" aria-hidden="true">${icons[tema.icono]?.(16) || ''}</span>
        <span class="glosario-sum"><b>${escapeHtml(g.termino)}${g.en && normalizeSearch(g.en) !== normalizeSearch(g.termino) ? ` <span class="glosario-en" lang="en">${escapeHtml(g.en)}</span>` : ''}</b><span class="glosario-linea">${escapeHtml(g.def)}</span></span>
      </summary>
      <div class="glosario-cuerpo">
        <p class="glosario-def">${escapeHtml(g.def)}</p>
        ${g.ejemplo ? `<p class="glosa-ejemplo">${escapeHtml(g.ejemplo)}</p>` : ''}
        ${otros.length ? `<p class="glosario-otros">También: ${otros.map((a) => escapeHtml(a)).join(', ')}</p>` : ''}
        ${relacionados.length ? `<p class="glosario-rel">${relacionados.map((r) => `<a href="#${escapeHtml(r.id)}">${escapeHtml(r.termino)}</a>`).join('')}</p>` : ''}
      </div>
    </details>`
  }).join('')
}

// Abre el término de la dirección (#sir) o de un enlace de dentro, y lo enseña.
function abrirDeLaDireccion(lista) {
  const id = decodeURIComponent(location.hash.slice(1))
  const d = id && lista.querySelector(`details.glosario-termino[id="${CSS.escape(id)}"]`)
  if (!d) return
  d.hidden = false
  d.open = true
  requestAnimationFrame(() => d.scrollIntoView({ block: 'start' }))
}

export function pintarMandos(caja, lista, { temas, buscar }) {
  const cuenta = (id) => GLOSARIO.filter((g) => temaDe(g.id).id === id).length
  temas.innerHTML = `<button type="button" class="chip-filtro" data-tema-ver="" aria-pressed="true">Todos <b>${GLOSARIO.length}</b></button>${TEMAS.map((t) => `<button type="button" class="chip-filtro" data-tema-ver="${t.id}" aria-pressed="false">${icons[t.icono]?.(14) || ''}${escapeHtml(t.nombre)} <b>${cuenta(t.id)}</b></button>`).join('')}`
  let tema = ''
  const filtrar = () => {
    const q = normalizeSearch(buscar.value.trim())
    for (const d of lista.querySelectorAll('.glosario-termino')) {
      const g = POR_ID.get(d.id)
      const casa = (!q || normalizeSearch([g.termino, g.en, ...g.alias, g.def].join(' ')).includes(q)) && (!tema || d.dataset.tema === tema)
      d.hidden = !casa
      // Buscando, lo que casa se abre: es lo que se quería leer.
      if (q) d.open = casa
    }
    const vacio = lista.querySelector('.glosario-vacio')
    const nada = !lista.querySelector('.glosario-termino:not([hidden])')
    if (nada && !vacio) lista.insertAdjacentHTML('beforeend', '<p class="glosario-vacio">No hay ningún término así. Prueba con otra palabra o en «Todos».</p>')
    if (!nada) vacio?.remove()
  }
  temas.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tema-ver]')
    if (!b) return
    tema = b.dataset.temaVer
    for (const x of temas.querySelectorAll('[data-tema-ver]')) x.setAttribute('aria-pressed', String(x === b))
    filtrar()
  })
  buscar.addEventListener('input', filtrar)
  window.addEventListener('hashchange', () => abrirDeLaDireccion(lista))
  abrirDeLaDireccion(lista)
}

export function palabraDelDia(fecha = new Date(), lista = GLOSARIO) {
  const orden = [...lista].sort((a, b) => a.id.localeCompare(b.id))
  if (!orden.length) return null
  const dia = Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 864e5)
  return orden[dia % orden.length]
}
async function pintarHoy(caja) {
  const g = palabraDelDia()
  if (!caja || !g) return
  const { artePokemonHtml, pokemonDe } = await import('./arte-pokemon.js')
  caja.innerHTML = `<a class="glosario-hoy-caja" href="#${escapeHtml(g.id)}">
    <span class="glosario-hoy-texto">
      <span class="glosario-hoy-ceja">La palabra de hoy</span>
      <strong>${escapeHtml(g.termino)}${g.en && normalizeSearch(g.en) !== normalizeSearch(g.termino) ? ` <span class="glosario-en" lang="en">${escapeHtml(g.en)}</span>` : ''}</strong>
      <span class="glosario-hoy-def">${escapeHtml(g.def)}${g.ejemplo ? ` <i>«${escapeHtml(g.ejemplo)}»</i>` : ''}</span>
    </span>
    <span class="glosario-hoy-carta" aria-hidden="true">${artePokemonHtml(pokemonDe(g.id), 'glosario-hoy-arte')}</span>
  </a>`
}

if (typeof document !== 'undefined' && document.getElementById('glosarioLista')) {
  const lista = document.getElementById('glosarioLista')
  pintarGlosario(lista)
  const poner = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = String(n) }
  poner('glosarioNTerminos', GLOSARIO.length)
  poner('glosarioNLetras', TEMAS.length)
  void pintarHoy(document.getElementById('glosarioHoy')).catch(() => {})
  if (document.getElementById('glosarioTemas')) pintarMandos(document.getElementById('glosarioMandos'), lista, { temas: document.getElementById('glosarioTemas'), buscar: document.getElementById('glosarioBuscar') })
}
