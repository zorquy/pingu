import { supabase } from './supabase.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'
import { escapeHtml, getInitial, getSession, profileUrl, avatarStyle } from './app.js'
import { guideHasReference } from './guia-contenido.js'
import { decorateGuideCards, wireGuideCardClicks } from './guide-card.js'
import { calculateLevel, levelBadgeHtml } from './gamification.js'
import { icons } from './icons.js'
import { contentIconHtml } from './content-icon.js'
import { plegarTexto, contienePlegado } from './texto.js'
import { initPeticiones } from './peticiones.js'
import { rachaVisible } from './racha-visible.js'
import { tiendasDePruebas } from './tiendas-fantasma.js'
import { sinFantasmas } from './tiendas-puro.js'
import { paginacionHtml } from './paginacion.js'

let allUsers = []
// Si hay algo escrito en el buscador (la dirección no se toca mientras).
let buscando = false
let paginaAntesDeBuscar = 1
let allCommunityGuides = []
let communityGuidesPage = 1

const COMMUNITY_GUIDES_PAGE_SIZE = 12

function userCardHtml(p) {
  const name = p.display_name || p.username || 'Usuario'
  const hizo = loQueHace(p)
  return `
    <div class="com-persona" data-user-id="${escapeHtml(p.id || '')}">
      <span class="com-persona-franja" style="${avatarStyle(p)}" aria-hidden="true"></span>
      <a class="com-persona-cara" href="${profileUrl(p)}" style="${avatarStyle(p)}" aria-label="${escapeHtml(name)}" data-en-linea="${escapeHtml(p.id || '')}">${p.avatar_url ? '' : getInitial(name)}</a>
      <div class="com-persona-cuerpo">
        <a class="com-persona-nombre" href="${profileUrl(p)}"${atributosDeRango(p)}>${escapeHtml(name)}</a>
        ${levelBadgeHtml(calculateLevel(p.total_xp), 11)}
        <span class="com-persona-hizo">${escapeHtml(hizo)}</span>
      </div>
      ${
        p.racha > 0
          ? `<span class="com-persona-racha" title="${p.racha} días seguidos">${icons.flame(12)} ${p.racha}</span>`
          : ''
      }
    </div>`
}

export function loQueHace(p, hoy = new Date().toISOString().slice(0, 10)) {
  if (p.teDa > 0) return `Tiene ${p.teDa} ${p.teDa === 1 ? 'carta que buscas' : 'cartas que buscas'}`
  if (p.approvedGuidesCount > 0) return p.approvedGuidesCount === 1 ? 'Ha escrito una guía' : `Ha escrito ${p.approvedGuidesCount} guías`
  if (p.racha >= 7) return `Lleva ${p.racha} días seguidos`
  if (p.mensajes > 0) return `${p.mensajes} ${p.mensajes === 1 ? 'mensaje' : 'mensajes'} en el foro`
  if (p.last_active_date === hoy && !p.hide_activity) return 'Hoy por aquí'
  return 'Acaba de llegar'
}

async function ponerLoQueTeDan(lista) {
  const sesion = await getSession().catch(() => null)
  if (!sesion) return false
  const { quienTiene } = await import('./mi-coleccion/cambios.js')
  const filas = await quienTiene().catch(() => [])
  const porPersona = new Map()
  for (const f of filas) {
    if (!f?.user_id || f.user_id === sesion.user.id) continue
    if (!porPersona.has(f.user_id)) porPersona.set(f.user_id, new Set())
    porPersona.get(f.user_id).add(f.card_id)
  }
  if (!porPersona.size) return false
  for (const p of lista) p.teDa = porPersona.get(p.id)?.size || 0
  return true
}

const GENTE_POR_PAGINA = 12
let paginaGente = paginaDeLaDireccion()

function paginaDeLaDireccion() {
  try { return Math.max(1, Number(new URLSearchParams(location.search).get('p')) || 1) } catch { return 1 }
}

function apuntarPagina(n) {
  try {
    const url = new URL(location.href)
    if (n > 1) url.searchParams.set('p', String(n))
    else url.searchParams.delete('p')
    history.replaceState(history.state, '', url)
  } catch {}
}

