// La pestaña «Con PokeDoc» de un creador (tanda 1556): sus posts con PokeDoc
// (enlace a su red y portada) junto a sus guías, de más nueva a más vieja; en
// la tuya, el cuadro para colgar uno. Y el bloque del Resumen, que en un
// creador va el primero. Las NOTICIAS no entran (1558, PINGU: «se han escrito
// como equipo»), salvo las que firma como creador (1561, `cuentaComoSuya`). Sin la
// migración 1556 la consulta de posts falla y se queda en sus guías.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { rutaDeArticulo, cuandoFue } from './articulos.js'
import { redDeEnlace, ENLACE_DE_POST, REDES } from './perfil-redes.js'
import { portadaDePost, redDePost } from './portada-post.js'

export const esNoticia = (g) => g?.kind === 'news'
// Cuenta como suya: sus guías y las noticias que firma como creador (1561).
export const cuentaComoSuya = (g) => !esNoticia(g) || g?.firma === 'creador'

export async function cosasConPokedoc(userId, { limite = 30 } = {}) {
  const [posts, articulos] = await Promise.all([
    supabase.from('creador_posts').select('id, enlace, titulo, portada, publicado_el, created_at').eq('user_id', userId).order('publicado_el', { ascending: false }).limit(limite).then((r) => (r.error ? [] : r.data || []), () => []),
    // Sin la migración 1561 no hay `firma`: se pide otra vez sin ella (y entonces
    // ninguna noticia cuenta como suya).
    (async () => {
      const pedir = (cols) => supabase.from('guides').select(cols).eq('author_id', userId).eq('review_status', 'approved').order('published_at', { ascending: false }).limit(limite * 3).then((r) => (r.error ? null : r.data || []), () => null)
      return (await pedir('slug, title, kind, firma, cover_image, published_at')) || (await pedir('slug, title, kind, cover_image, published_at')) || []
    })(),
  ])
  const todo = [
    ...posts.map((p) => ({ tipo: 'post', id: p.id, titulo: p.titulo, href: p.enlace, portada: portadaDePost(p.enlace, p.portada), guardada: p.portada, fecha: p.publicado_el || p.created_at, red: redDeEnlace(p.enlace) })),
    ...articulos.filter(cuentaComoSuya).map((g) => ({ tipo: esNoticia(g) ? 'noticia' : 'guia', titulo: g.title, href: rutaDeArticulo(g.kind, g.slug), portada: g.cover_image, fecha: g.published_at })),
  ]
  return todo.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
}

const CHAPA = { post: (i) => i.red || 'Post', noticia: () => 'Noticia', guia: () => 'Guía' }

export function filaHtml(item, { borrar = false } = {}) {
  const fuera = item.tipo === 'post'
  const portada = item.portada
    ? `<img src="${escapeHtml(item.portada)}" alt="" loading="lazy" width="72" height="72">`
    : `<span class="cpk-sin" aria-hidden="true">${(item.tipo === 'post' ? icons.link : item.tipo === 'noticia' ? icons.newspaper : icons.bookOpen)(22)}</span>`
  return `<li class="cpk-fila" data-tipo="${item.tipo}"${item.id ? ` data-post="${escapeHtml(String(item.id))}"` : ''}>
    <a class="cpk-enlace" href="${escapeHtml(item.href)}"${fuera ? ' target="_blank" rel="noopener"' : ''}>
      <span class="cpk-portada">${portada}</span>
      <span class="cpk-t"><b>${escapeHtml(item.titulo)}</b><small><span class="cpk-chapa" data-chapa="${item.tipo}">${escapeHtml(CHAPA[item.tipo](item))}</span>${item.fecha ? escapeHtml(cuandoFue(item.fecha)) : ''}</small></span>
    </a>
    ${borrar && item.tipo === 'post' && !item.portada ? `<label class="cpk-poner">${icons.image(14)}<span>Poner portada</span><input type="file" accept="image/*" data-cpk-portada="${escapeHtml(item.id)}" hidden></label>` : ''}
    ${borrar && item.tipo === 'post' ? `<button type="button" class="cpk-borrar" data-cpk-borrar="${escapeHtml(item.id)}" aria-label="Quitar «${escapeHtml(item.titulo)}»">${icons.trash(16)}</button>` : ''}
  </li>`
}

