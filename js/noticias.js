import { supabase } from './supabase.js'
import { claveDeVista, pintarUltimaVista, guardarVista, tomarPartes, vistaAlDia } from './ultima-vista.js'
import { escapeHtml, getSession, getProfile } from './app.js'
import { urlParaCss } from './html.js'
import { icons } from './icons.js'
import { faltaElTipo, rutaDeArticulo, cuandoFue, fechaMaquina } from './articulos.js'
import { urlDeLogo } from './carta-ruta.js'
import { tarjetasPorGrupo as porGrupos, cuentasDeNoticias, grupoSemanaOAntes, POR_PAGINA, paginaDeDireccion, paginasDe } from './noticias-grupos.js'
import { paginacionHtml } from './paginacion.js'
import { ponerHtml } from './pintar-sin-tirar.js'

const enlaceDeNoticia = (slug) => rutaDeArticulo('news', slug)

// Por semanas (1152, D1): `js/noticias-grupos.js`.
const tarjetasPorGrupo = (lista, anterior) => porGrupos(lista, anterior, tarjetaHtml, new Date(), grupoSemanaOAntes)

let setsConLogo = []
async function cargarSetsConLogo() {
  const desde = new Date(Date.now() - 2 * 365 * 864e5).toISOString().slice(0, 10)
  const { data } = await supabase
    .from('tcg_sets')
    .select('id, name, market, logo_tcggo, logo_path')
    .eq('market', 'WEST')
    .gte('release_date', desde)
  setsConLogo = (data || [])
    .map((s) => ({ nombre: String(s.name || '').toLowerCase(), logo: s.logo_tcggo || urlDeLogo(s.logo_path, s.market) }))
    .filter((s) => s.nombre.length >= 4 && s.logo)
    .sort((a, b) => b.nombre.length - a.nombre.length)
}
export function setDeTitulo(titulo, sets = setsConLogo) {
  const t = String(titulo || '').toLowerCase()
  return sets.find((s) => t.includes(s.nombre)) || null
}

function portadaHtml(n, tamano) {
  const set = n.cover_image ? null : setDeTitulo(n.title)
  if (set) {
    return `<div class="noticia-portada noticia-portada-${tamano} noticia-portada-vacia noticia-portada-set"><img src="${escapeHtml(set.logo)}" alt="" width="240" height="120" loading="lazy" onerror="this.remove()"></div>`
  }
  if (n.cover_image) {
    return `<div class="noticia-portada noticia-portada-${tamano}" style="background-image:url('${urlParaCss(n.cover_image)}')" role="presentation"></div>`
  }
  return `<div class="noticia-portada noticia-portada-${tamano} noticia-portada-vacia">${icons.newspaper(38)}</div>`
}

function tarjetaHtml(n, g) {
  const fila = g && g.clave !== 's0'
  return `<a class="noticia-tarjeta${fila ? ' noticia-fila' : ''}" href="${enlaceDeNoticia(n.slug)}">
    ${portadaHtml(n, 'chica')}
    <div class="noticia-cuerpo">
      <time class="noticia-fecha" datetime="${fechaMaquina(n.published_at)}">${escapeHtml(cuandoFue(n.published_at))}</time>
      <h3>${escapeHtml(n.title)}</h3>
      <p>${escapeHtml(n.description || '')}</p>
    </div>
  </a>`
}

function titularHtml(n) {
  return `<a class="noticia-titular" href="${enlaceDeNoticia(n.slug)}">
    ${portadaHtml(n, 'grande')}
    <div class="noticia-cuerpo">
      <span class="noticia-ultima">Lo último</span>
      <time class="noticia-fecha" datetime="${fechaMaquina(n.published_at)}">${escapeHtml(cuandoFue(n.published_at))}</time>
      <h2>${escapeHtml(n.title)}</h2>
      <p>${escapeHtml(n.description || '')}</p>
    </div>
  </a>`
}

let temaElegido = null
async function pedir(pagina) {
  let q = supabase
    .from('guides')
    .select('id, slug, title, description, cover_image, published_at', { count: 'exact' })
    .eq('kind', 'news')
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1)
  if (temaElegido) q = q.eq('category_id', temaElegido)
  const { data, error, count } = await q
  if (faltaElTipo(error)) {
    console.warn('[noticias] Falta la columna `kind`. Ejecuta supabase-migration-noticias.sql en Supabase.')
    return { noticias: [], total: 0, error: null }
  }
  if (error) return { noticias: [], total: 0, error }
  const noticias = (data || []).slice(0, POR_PAGINA)
  return { noticias, total: Number.isFinite(count) ? count : noticias.length, error: null }
}

async function pintarBotonEscribir() {
  const caja = document.getElementById('noticiasEscribir')
  if (!caja) return
  const sesion = await getSession()
  if (!sesion) return
  const perfil = await getProfile(sesion.user.id)
  if (!perfil?.is_admin && !perfil?.is_news_writer) return
  const editor = perfil.is_admin ? '/admin/editor-guia.html' : '/editor-guia.html'
  caja.innerHTML = `<a class="btn-primary" href="${editor}?tipo=noticia">${icons.edit(15)} Escribir noticia</a>`
}