let listaGente = []
function render(list, pagina = paginaGente) {
  listaGente = list
  const grid = document.getElementById('userDirectoryGrid')
  const empty = document.getElementById('userDirectoryEmpty')
  const pie = document.getElementById('userDirectoryPie')
  const arriba = document.getElementById('userDirectoryArriba')
  if (pie) pie.innerHTML = ''
  if (arriba) arriba.innerHTML = ''
  if (list.length === 0) {
    grid.innerHTML = ''
    empty.innerHTML = `<p class="empty-state">No hay usuarios que coincidan con tu búsqueda.</p>`
    return
  }
  empty.innerHTML = ''

  const total = Math.ceil(list.length / GENTE_POR_PAGINA)
  paginaGente = Math.min(Math.max(1, pagina), total)
  if (!buscando) apuntarPagina(paginaGente)
  const desde = (paginaGente - 1) * GENTE_POR_PAGINA
  grid.innerHTML = list.slice(desde, desde + GENTE_POR_PAGINA).map(userCardHtml).join('')
  // El punto verde de quien está en línea (1140).
  import('./en-linea.js').then((m) => m.marcarEnLinea(grid)).catch(() => {})
  import('./gente-vitrinas.js').then(({ pintarVitrinasDeGente }) => pintarVitrinasDeGente(grid)).catch(() => {})

  if (pie) pie.innerHTML = paginacionHtml(paginaGente, total)
  if (arriba) arriba.innerHTML = paginacionHtml(paginaGente, total, { arriba: true })
}

// Un oyente por caja, una vez: el paginador se repinta entero en cada página.
function engancharPaginas() {
  for (const id of ['userDirectoryArriba', 'userDirectoryPie']) {
    const caja = document.getElementById(id)
    if (!caja || caja.dataset.enganchado) continue
    caja.dataset.enganchado = '1'
    caja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pagina]')
      if (!b) return
      render(listaGente, Number(b.dataset.pagina))
      // Desde el de abajo, la página nueva empieza arriba de la lista.
      const ancla = document.getElementById('userDirectoryArriba') || document.getElementById('userDirectoryGrid')
      if (ancla && ancla.getBoundingClientRect().top < 0) ancla.scrollIntoView({ block: 'start', behavior: 'smooth' })
    })
  }
}

async function cargarCifras() {
  const poner = (id, n) => {
    const e = document.getElementById(id)
    if (e && n != null) e.textContent = new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(n)
  }
  const ayer = new Date(Date.now() - 86400e3).toISOString().slice(0, 10)
  const cuenta = async (f) => {
    try {
      const { count, error } = await f()
      return error ? null : count
    } catch {
      return null
    }
  }
  const [miembros, guias, rachas] = await Promise.all([
    cuenta(() => supabase.from('user_profiles').select('id', { count: 'exact', head: true })),
    cuenta(() =>
      supabase.from('guides').select('id', { count: 'exact', head: true }).eq('kind', 'guide').not('author_id', 'is', null).not('published_at', 'is', null)
    ),
    cuenta(() =>
      supabase.from('user_profiles').select('id', { count: 'exact', head: true }).gte('current_streak', 2).gte('last_active_date', ayer)
    ),
  ])
  poner('cifraMiembros', miembros)
  poner('cifraGuias', guias)
  poner('cifraRachas', rachas)
  const chip = document.getElementById('chipGente')
  if (chip && miembros != null) chip.textContent = new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(miembros)
}

async function cargarPodio(perfiles) {
  const hueco = document.getElementById('comPodio')
  if (!hueco || !perfiles?.length) return
  try {
    const hoy = new Date()
    const mes = `${hoy.getUTCFullYear()}-${String(hoy.getUTCMonth() + 1).padStart(2, '0')}-01`
    const { data: fotos, error } = await supabase.from('xp_mes').select('user_id, xp_inicio').eq('mes', mes).limit(2000)
    if (error || !fotos?.length) return
    const inicio = Object.fromEntries(fotos.map((f) => [f.user_id, f.xp_inicio || 0]))
    const tres = perfiles
      .map((p) => ({ p, ganado: Math.max(0, (p.total_xp || 0) - (inicio[p.id] ?? 0)) }))
      .filter((f) => f.ganado > 0)
      .sort((a, b) => b.ganado - a.ganado)
      .slice(0, 3)
    if (!tres.length) return

    const mesLargo = hoy.toLocaleDateString('es-ES', { month: 'long' })
    const nombreDe = (p) => p.display_name || p.username || 'Usuario'
    const puesto = ({ p, ganado }, i) => `<a class="banda-s-puesto banda-s-puesto-${i + 1}" href="${profileUrl(p)}" title="${escapeHtml(`${nombreDe(p)}: +${new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(ganado)} XP en ${mesLargo}`)}">
        <span class="banda-s-puesto-cara" style="${avatarStyle(p)}">${p.avatar_url ? '' : getInitial(nombreDe(p))}</span>
        <span class="banda-s-puesto-nombre">${escapeHtml(nombreDe(p))}</span>
        <span class="banda-s-puesto-xp">+${new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(ganado)} XP</span>
        <span class="banda-s-peana">${i + 1}</span>
      </a>`
    // El orden de un podio: el segundo, el primero y el tercero.
    const orden = [1, 0, 2].filter((i) => tres[i])
    hueco.innerHTML = `<div class="banda-s-podio" role="list" aria-label="El top de ${escapeHtml(mesLargo)}">${orden.map((i) => `<span role="listitem">${puesto(tres[i], i)}</span>`).join('')}</div>`
  } catch {
    // El podio es un extra. Si falla, la lista de gente sale igual.
  }
}

