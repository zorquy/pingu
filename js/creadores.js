// Comunidad → Creadores (tanda 1557; 1558, PINGU: «no se ve los creadores como
// tal»): solo los creadores, una tarjeta cada uno. Desde la 1572 («Creadores,
// segunda vuelta») cada tarjeta lleva arriba foto, nombre y Seguir en una fila,
// lo último que ha hecho en miniaturas (para que ninguna quede vacía) y abajo
// sus redes y cifras; la del de la semana, doble y con su borde dorado. Las noticias no cuentan (habla PokeDoc), salvo
// las que firma como creador (1561). Un
// creador es un usuario con la marca (`is_creator`, migración 1556).
import { supabase } from './supabase.js'
import { escapeHtml, urlParaCss } from './html.js'
import { icons } from './icons.js'
import { avatarStyle, getInitial, getSession, profileUrl } from './app.js'
import { portadaDePost } from './portada-post.js'
import { checkHtml, redesHtml, TEMAS, nombreDeTema } from './perfil-redes.js'
import { esNoticia, cuentaComoSuya } from './perfil-creador.js'
import { rutaDeArticulo } from './articulos.js'

// Desde Creadores se va a lo que hace (1584): su perfil por «Con PokeDoc».
const aSuContenido = (p) => { const u = profileUrl(p); return `${u}${u.includes('?') ? '&' : '?'}ver=conpokedoc` }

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
// El creador de la semana se lo GANA (1573, PINGU eligió «el que más aporta»):
// el que más aportó la semana pasada (de lunes a domingo: guías, noticias que
// firma y posts), sin guardar nada, así que es el mismo para todos y no cambia
// en la semana. Nadie repite dos semanas seguidas si otro también aportó; un
// empate se reparte por turnos; y si nadie aportó nada, vuelven los turnos.
export function lunesDe(fecha) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}
export function aportesDeLaSemanaPasada(cosas, fecha = new Date()) {
  const hasta = lunesDe(fecha)
  const desde = new Date(hasta)
  desde.setDate(desde.getDate() - 7)
  const cuenta = new Map()
  for (const c of cosas) {
    const t = new Date(c.fecha)
    if (!(t >= desde && t < hasta)) continue
    const de = cuenta.get(c.autor) || { total: 0, post: 0, guia: 0, noticia: 0 }
    de.total++
    de[c.tipo] = (de[c.tipo] || 0) + 1
    cuenta.set(c.autor, de)
  }
  return cuenta
}
const porNombre = (a, b) => String(a.username).localeCompare(String(b.username))
export function deLaSemana(creadores, cosas, fecha = new Date(), atras = 3) {
  const cuenta = aportesDeLaSemanaPasada(cosas, fecha)
  const con = creadores.filter((c) => cuenta.get(c.id)?.total > 0)
  if (!con.length) {
    const conAlgo = creadores.filter((c) => cosas.some((x) => x.autor === c.id)).sort(porNombre)
    return conAlgo.length ? conAlgo[semanaDelAnio(fecha) % conAlgo.length] : null
  }
  let candidatos = con
  if (atras > 0 && con.length > 1) {
    const antes = new Date(lunesDe(fecha))
    antes.setDate(antes.getDate() - 7)
    const anterior = deLaSemana(creadores, cosas, antes, atras - 1)
    candidatos = con.filter((c) => c !== anterior)
  }
  const max = Math.max(...candidatos.map((c) => cuenta.get(c.id).total))
  const empatados = candidatos.filter((c) => cuenta.get(c.id).total === max).sort(porNombre)
  return empatados[semanaDelAnio(fecha) % empatados.length]
}
// «4 aportes la semana pasada: 2 posts y 2 guías».
export function porqueDeLaSemana(c, cosas, fecha = new Date()) {
  const n = aportesDeLaSemanaPasada(cosas, fecha).get(c?.id)
  if (!n?.total) return ''
  const partes = [[n.post, 'post', 'posts'], [n.guia, 'guía', 'guías'], [n.noticia, 'noticia', 'noticias']].filter(([k]) => k).map(([k, uno, varios]) => `${k} ${k === 1 ? uno : varios}`)
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0]
  return `${n.total} ${n.total === 1 ? 'aporte' : 'aportes'} la semana pasada: ${lista}`
}

