// Comunidad → Creadores (tanda 1557, PINGU eligió lo recomendado de «Perfil y
// Creadores»): el creador de la semana, lo último que han hecho con PokeDoc
// (sus posts, guías y noticias) y todos, con sus temas y su perfil. Un creador
// es un usuario con la marca (`is_creator`, migración 1556): no hay otra ficha.
import { supabase } from './supabase.js'
import { escapeHtml, urlParaCss } from './html.js'
import { icons } from './icons.js'
import { avatarStyle, getInitial, getSession, profileUrl } from './app.js'
import { rutaDeArticulo, cuandoFue } from './articulos.js'
import { checkHtml, redesHtml, redDeEnlace, TEMAS, nombreDeTema } from './perfil-redes.js'

const caja = document.getElementById('creadores')
const nombre = (p) => p?.display_name || p?.username || 'Alguien'
const COLUMNAS = 'id, username, display_name, avatar_url, banner_url, banner_color, bio, creador_temas, red_instagram, red_x, red_tiktok, red_youtube'

// La semana del año (lunes a domingo): cambia el creador de la semana sin
// guardar nada, el mismo para todos.
export function semanaDelAnio(fecha = new Date()) {
  const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()))
  const dia = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dia)
  const inicio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d - inicio) / 864e5 + 1) / 7)
}
export function deLaSemana(creadores, cosas, fecha = new Date()) {
  const conAlgo = creadores.filter((c) => cosas.some((x) => x.autor === c.id)).sort((a, b) => String(a.username).localeCompare(String(b.username)))
  if (!conAlgo.length) return null
  return conAlgo[semanaDelAnio(fecha) % conAlgo.length]
}

async function datos() {
  const { data, error } = await supabase.from('user_profiles').select(`${COLUMNAS}, is_banned`).eq('is_creator', true)
  if (error) return { gente: null, cosas: [] }
  const gente = (data || []).filter((p) => !p.is_banned)
  const ids = (gente || []).map((p) => p.id)
  if (!ids.length) return { gente: [], cosas: [] }
  const [posts, articulos] = await Promise.all([
    supabase.from('creador_posts').select('id, user_id, enlace, titulo, portada, publicado_el').in('user_id', ids).order('publicado_el', { ascending: false }).limit(60).then((r) => r.data || [], () => []),
    supabase.from('guides').select('slug, title, kind, cover_image, published_at, author_id').in('author_id', ids).eq('review_status', 'approved').order('published_at', { ascending: false }).limit(60).then((r) => r.data || [], () => []),
  ])
  const cosas = [
    ...posts.map((p) => ({ tipo: 'post', autor: p.user_id, titulo: p.titulo, href: p.enlace, portada: p.portada, fecha: p.publicado_el, red: redDeEnlace(p.enlace) })),
    ...articulos.map((g) => ({ tipo: g.kind === 'news' ? 'noticia' : 'guia', autor: g.author_id, titulo: g.title, href: rutaDeArticulo(g.kind, g.slug), portada: g.cover_image, fecha: g.published_at })),
  ].sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
  return { gente, cosas }
}

const chapa = (c) => (c.tipo === 'post' ? c.red || 'Post' : c.tipo === 'noticia' ? 'Noticia' : 'Guía')

function portadaHtml(c, clase = 'cr-post') {
  const fuera = c.tipo === 'post'
  const foto = c.portada ? `<img src="${escapeHtml(c.portada)}" alt="" loading="lazy">` : `<span class="cr-post-sin" aria-hidden="true">${(c.tipo === 'post' ? icons.link : c.tipo === 'noticia' ? icons.newspaper : icons.bookOpen)(28)}</span>`
  return `<a class="${clase}" href="${escapeHtml(c.href)}"${fuera ? ' target="_blank" rel="noopener"' : ''} data-tipo="${c.tipo}">
    ${foto}<span class="cr-post-t"><span class="cr-chapa" data-chapa="${c.tipo}">${escapeHtml(chapa(c))}</span><b>${escapeHtml(c.titulo)}</b></span>
  </a>`
}

function avatarHtml(p, tam = 52) {
  return `<span class="cr-avatar" style="width:${tam}px;height:${tam}px;${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</span>`
}

function bannerEstilo(p) {
  const foto = p.banner_url ? urlParaCss(p.banner_url) : ''
  return foto ? `background-image:url(${foto})` : ''
}

function destacadoHtml(p, suyas) {
  return `<section class="cr-destacado" aria-label="Creador de la semana">
    <div class="cr-dest-ban" style="${bannerEstilo(p)}"><span class="cr-dest-lab">Creador de la semana</span></div>
    <div class="cr-dest-cuerpo">
      <a class="cr-dest-quien" href="${escapeHtml(profileUrl(p))}">${avatarHtml(p, 72)}<span><b class="cr-nombre">${escapeHtml(nombre(p))}${checkHtml()}</b><small>@${escapeHtml(p.username || '')}</small></span></a>
      ${p.bio ? `<p class="cr-bio">${escapeHtml(p.bio)}</p>` : ''}
      <div class="cr-redes">${redesHtml(p)}</div>
    </div>
    <div class="cr-dest-posts">${suyas.slice(0, 3).map((c) => portadaHtml(c)).join('')}</div>
  </section>`
}