// ── Quién anda por aquí hoy, y lo último que ha pasado ──
async function cargarLateral(perfiles) {
  const hoy = new Date().toISOString().slice(0, 10)
  // Quien esconde su actividad no sale ni cuenta (1306), como en el foro.
  const activos = (perfiles || []).filter((p) => p.last_active_date === hoy && !p.hide_activity)
  const total = await supabase
    .from('user_profiles')
    .select('id', { count: 'exact', head: true })
    .eq('last_active_date', hoy)
    .or('hide_activity.is.null,hide_activity.eq.false')
    .then(({ count, error }) => (error || count == null ? activos.length : count))
    .catch(() => activos.length)
  const vivo = document.getElementById('cifraHoy')
  if (vivo) vivo.textContent = new Intl.NumberFormat('es-ES', { useGrouping: 'always' }).format(Math.max(total, activos.length))
  const caja = document.getElementById('comHoy')
  if (caja && (activos.length || total)) {
    const CARAS = 7
    caja.innerHTML = `
      <h3>Por aquí hoy · ${Math.max(total, activos.length)}</h3>
      <div class="com-monton">
        ${activos
          .slice(0, CARAS)
          .map(
            (p) => `<a class="com-monton-cara" href="${profileUrl(p)}" style="${avatarStyle(p)}" title="${escapeHtml(
              p.display_name || p.username || 'Usuario'
            )}">${p.avatar_url ? '' : getInitial(p.display_name || p.username || '?')}</a>`
          )
          .join('')}
        ${Math.max(total, activos.length) > CARAS ? `<span class="com-monton-cara com-monton-mas">+${Math.max(total, activos.length) - CARAS}</span>` : ''}
      </div>
      <a class="btn-secondary com-boton-ancho" href="/foro">Preséntate en el foro</a>`
    caja.classList.remove('hidden')
  }

  // Con el molde de la portada (845): lo mismo que la pestaña Actividad.
  const ultimo = document.getElementById('comUltimo')
  if (!ultimo) return
  try {
    const { montarUltimo } = await import('./comunidad-sucesos.js')
    await montarUltimo(ultimo, 5)
  } catch {
    ultimo.innerHTML = '<p class="subtext" style="margin:0">No hemos podido cargar la actividad.</p>'
  }
}

async function todaLaGente() {
  const TROZO = 1000
  const todos = []
  for (let desde = 0; desde < 20000; desde += TROZO) {
    const { data, error } = await supabase
      .from('user_profiles')
      .select(`id, username, display_name, level, total_xp, avatar_url, banner_color, current_streak, last_active_date, hide_activity, ${COLUMNAS_RANGO}`)
      .order('total_xp', { ascending: false })
      .order('id', { ascending: true })
      .range(desde, desde + TROZO - 1)
    if (error) return todos.length ? { data: todos } : { data: null, error }
    todos.push(...(data || []))
    if (!data || data.length < TROZO) break
  }
  return { data: todos }
}

async function loadUsers() {
  engancharPaginas()
  const [{ data }, { data: approvedGuides }, { data: mensajes }, fantasmas] = await Promise.all([
    todaLaGente(),
    supabase.from('guides').select('author_id').eq('review_status', 'approved').eq('kind', 'guide').not('author_id', 'is', null),
    supabase.from('forum_posts').select('author_id').not('author_id', 'is', null).limit(20000),
    // La tienda de pruebas no sale en Gente (1245).
    tiendasDePruebas(),
  ])

  const porAutor = (filas) =>
    (Array.isArray(filas) ? filas : []).reduce((acc, f) => {
      acc[f.author_id] = (acc[f.author_id] || 0) + 1
      return acc
    }, {})
  const guiasPorAutor = porAutor(approvedGuides)
  const mensajesPorAutor = porAutor(mensajes)

  allUsers = sinFantasmas(data, fantasmas).map((p, i) => ({
    ...p,
    rank: i + 1,
    approvedGuidesCount: guiasPorAutor[p.id] || 0,
    mensajes: mensajesPorAutor[p.id] || 0,
    racha: rachaVisible(p),
  }))
  render(allUsers)
  ponerLoQueTeDan(allUsers).then((hay) => { if (hay && !buscando) render(allUsers) }).catch(() => {})
  cargarPodio(allUsers)
  cargarLateral(allUsers)

  document.getElementById('userSearchInput').addEventListener('input', (e) => {
    const q = plegarTexto(e.target.value.trim())
    const antes = buscando
    buscando = Boolean(q)
    if (buscando && !antes) paginaAntesDeBuscar = paginaGente
    if (!q) {
      render(allUsers, paginaAntesDeBuscar)
      return
    }
    render(allUsers.filter((p) => contienePlegado(p.display_name, q) || contienePlegado(p.username, q)), 1)
  })
}

function renderCommunityGuideRowHtml(guide) {
  return `
  <div class="community-guide-row" data-guide-id="${guide.id}" data-slug="${escapeHtml(guide.slug || '')}" data-has-guide="${guideHasReference(guide) ? '1' : ''}" tabindex="0" role="link">
    <div class="community-guide-row-icon">${contentIconHtml(guide.cover_emoji, 20, 'bookOpen')}</div>
    <div class="community-guide-row-info">
      <h3>${escapeHtml(guide.title)}<span class="badge community-guide-row-badge badge-pro">Pendiente</span></h3>
      <p>${guide.authorName ? `De ${escapeHtml(guide.authorName)} — ` : ''}${escapeHtml(guide.description || '')}</p>
    </div>
    <div class="community-guide-row-meta">
      <span data-card-rating></span>
      <span>${guide.estimated_mins || 5} min</span>
    </div>
  </div>`
}

function renderCommunityGuides(list, session, page = 1) {
  const grid = document.getElementById('communityGuidesGrid')
  const empty = document.getElementById('communityGuidesEmpty')
  const paginationEl = document.getElementById('communityGuidesPagination')
  if (list.length === 0) {
    grid.innerHTML = ''
    paginationEl.innerHTML = ''
    empty.innerHTML = `<p class="empty-state">Todavía no hay guías de la comunidad que coincidan con tu búsqueda.</p>`
    return
  }
  empty.innerHTML = ''

  const totalPages = Math.max(1, Math.ceil(list.length / COMMUNITY_GUIDES_PAGE_SIZE))
  communityGuidesPage = Math.min(Math.max(1, page), totalPages)
  const from = (communityGuidesPage - 1) * COMMUNITY_GUIDES_PAGE_SIZE
  const pageItems = list.slice(from, from + COMMUNITY_GUIDES_PAGE_SIZE)

  grid.innerHTML = pageItems.map(renderCommunityGuideRowHtml).join('')

  grid.querySelectorAll('[data-guide-id]').forEach((card) => {
  })
  wireGuideCardClicks(grid)
  decorateGuideCards(grid, session)

  paginationEl.innerHTML =
    totalPages > 1
      ? `<div class="forum-pagination">
        <button class="btn-outline" id="communityGuidesPrevPage" ${communityGuidesPage <= 1 ? 'disabled' : ''}>← Anterior</button>
        <span>Página ${communityGuidesPage} de ${totalPages}</span>
        <button class="btn-outline" id="communityGuidesNextPage" ${communityGuidesPage >= totalPages ? 'disabled' : ''}>Siguiente →</button>
      </div>`
      : ''
  paginationEl.querySelector('#communityGuidesPrevPage')?.addEventListener('click', () => renderCommunityGuides(list, session, communityGuidesPage - 1))
  paginationEl.querySelector('#communityGuidesNextPage')?.addEventListener('click', () => renderCommunityGuides(list, session, communityGuidesPage + 1))
}

async function loadCommunityGuides(session) {
  const { data: guides } = await supabase
    .from('guides')
    .select('*, categories(name)')
    .not('author_id', 'is', null)
    .eq('review_status', 'pending')
    .order('submitted_at', { ascending: true })

  const list = guides || []
  const authorIds = [...new Set(list.map((g) => g.author_id))]
  let authorsById = {}
  if (authorIds.length > 0) {
    const { data: authors } = await supabase.from('user_profiles').select('id, display_name, username').in('id', authorIds)
    authorsById = Object.fromEntries((authors || []).map((a) => [a.id, a]))
  }

  allCommunityGuides = list.map((g) => {
    const author = authorsById[g.author_id]
    return { ...g, authorName: author?.display_name || author?.username || 'un colaborador' }
  })
  renderCommunityGuides(allCommunityGuides, session)
  const chipG = document.getElementById('chipGuias')
  if (chipG) chipG.textContent = String(allCommunityGuides.length)

  document.getElementById('communityGuideSearchInput').addEventListener('input', (e) => {
    const q = plegarTexto(e.target.value.trim())
    if (!q) {
      renderCommunityGuides(allCommunityGuides, session, 1)
      return
    }
    renderCommunityGuides(
      allCommunityGuides.filter(
        (g) => contienePlegado(g.title, q) || contienePlegado(g.description, q) || contienePlegado(g.authorName, q)
      ),
      session,
      1
    )
  })
}

function abrirPestana(nombre, { recordar = true } = {}) {
  const btn = document.querySelector(`#communityTabs [data-ctab="${nombre}"]`)
  if (!btn) return false

  document.getElementById('communityTabs').querySelectorAll('[data-ctab]').forEach((b) => b.classList.remove('active'))
  document.querySelectorAll('.tab-panel[id^="ctab-"]').forEach((p) => p.classList.remove('active'))
  btn.classList.add('active')
  document.getElementById(`ctab-${nombre}`).classList.add('active')
  colocarLupa(nombre)

  if (recordar) history.replaceState(null, '', `#${nombre}`)

  if (nombre === 'activity') cargarActividad()
  if (nombre === 'peticiones') cargarPeticiones()
  return true
}