async function datos() {
  const { data, error } = await supabase.from('user_profiles').select(`${COLUMNAS}, is_banned`).eq('is_creator', true)
  if (error) return { gente: null, cosas: [] }
  const gente = (data || []).filter((p) => !p.is_banned)
  const ids = (gente || []).map((p) => p.id)
  if (!ids.length) return { gente: [], cosas: [] }
  const [posts, articulos, seguidores] = await Promise.all([
    supabase.from('creador_posts').select('user_id, enlace, titulo, portada, publicado_el, created_at').in('user_id', ids).order('publicado_el', { ascending: false }).limit(1000).then((r) => r.data || [], () => []),
    // Sin la migración 1561 no hay `firma`: se pide otra vez sin ella.
    (async () => {
      const pedir = (cols) => supabase.from('guides').select(cols).in('author_id', ids).eq('review_status', 'approved').order('published_at', { ascending: false }).limit(1000).then((r) => (r.error ? null : r.data || []), () => null)
      return (await pedir('slug, title, kind, firma, cover_image, published_at, author_id')) || (await pedir('slug, title, kind, cover_image, published_at, author_id')) || []
    })(),
    supabase.from('user_follows').select('following_id').in('following_id', ids).limit(5000).then((r) => r.data || [], () => []),
  ])
  const cosas = [
    ...posts.map((p) => ({ tipo: 'post', autor: p.user_id, fecha: p.publicado_el || p.created_at, titulo: p.titulo, href: p.enlace, portada: portadaDePost(p.enlace, p.portada) })),
    ...articulos.filter(cuentaComoSuya).map((g) => ({ tipo: esNoticia(g) ? 'noticia' : 'guia', autor: g.author_id, fecha: g.published_at, titulo: g.title, href: rutaDeArticulo(g.kind, g.slug), portada: g.cover_image })),
  ].sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
  const cuantos = new Map()
  for (const f of seguidores) cuantos.set(f.following_id, (cuantos.get(f.following_id) || 0) + 1)
  for (const p of gente) p.seguidores = cuantos.get(p.id) || 0
  return { gente, cosas }
}

function avatarHtml(p, tam = 52) {
  return `<span class="cr-avatar" style="width:${tam}px;height:${tam}px;${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</span>`
}

function bannerEstilo(p) {
  const foto = p.banner_url ? urlParaCss(p.banner_url) : ''
  return foto ? `background-image:url(${foto})` : ''
}

// «43 seguidores ›», que lleva a su pestaña «Con PokeDoc» (tanda 1576: el pie en UNA
// línea). Lo que lleva hecho («3 guías · 2 posts») ya no se escribe en la tarjeta —se
// ve en su perfil—, pero va en el title y para lectores de pantalla.
function cuentaHtml(p, suyas) {
  const n = (t) => suyas.filter((c) => c.tipo === t).length
  const partes = [[n('guia'), 'guía', 'guías'], [n('noticia'), 'noticia', 'noticias'], [n('post'), 'post', 'posts']].filter(([k]) => k).map(([k, uno, varios]) => `${k} ${k === 1 ? uno : varios}`)
  const hecho = partes.join(' · ')
  const texto = p.seguidores ? `${p.seguidores} ${p.seguidores === 1 ? 'seguidor' : 'seguidores'}` : 'Ver perfil'
  return `<a class="cr-cuenta" href="${escapeHtml(aSuContenido(p))}"${hecho ? ` title="${escapeHtml(hecho)}"` : ''}><span class="cr-seguidores">${texto}</span>${hecho ? `<span class="sr-only">: ${escapeHtml(hecho)}</span>` : ''}${icons.chevronRight(14)}</a>`
}