export function chipsDeTemas(filas, elegido = null) {
  const porTema = new Map()
  for (const f of filas || []) {
    if (!f?.category_id) continue
    const t = porTema.get(f.category_id) || { id: f.category_id, nombre: f.categories?.name || 'Otras', n: 0 }
    t.n++
    porTema.set(f.category_id, t)
  }
  if (porTema.size < 2) return ''
  const temas = [...porTema.values()].sort((a, b) => b.n - a.n)
  const chip = (id, nombre, n) => `<button type="button" class="chip-filtro noticias-tema" data-tema="${escapeHtml(id || '')}" aria-pressed="${(elegido || '') === (id || '')}">${escapeHtml(nombre)}${n != null ? ` <span class="noticias-tema-n">${n}</span>` : ''}</button>`
  return chip('', 'Todas', (filas || []).length) + temas.map((t) => chip(t.id, t.nombre, t.n)).join('')
}
async function pintarTemas() {
  const caja = document.getElementById('noticiasTemas')
  if (!caja) return
  const { data, error } = await supabase.from('guides').select('category_id, categories(name)').eq('kind', 'news').not('published_at', 'is', null).limit(1000)
  if (error) return
  const html = chipsDeTemas(data, temaElegido)
  caja.innerHTML = html
  caja.hidden = !html
  const cabecera = document.querySelector('.noticias-cabecera')
  if (html && cabecera && !document.documentElement.classList.contains('con-barra-movil') && caja.parentElement !== cabecera) {
    cabecera.insertBefore(caja, document.getElementById('noticiasEscribir'))
  }
  if (caja.dataset.enganchado) return
  caja.dataset.enganchado = '1'
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tema]')
    if (!b) return
    temaElegido = b.dataset.tema || null
    for (const x of caja.querySelectorAll('[data-tema]')) x.setAttribute('aria-pressed', String(x === b))
    // Otro tema empieza en su primera página.
    if (pagina !== 1) return irAPagina(1)
    pintarNoticias({ sinCache: true })
  })
}

let pagina = paginaDeDireccion(location.search)
export async function pintarNoticias({ sinCache = false } = {}) {
  const titular = document.getElementById('noticiaTitular')
  const rejilla = document.getElementById('noticiasRejilla')
  const masCaja = document.getElementById('noticiasMasCaja')
  if (!rejilla) return

  const clave = claveDeVista(`noticias${temaElegido ? `-${temaElegido}` : ''}${pagina > 1 ? `-p${pagina}` : ''}`)
  if (!sinCache && pintarUltimaVista(clave)) rejilla.removeAttribute('aria-hidden')
  let [{ noticias, total, error }] = await Promise.all([pedir(pagina), cargarSetsConLogo().catch(() => {})])
  // Una página que ya no existe (se publicó menos, o un enlace viejo): la última.
  if (!error && !noticias.length && pagina > 1 && total) {
    pagina = paginasDe(total)
    ;({ noticias, total, error } = await pedir(pagina))
  }
  vistaAlDia()
  if (error) {
    rejilla.innerHTML = `<p class="empty-state">No se han podido cargar las noticias. Vuelve a intentarlo en un momento.</p>`
    return
  }
  if (noticias.length === 0) {
    titular.innerHTML = `<p class="empty-state">Todavía no hay noticias publicadas. Vuelve pronto.</p>`
    masCaja.innerHTML = ''
    for (const id of ['noticiasNSemana', 'noticiasNMes']) { const el = document.getElementById(id); if (el) el.textContent = '0' }
    rejilla.innerHTML = ''
    rejilla.removeAttribute('aria-hidden')
    guardarVista(clave, tomarPartes(['noticiaTitular', 'noticiasRejilla']))
    return
  }

  // En la primera, la última en grande; en las demás, todo en filas.
  const [primera, ...resto] = pagina === 1 ? noticias : [null, ...noticias]
  ponerHtml(titular, primera ? titularHtml(primera) : '')
  if (pagina === 1) {
    const cuentas = cuentasDeNoticias(noticias, total > noticias.length)
    for (const [id, n] of [['noticiasNSemana', cuentas.semana], ['noticiasNMes', cuentas.mes]]) {
      const el = document.getElementById(id)
      if (el) el.textContent = n
    }
  }
  ponerHtml(rejilla, tarjetasPorGrupo(resto, null).html)
  rejilla.removeAttribute('aria-hidden')
  guardarVista(clave, tomarPartes(['noticiaTitular', 'noticiasRejilla']))
  masCaja.innerHTML = paginacionHtml(pagina, paginasDe(total))
  if (!masCaja.dataset.enganchado) {
    masCaja.dataset.enganchado = '1'
    masCaja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pagina]')
      if (!b) return
      irAPagina(Number(b.dataset.pagina))
    })
  }
}

// Cambiar de página pone `?p=` en la dirección (sin recargar) y sube arriba.
function irAPagina(n) {
  pagina = Math.max(1, n)
  const url = new URL(location.href)
  if (pagina > 1) url.searchParams.set('p', String(pagina))
  else url.searchParams.delete('p')
  history.pushState(null, '', url)
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  void pintarNoticias({ sinCache: true })
}
window.addEventListener('popstate', () => {
  pagina = paginaDeDireccion(location.search)
  void pintarNoticias({ sinCache: true })
})

pintarNoticias()
pintarTemas()
pintarBotonEscribir()