export const listaHtml = (items, opciones) => `<ul class="cpk-lista">${items.map((i) => filaHtml(i, opciones)).join('')}</ul>`

// Plegado en un botón (1567, PINGU: «arriba se ve todo lo que has colgado…
// y tienes que scrollear»): el formulario se abre al tocar «Colgar un post».
const formularioHtml = () => `<details class="cpk-colgar"><summary class="btn-primary">${icons.plus(16)} Colgar un post</summary><form class="cpk-nuevo" id="cpkNuevo">
    <h3>Cuelga un post con PokeDoc</h3>
    <p class="subtext">El enlace a tu post de Instagram, TikTok, YouTube o X, un título y, si quieres, su portada (si no la pones, cogemos la del post).</p>
    <label class="cpk-campo"><span>Enlace</span><input type="url" id="cpkEnlace" required placeholder="https://www.instagram.com/p/…" inputmode="url"></label>
    <label class="cpk-campo"><span>Título</span><input type="text" id="cpkTitulo" required maxlength="120" placeholder="Top 10 más caras de Umbreon"></label>
    <label class="cpk-campo"><span>Portada</span><input type="file" id="cpkPortada" accept="image/*"></label>
    <p class="cpk-error" id="cpkError" hidden></p>
    <button type="submit" class="btn-primary" id="cpkEnviar">${icons.plus(16)} Colgar</button>
  </form></details>`

// Tu ficha de creador (1573, PINGU eligió los tres extras): en TU perfil, lo que
// le falta a tu tarjeta de /creadores para no salir vacía. Solo la ves tú y se
// va sola cuando está completa.
export function pasosDeFicha(p) {
  return [
    { id: 'foto', texto: 'Tu foto', hecho: Boolean(p?.avatar_url) },
    { id: 'redes', texto: 'Tus redes', hecho: REDES.some((r) => String(p?.[r.col] || '').trim()) },
    { id: 'temas', texto: 'De qué hablas', hecho: (p?.creador_temas || []).length > 0 },
    { id: 'bio', texto: 'Una frase sobre ti', hecho: Boolean(String(p?.bio || '').trim()) },
  ]
}
export function fichaHtml(p) {
  if (!p?.is_creator) return ''
  const pasos = pasosDeFicha(p)
  const hechos = pasos.filter((x) => x.hecho).length
  if (hechos === pasos.length) return ''
  return `<div class="cpk-ficha">
    <p class="cpk-ficha-cab">${icons.sparkles(18)}<b>Tu ficha de creador · ${hechos} de ${pasos.length}</b></p>
    <div class="cpk-ficha-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${pasos.length}" aria-valuenow="${hechos}"><i style="width:${Math.round((hechos / pasos.length) * 100)}%"></i></div>
    <ul class="cpk-ficha-pasos">${pasos.map((x) => `<li${x.hecho ? ' class="hecho"' : ''}>${(x.hecho ? icons.check : icons.plus)(14)}<span>${x.texto}</span>${x.hecho ? '' : '<button type="button" class="link-btn" data-ficha-editar>Ponerlo</button>'}</li>`).join('')}</ul>
    <p class="subtext">Solo la ves tú. Una ficha completa sale mejor en Creadores.</p>
  </div>`
}