const pantallaAncha = typeof matchMedia === 'function' ? matchMedia('(min-width: 901px)') : { matches: false, addEventListener() {} }
function colocarLupa(nombre = document.querySelector('#communityTabs .active')?.dataset.ctab || 'users') {
  const campo = document.getElementById('userSearchInput')
  const caja = campo?.closest('.search-input-wrap')
  const chips = document.getElementById('communityTabs')
  const panel = document.getElementById('ctab-users')
  if (!caja || !chips || !panel) return
  if (pantallaAncha.matches) {
    if (caja.parentElement !== chips) chips.append(caja)
    caja.hidden = nombre !== 'users'
  } else {
    if (caja.parentElement !== panel) panel.insertBefore(caja, document.getElementById('userDirectoryEmpty'))
    caja.hidden = false
  }
}
pantallaAncha.addEventListener?.('change', () => colocarLupa())

function wireTabs() {
  colocarLupa()
  document.querySelector('[data-ir-peticiones]')?.addEventListener('click', (e) => {
    e.preventDefault()
    abrirPestana('peticiones')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })
  document.getElementById('communityTabs')?.querySelectorAll('[data-ctab]').forEach((btn) => {
    btn.addEventListener('click', () => abrirPestana(btn.dataset.ctab))
  })
  // Volver atrás/adelante también cambia de pestaña.
  window.addEventListener('hashchange', () => {
    const nombre = window.location.hash.replace('#', '')
    if (nombre) abrirPestana(nombre, { recordar: false })
  })
}

let peticionesCargadas = false
async function cargarPeticiones() {
  if (peticionesCargadas) return
  peticionesCargadas = true
  initPeticiones(document.getElementById('peticionesPanel'), await getSession())
}

let actividadCargada = false

async function init() {
  wireTabs()
  const pedida = window.location.hash.replace('#', '')
  if (pedida) abrirPestana(pedida, { recordar: false })
  const session = await getSession()
  await Promise.all([cargarCifras(), loadUsers(), loadCommunityGuides(session)])
}

init()

async function cargarActividad() {
  if (actividadCargada) return
  actividadCargada = true
  const cont = document.getElementById('activityFeed')
  cont.innerHTML = `<div class="skeleton" style="height: 90px;"></div>`
  // Lo mismo que la portada y más (845): filtros por tipo y «Ver más».
  try {
    const { montarActividad } = await import('./comunidad-sucesos.js')
    await montarActividad(cont)
  } catch {
    actividadCargada = false
    cont.innerHTML = `<p class="empty-state">No hemos podido cargar la actividad. Vuelve a intentarlo.</p>`
  }
}