function tarjetaHtml(p, suyas, siguiendo) {
  const temas = (p.creador_temas || []).map(nombreDeTema).filter(Boolean)
  return `<article class="cr-tarjeta" data-temas="${escapeHtml((p.creador_temas || []).join(' '))}">
    <div class="cr-tarjeta-arriba">
      <a class="cr-tarjeta-quien" href="${escapeHtml(profileUrl(p))}">${avatarHtml(p)}<span><b class="cr-nombre">${escapeHtml(nombre(p))}${checkHtml({ tam: 12 })}</b><small>@${escapeHtml(p.username || '')}</small></span></a>
      ${siguiendo === null ? '' : `<button type="button" class="${siguiendo ? 'btn-secondary' : 'btn-primary'} cr-seguir" data-seguir="${escapeHtml(p.id)}" aria-pressed="${siguiendo}">${siguiendo ? 'Siguiendo' : 'Seguir'}</button>`}
    </div>
    ${temas.length ? `<div class="cr-temas">${temas.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    ${suyas.length ? `<div class="cr-tres">${suyas.slice(0, 3).map((c) => portadaHtml(c, 'cr-post cr-post-mini')).join('')}</div>` : '<p class="cr-aun">Todavía no ha colgado nada con PokeDoc.</p>'}
    <div class="cr-redes">${redesHtml(p, { tam: 15 })}</div>
  </article>`
}

const VEN = `<a class="cr-ven" href="/colabora"><span class="cr-ven-ico" aria-hidden="true">${icons.sparkles(22)}</span><span><b>¿Haces contenido de cartas?</b><small>Escríbenos y te contamos cómo aparecer aquí.</small></span>${icons.chevronRight(18)}</a>`

async function pintar() {
  if (!caja) return
  const [{ gente, cosas }, sesion] = await Promise.all([datos(), getSession().catch(() => null)])
  if (gente === null || !gente.length) {
    caja.innerHTML = `<p class="empty-state cr-vacio">${gente === null ? 'No hemos podido traer a los creadores. Prueba otra vez en un momento.' : 'Muy pronto, las primeras cuentas de cartas que colaboran con PokeDoc.'}</p>${VEN}`
    return
  }
  const yo = sesion?.user?.id || null
  let sigo = new Set()
  if (yo) {
    const { data } = await supabase.from('user_follows').select('following_id').eq('follower_id', yo).in('following_id', gente.map((p) => p.id))
    sigo = new Set((data || []).map((f) => f.following_id))
  }
  const deQuien = (id) => cosas.filter((c) => c.autor === id)
  const semana = deLaSemana(gente, cosas)
  const temasConGente = TEMAS.filter((t) => gente.some((p) => (p.creador_temas || []).includes(t.id)))
  const porId = new Map(gente.map((p) => [p.id, p]))
  const orden = [...gente].sort((a, b) => deQuien(b.id).length - deQuien(a.id).length || nombre(a).localeCompare(nombre(b)))
  caja.innerHTML = `
    ${temasConGente.length ? `<div class="cr-chips" role="group" aria-label="Temas"><button type="button" class="chip-filtro active" data-tema="">Todos</button>${temasConGente.map((t) => `<button type="button" class="chip-filtro" data-tema="${t.id}">${escapeHtml(t.nombre)}</button>`).join('')}</div>` : ''}
    ${semana ? destacadoHtml(semana, deQuien(semana.id)) : ''}
    ${cosas.length ? `<section class="cr-ultimo"><h2 class="cr-tit">Lo último con PokeDoc</h2><div class="cr-carril">${cosas.slice(0, 12).map((c) => `<div class="cr-carril-item">${portadaHtml(c)}<a class="cr-de" href="${escapeHtml(profileUrl(porId.get(c.autor) || {}))}">${avatarHtml(porId.get(c.autor) || {}, 20)}${escapeHtml(nombre(porId.get(c.autor)))}</a><small class="cr-cuando">${c.fecha ? escapeHtml(cuandoFue(c.fecha)) : ''}</small></div>`).join('')}</div></section>` : ''}
    <section class="cr-todos"><h2 class="cr-tit">Todos los creadores</h2><div class="cr-rejilla">${orden.map((p) => tarjetaHtml(p, deQuien(p.id), yo && yo !== p.id ? sigo.has(p.id) : null)).join('')}</div></section>
    ${VEN}`
  caja.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-tema]')
    if (chip) {
      for (const c of caja.querySelectorAll('[data-tema]')) c.classList.toggle('active', c === chip)
      for (const t of caja.querySelectorAll('.cr-tarjeta')) t.hidden = Boolean(chip.dataset.tema) && !t.dataset.temas.split(' ').includes(chip.dataset.tema)
      return
    }
    const b = e.target.closest('[data-seguir]')
    if (!b || !yo) return
    // Cambia ya y deshace si la base dice que no (896).
    const ahora = b.getAttribute('aria-pressed') !== 'true'
    const poner = (si) => {
      b.setAttribute('aria-pressed', String(si))
      b.textContent = si ? 'Siguiendo' : 'Seguir'
      b.className = `${si ? 'btn-secondary' : 'btn-primary'} cr-seguir`
    }
    poner(ahora)
    const { error } = ahora
      ? await supabase.from('user_follows').insert({ follower_id: yo, following_id: b.dataset.seguir })
      : await supabase.from('user_follows').delete().eq('follower_id', yo).eq('following_id', b.dataset.seguir)
    if (error) poner(!ahora)
  })
}

pintar()