let enganchado = false
export async function pintarConPokedoc(caja, { userId, propia = false, perfil = null } = {}) {
  if (!caja || !userId) return []
  const items = await cosasConPokedoc(userId)
  const vacio = propia ? 'Aquí saldrá lo que hagas con PokeDoc: tus posts y tus guías.' : 'Todavía no ha colgado nada con PokeDoc.'
  caja.innerHTML = `${propia ? fichaHtml(perfil) + formularioHtml() : ''}${items.length ? listaHtml(items, { borrar: propia }) : `<p class="empty-state">${vacio}</p>`}`
  if (propia) void rellenarPortadas(caja, items, userId)
  if (propia && !enganchado) {
    enganchado = true
    caja.addEventListener('submit', (e) => {
      if (e.target.id !== 'cpkNuevo') return
      e.preventDefault()
      colgar(caja, userId)
    })
    // Poner la portada a mano (1597): si la red no la da (Instagram, a veces), la
    // eliges tú, como al colgarlo.
    caja.addEventListener('change', async (e) => {
      const input = e.target.closest('[data-cpk-portada]')
      const archivo = input?.files?.[0]
      if (!archivo) return
      const label = input.closest('.cpk-poner')
      label?.classList.add('cpk-subiendo')
      try {
        const portada = await subirPortada(archivo, userId)
        const { error } = await supabase.from('creador_posts').update({ portada }).eq('id', input.dataset.cpkPortada)
        if (error) throw error
        const hueco = input.closest('.cpk-fila')?.querySelector('.cpk-portada')
        if (hueco) hueco.innerHTML = `<img src="${escapeHtml(portada)}" alt="" loading="lazy" width="72" height="72">`
        label?.remove()
      } catch {
        label?.classList.remove('cpk-subiendo')
        const { showToast } = await import('./toast.js')
        showToast('No se ha podido poner la portada. Prueba otra vez.')
      }
    })
    caja.addEventListener('click', async (e) => {
      if (e.target.closest('[data-ficha-editar]')) return void document.getElementById('btnEditProfile')?.click()
      const b = e.target.closest('[data-cpk-borrar]')
      if (!b) return
      // Dos toques: el primero pregunta (sin `confirm`, que el iPhone instalado esconde).
      if (!b.dataset.seguro) {
        b.dataset.seguro = '1'
        b.classList.add('cpk-seguro')
        b.setAttribute('aria-label', 'Toca otra vez para quitarlo')
        setTimeout(() => {
          delete b.dataset.seguro
          b.classList.remove('cpk-seguro')
        }, 3000)
        return
      }
      const fila = b.closest('.cpk-fila')
      fila?.remove()
      const { error } = await supabase.from('creador_posts').delete().eq('id', b.dataset.cpkBorrar)
      if (error) pintarConPokedoc(caja, { userId, propia })
    })
  }
  return items
}

// Seguir a un creador te avisa de lo que cuelga (1574, PINGU eligió los tres
// extras): como «Guías nuevas de quien sigues» (editor-guia.js), un aviso a cada
// seguidor por `createNotification`, que respeta lo que cada uno tiene apagado.
// El enlace es su perfil («Con PokeDoc»): de ahí sale su cara en el aviso.
export async function avisarDePost(userId, titulo) {
  const [{ data: yo }, { data: seguidores }] = await Promise.all([
    supabase.from('user_profiles').select('username, display_name').eq('id', userId).single(),
    supabase.from('user_follows').select('follower_id').eq('following_id', userId),
  ])
  if (!yo?.username || !seguidores?.length) return 0
  const { createNotification } = await import('./notifications.js')
  const nombre = yo.display_name || yo.username
  // Una vez por persona, aunque llegue repetida.
  for (const id of new Set(seguidores.map((s) => s.follower_id))) {
    await createNotification({ recipientId: id, actorId: userId, type: 'creador_post', title: `${nombre} ha colgado un post nuevo`, body: titulo, link: `/usuario/${encodeURIComponent(yo.username)}#conpokedoc` })
  }
  return new Set(seguidores.map((s) => s.follower_id)).size
}

