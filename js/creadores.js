// Comunidad → Creadores (tanda 1557; 1558, PINGU: «no se ve los creadores como
// tal… demasiadas imágenes», eligió la A de la segunda vuelta): solo los
// creadores, una tarjeta cada uno, y el de la semana es una chapita en la suya,
// que va la primera. Lo que ha hecho cada uno está en su perfil («Con
// PokeDoc»); aquí solo se cuenta. Las noticias no cuentan (habla PokeDoc), salvo
// las que firma como creador (1561). Un
// creador es un usuario con la marca (`is_creator`, migración 1556).
import { supabase } from './supabase.js'
import { escapeHtml, urlParaCss } from './html.js'
import { icons } from './icons.js'
import { avatarStyle, getInitial, getSession, profileUrl } from './app.js'
import { checkHtml, redesHtml, TEMAS, nombreDeTema } from './perfil-redes.js'
import { esNoticia, cuentaComoSuya } from './perfil-creador.js'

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
    supabase.from('creador_posts').select('user_id, publicado_el').in('user_id', ids).limit(1000).then((r) => r.data || [], () => []),
    // Sin la migración 1561 no hay `firma`: se pide otra vez sin ella.
    (async () => {
      const pedir = (cols) => supabase.from('guides').select(cols).in('author_id', ids).eq('review_status', 'approved').limit(1000).then((r) => (r.error ? null : r.data || []), () => null)
      return (await pedir('kind, firma, published_at, author_id')) || (await pedir('kind, published_at, author_id')) || []
    })(),
  ])
  const cosas = [
    ...posts.map((p) => ({ tipo: 'post', autor: p.user_id, fecha: p.publicado_el })),
    ...articulos.filter(cuentaComoSuya).map((g) => ({ tipo: esNoticia(g) ? 'noticia' : 'guia', autor: g.author_id, fecha: g.published_at })),
  ]
  return { gente, cosas }
}

function avatarHtml(p, tam = 52) {
  return `<span class="cr-avatar" style="width:${tam}px;height:${tam}px;${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</span>`
}

function bannerEstilo(p) {
  const foto = p.banner_url ? urlParaCss(p.banner_url) : ''
  return foto ? `background-image:url(${foto})` : ''
}

// «3 guías · 2 posts ›», que lleva a su pestaña «Con PokeDoc».
function cuentaHtml(p, suyas) {
  const n = (t) => suyas.filter((c) => c.tipo === t).length
  const partes = [[n('guia'), 'guía', 'guías'], [n('noticia'), 'noticia', 'noticias'], [n('post'), 'post', 'posts']].filter(([k]) => k).map(([k, uno, varios]) => `${k} ${k === 1 ? uno : varios}`)
  return `<a class="cr-cuenta" href="${escapeHtml(profileUrl(p))}#conpokedoc">${partes.length ? escapeHtml(partes.join(' · ')) : 'Ver perfil'}${icons.chevronRight(14)}</a>`
}

function tarjetaHtml(p, suyas, siguiendo, semana) {
  const temas = (p.creador_temas || []).map(nombreDeTema).filter(Boolean)
  return `<article class="cr-tarjeta${semana ? ' cr-de-semana' : ''}" data-temas="${escapeHtml((p.creador_temas || []).join(' '))}">
    <div class="cr-ban" style="${bannerEstilo(p)}">${semana ? `<span class="cr-semana">${icons.star(12)} De la semana</span>` : ''}</div>
    <div class="cr-cuerpo">
      <div class="cr-arriba">
        <a class="cr-foto" href="${escapeHtml(profileUrl(p))}" tabindex="-1" aria-hidden="true">${avatarHtml(p, 64)}</a>
        ${siguiendo === null ? '' : `<button type="button" class="${siguiendo ? 'btn-secondary' : 'btn-primary'} cr-seguir" data-seguir="${escapeHtml(p.id)}" aria-pressed="${siguiendo}">${siguiendo ? 'Siguiendo' : 'Seguir'}</button>`}
      </div>
      <a class="cr-quien" href="${escapeHtml(profileUrl(p))}"><b class="cr-nombre">${escapeHtml(nombre(p))}${checkHtml({ tam: 12 })}</b><small>@${escapeHtml(p.username || '')}</small></a>
      ${p.bio ? `<p class="cr-bio">${escapeHtml(p.bio)}</p>` : ''}
      ${temas.length ? `<div class="cr-temas">${temas.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}</div>` : ''}
      <div class="cr-pie"><div class="cr-redes">${redesHtml(p, { tam: 15 })}</div>${cuentaHtml(p, suyas)}</div>
    </div>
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
  // El de la semana va el primero; los demás, por lo que han hecho.
  const orden = [...gente].sort((a, b) => (b === semana) - (a === semana) || deQuien(b.id).length - deQuien(a.id).length || nombre(a).localeCompare(nombre(b)))
  caja.innerHTML = `
    ${temasConGente.length ? `<div class="cr-chips" role="group" aria-label="Temas"><button type="button" class="chip-filtro" aria-pressed="true" data-tema="">Todos</button>${temasConGente.map((t) => `<button type="button" class="chip-filtro" aria-pressed="false" data-tema="${t.id}">${escapeHtml(t.nombre)}</button>`).join('')}</div>` : ''}
    <div class="cr-rejilla">${orden.map((p) => tarjetaHtml(p, deQuien(p.id), yo && yo !== p.id ? sigo.has(p.id) : null, p === semana)).join('')}</div>
    ${VEN}`
  caja.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-tema]')
    if (chip) {
      for (const c of caja.querySelectorAll('[data-tema]')) c.setAttribute('aria-pressed', String(c === chip))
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