// Lo último que ha hecho, en cuadraditos iguales (tanda 1575): su portada o, sin ella,
// el dibujo de lo que es. Sin chapa a la vista —en 56 px no cabe—: el tipo va en el texto
// para lectores de pantalla y en el title.
const ICONO_DE = { post: 'link', guia: 'bookOpen', noticia: 'newspaper' }
const CHAPA_DE = { post: 'Post', guia: 'Guía', noticia: 'Noticia' }
// Siempre cuatro huecos (1576): los que faltan, punteados, para que todas las tarjetas
// midan lo mismo; sin nada, «Aún nada con PokeDoc» dentro de esos huecos.
const HUECO = '<span class="cr-hueco" aria-hidden="true"></span>'
function ultimoHtml(suyas, cuantas) {
  if (!suyas.length) return `<div class="cr-ultimo cr-ultimo-vacio">${HUECO.repeat(cuantas)}<p class="cr-nada">Aún nada con PokeDoc</p></div>`
  return `<div class="cr-ultimo">${suyas.slice(0, cuantas).map((c) => {
    const fuera = c.tipo === 'post'
    return `<a class="cr-mini" href="${escapeHtml(c.href || '#')}"${fuera ? ' target="_blank" rel="noopener"' : ''} title="${escapeHtml(`${CHAPA_DE[c.tipo]}: ${c.titulo || ''}`)}">${c.portada ? `<img src="${escapeHtml(c.portada)}" alt="" loading="lazy">` : `<span class="cr-mini-sin" aria-hidden="true">${icons[ICONO_DE[c.tipo]](18)}</span>`}<span class="sr-only">${escapeHtml(`${CHAPA_DE[c.tipo]}: ${c.titulo || ''}`)}</span></a>`
  }).join('')}${HUECO.repeat(Math.max(0, cuantas - suyas.length))}</div>`
}

// Sus temas en UNA línea gris («Precios · Japonés · Competitivo · +3»), sin pastillas
// (1576, PINGU: «muy cargado»); sin temas, su frase; sin nada, «Creador de contenido».
function lineaDe(p, temas) {
  if (temas.length) return temas.slice(0, 3).join(' · ') + (temas.length > 3 ? ` · +${temas.length - 3}` : '')
  return p.bio || 'Creador de contenido'
}

function tarjetaHtml(p, suyas, siguiendo, semana, porque = '') {
  const temas = (p.creador_temas || []).map(nombreDeTema).filter(Boolean)
  return `<article class="cr-tarjeta${semana ? ' cr-de-semana' : ''}" data-temas="${escapeHtml((p.creador_temas || []).join(' '))}">
    <div class="cr-ban" style="${bannerEstilo(p)}">${semana ? `<span class="cr-semana"${porque ? ` title="${escapeHtml(porque)}"` : ''}>${icons.star(12)} Creador de la semana${porque ? ` · ${escapeHtml(porque.split(' la semana')[0])}` : ''}</span>` : ''}</div>
    <div class="cr-cuerpo">
      <div class="cr-cab-fila">
        <a class="cr-foto" href="${escapeHtml(aSuContenido(p))}" tabindex="-1" aria-hidden="true">${avatarHtml(p, 48)}</a>
        <a class="cr-quien" href="${escapeHtml(aSuContenido(p))}"><b class="cr-nombre">${escapeHtml(nombre(p))}${checkHtml({ tam: 12 })}</b><small>@${escapeHtml(p.username || '')}</small></a>
        ${siguiendo === null ? '' : `<button type="button" class="${siguiendo ? 'btn-secondary' : 'btn-primary'} cr-seguir" data-seguir="${escapeHtml(p.id)}" aria-pressed="${siguiendo}">${siguiendo ? 'Siguiendo' : 'Seguir'}</button>`}
      </div>
      ${semana && porque ? `<p class="cr-porque sr-only">${escapeHtml(porque)}</p>` : ''}
      <p class="cr-linea"${temas.length && p.bio ? ` title="${escapeHtml(p.bio)}"` : ''}>${escapeHtml(lineaDe(p, temas))}</p>
      ${ultimoHtml(suyas, 4)}
      <div class="cr-pie"><div class="cr-redes">${redesHtml(p, { tam: 16 })}</div>${cuentaHtml(p, suyas)}</div>
    </div>
  </article>`
}

const VEN = `<a class="cr-ven" href="/colabora?quiere=creador#colaboraFormTitulo"><span class="cr-ven-ico" aria-hidden="true">${icons.sparkles(22)}</span><span><b>¿Haces contenido de cartas?</b><small>Escríbenos y te contamos cómo aparecer aquí.</small></span>${icons.chevronRight(18)}</a>`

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
    <div class="cr-rejilla">${orden.map((p) => tarjetaHtml(p, deQuien(p.id), yo && yo !== p.id ? sigo.has(p.id) : null, p === semana, p === semana ? porqueDeLaSemana(p, cosas) : '')).join('')}</div>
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