async function colgar(caja, userId) {
  const $ = (id) => caja.querySelector(`#${id}`)
  const error = $('cpkError')
  const enlace = $('cpkEnlace').value.trim()
  const titulo = $('cpkTitulo').value.trim()
  const decir = (t) => {
    error.textContent = t
    error.hidden = !t
  }
  if (!ENLACE_DE_POST.test(enlace)) return decir('El enlace tiene que ser de un post de Instagram, TikTok, YouTube o X.')
  if (!titulo) return decir('Ponle un título.')
  decir('')
  const boton = $('cpkEnviar')
  boton.disabled = true
  try {
    let portada = null
    const archivo = $('cpkPortada').files?.[0]
    if (archivo) portada = await subirPortada(archivo, userId)
    // Sin portada (1584): la del propio post. Si la red no la da, se cuelga sin ella.
    else portada = await portadaDelEnlace(enlace, userId).catch(() => null)
    const { error: e2 } = await supabase.from('creador_posts').insert({ user_id: userId, enlace, titulo, portada })
    if (e2) throw e2
    // Avisar a quien te sigue no puede tumbar lo ya colgado.
    avisarDePost(userId, titulo).catch(() => {})
    await pintarConPokedoc(caja, { userId, propia: true })
  } catch {
    decir('No se ha podido colgar. Prueba otra vez en un momento.')
    boton.disabled = false
  }
}

async function subirPortada(archivo, userId) {
  const { comprimirImagen, extensionDe } = await import('./imagen-comprimir.js')
  const { blob, tipo } = await comprimirImagen(archivo, { ladoMax: 800 })
  const ruta = `${userId}/${Date.now()}.${extensionDe(tipo)}`
  const { error } = await supabase.storage.from('creadores').upload(ruta, blob, { contentType: tipo, upsert: false })
  if (error) throw error
  return supabase.storage.from('creadores').getPublicUrl(ruta).data.publicUrl
}

// La portada que da la red (1584), bajada por `portada-post` y SUBIDA como las que
// elige el creador: las de Instagram y TikTok caducan en unos días; la copia, no.
// YouTube no hace falta guardarla: su miniatura sale del enlace (`portadaDePost`).
export async function portadaDelEnlace(enlace, userId) {
  if (redDePost(enlace) === 'youtube') return null
  const r = await fetch(`/.netlify/functions/portada-post?url=${encodeURIComponent(enlace)}`)
  if (!r.ok) return null
  const blob = await r.blob()
  if (!blob.size || !/^image\//.test(blob.type)) return null
  return subirPortada(new File([blob], 'portada', { type: blob.type }), userId)
}

// Los que ya colgaste sin portada (1584): al abrir TU perfil se buscan, unos pocos
// cada vez, y se cambia la fila en cuanto llega.
async function rellenarPortadas(caja, items, userId) {
  const faltan = items.filter((i) => i.tipo === 'post' && !i.guardada && redDePost(i.href) && redDePost(i.href) !== 'youtube').slice(0, 4)
  for (const i of faltan) {
    const portada = await portadaDelEnlace(i.href, userId).catch(() => null)
    if (!portada) continue
    const { error } = await supabase.from('creador_posts').update({ portada }).eq('id', i.id)
    if (error) continue
    i.portada = i.guardada = portada
    const hueco = caja.querySelector(`.cpk-fila[data-post="${CSS.escape(String(i.id))}"] .cpk-portada`)
    if (hueco) hueco.innerHTML = `<img src="${escapeHtml(portada)}" alt="" loading="lazy" width="72" height="72">`
    caja.querySelector(`.cpk-fila[data-post="${CSS.escape(String(i.id))}"] .cpk-poner`)?.remove()
  }
}

// El bloque del Resumen de un creador: sus tres últimas cosas con PokeDoc.
export function bloqueResumenHtml(items) {
  if (!items?.length) return ''
  return `<section class="pr-bloque pr-conpokedoc" data-pr="conpokedoc">
    <header class="pr-cab"><h3>Con PokeDoc</h3><button type="button" class="pr-ver" data-pr-ver="conpokedoc"><span>Todo</span>${icons.chevronRight(14)}</button></header>
    ${listaHtml(items.slice(0, 3))}
  </section>`
}
