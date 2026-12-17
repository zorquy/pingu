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
import { cuerpoDeQuitadoHtml } from './avisos-grupos.js'

export const esNoticia = (g) => g?.kind === 'news'
// Cuenta como suya: sus guías y las noticias que firma como creador (1561).
export const cuentaComoSuya = (g) => !esNoticia(g) || g?.firma === 'creador'

export async function cosasConPokedoc(userId, { limite = 30 } = {}) {
  const [posts, articulos] = await Promise.all([
    // Sin la migración 1602 no hay `como` ni `minuto`: se pide otra vez sin ellas.
    (async () => {
      const pedir = (cols) => supabase.from('creador_posts').select(cols).eq('user_id', userId).order('publicado_el', { ascending: false }).limit(limite).then((r) => (r.error ? null : r.data || []), () => null)
      return (await pedir('id, enlace, titulo, portada, publicado_el, created_at, como, minuto')) || (await pedir('id, enlace, titulo, portada, publicado_el, created_at')) || []
    })(),
    // Sin la migración 1561 no hay `firma`: se pide otra vez sin ella (y entonces
    // ninguna noticia cuenta como suya).
    (async () => {
      const pedir = (cols) => supabase.from('guides').select(cols).eq('author_id', userId).eq('review_status', 'approved').order('published_at', { ascending: false }).limit(limite * 3).then((r) => (r.error ? null : r.data || []), () => null)
      return (await pedir('slug, title, kind, firma, cover_image, published_at')) || (await pedir('slug, title, kind, cover_image, published_at')) || []
    })(),
  ])
  const todo = [
    ...posts.map((p) => ({ tipo: 'post', id: p.id, titulo: p.titulo, href: enlaceConMinuto(p.enlace, p.minuto), portada: portadaDePost(p.enlace, p.portada), guardada: p.portada, fecha: p.publicado_el || p.created_at, red: redDeEnlace(p.enlace), como: p.como || null, minuto: p.minuto ?? null })),
    ...articulos.filter(cuentaComoSuya).map((g) => ({ tipo: esNoticia(g) ? 'noticia' : 'guia', titulo: g.title, href: rutaDeArticulo(g.kind, g.slug), portada: g.cover_image, fecha: g.published_at })),
  ]
  return todo.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')))
}

const CHAPA = { post: (i) => i.red || 'Post', noticia: () => 'Noticia', guia: () => 'Guía' }

// Solo posts donde sale PokeDoc (1602, PINGU: «son aportes que deberían ser aportes de
// PokeDoc»): al colgar uno se dice CÓMO sale, y cada post lleva esa chapa. La base solo
// deja estos (`creador_posts_como_ok`) y no deja colgar sin decirlo; los de antes de la
// 1602 se quedan sin decir y su dueño lo dice con «¿Cómo?».
export const COMO = [
  { id: 'datos', icono: 'barChart', titulo: 'Uso sus datos', sub: 'Precios, tops, gráficas', chapa: 'Datos' },
  { id: 'web', icono: 'smartphone', titulo: 'Enseño la web', sub: 'Sale en pantalla', chapa: 'Web' },
  { id: 'mencion', icono: 'volume2', titulo: 'Lo menciono', sub: 'En el vídeo o el texto', chapa: 'Mención' },
  { id: 'colab', icono: 'users', titulo: 'Colaboración', sub: 'Con @pokedoc_es', chapa: 'Colab' },
]
const comoDe = (id) => COMO.find((c) => c.id === id) || null

// El minuto de una mención, en segundos: «3:20», «1:02:05» o «95».
export function segundosDe(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(t)) return NaN
  const partes = t.split(':').map(Number)
  if (partes.slice(1).some((n) => n > 59)) return NaN
  return partes.reduce((total, n) => total * 60 + n, 0)
}
export function minutoDe(seg) {
  if (!Number.isFinite(seg)) return ''
  const h = Math.floor(seg / 3600)
  const m = Math.floor((seg % 3600) / 60)
  const s = String(seg % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
// El enlace salta a ese minuto (solo YouTube lo entiende en la dirección).
export function enlaceConMinuto(enlace, seg) {
  if (!Number.isFinite(seg) || seg <= 0 || redDePost(enlace) !== 'youtube') return enlace
  try {
    const u = new URL(enlace)
    u.searchParams.set('t', `${seg}s`)
    return u.toString()
  } catch {
    return enlace
  }
}

// La chapa de la red, en su color (1602, PINGU: «que Instagram tenga un color como
// de Instagram… YouTube rojo»): `data-red` la pinta en perfil.css.
function chapaRedHtml(item) {
  const red = redDePost(item.href)
  return `<span class="cpk-chapa"${item.tipo === 'post' && red ? ` data-red="${red}"` : ''} data-chapa="${item.tipo}">${escapeHtml(CHAPA[item.tipo](item))}</span>`
}
function chapaComoHtml(item, { borrar, equipo }) {
  if (item.tipo !== 'post') return ''
  const c = comoDe(item.como)
  if (c) return `<span class="cpk-como" data-como="${c.id}">${icons[c.icono](12)}${escapeHtml(c.chapa)}${c.id === 'mencion' && item.minuto ? ` ${minutoDe(item.minuto)}` : ''}</span>`
  if (borrar) return `<button type="button" class="cpk-como cpk-como-falta" data-cpk-como="${escapeHtml(String(item.id))}">${icons.plus(12)}¿Cómo?</button>`
  if (equipo) return '<span class="cpk-como cpk-como-sin">Sin decir</span>'
  return ''
}

export function filaHtml(item, { borrar = false, equipo = false } = {}) {
  const fuera = item.tipo === 'post'
  const portada = item.portada
    ? `<img src="${escapeHtml(item.portada)}" alt="" loading="lazy" width="72" height="72">`
    : `<span class="cpk-sin" aria-hidden="true">${(item.tipo === 'post' ? icons.link : item.tipo === 'noticia' ? icons.newspaper : icons.bookOpen)(22)}</span>`
  return `<li class="cpk-fila" data-tipo="${item.tipo}"${item.id ? ` data-post="${escapeHtml(String(item.id))}"` : ''}>
    <a class="cpk-enlace" href="${escapeHtml(item.href)}"${fuera ? ' target="_blank" rel="noopener"' : ''}>
      <span class="cpk-portada">${portada}</span>
      <span class="cpk-t"><b>${escapeHtml(item.titulo)}</b><small>${chapaRedHtml(item)}${item.fecha ? escapeHtml(cuandoFue(item.fecha)) : ''}</small></span>
    </a>
    ${item.tipo === 'post' && (item.como || borrar || equipo) ? `<span class="cpk-como-fila">${chapaComoHtml(item, { borrar, equipo })}</span>` : ''}
    ${borrar && item.tipo === 'post' && !item.portada ? `<label class="cpk-poner">${icons.image(14)}<span>Poner portada</span><input type="file" accept="image/*" data-cpk-portada="${escapeHtml(item.id)}" hidden></label>` : ''}
    ${equipo && !borrar && item.tipo === 'post' ? `<button type="button" class="cpk-equipo" data-cpk-equipo="${escapeHtml(item.id)}" aria-label="Opciones del equipo para «${escapeHtml(item.titulo)}»">${icons.moreHorizontal(18)}</button>` : ''}
    ${borrar && item.tipo === 'post' ? `<button type="button" class="cpk-borrar" data-cpk-borrar="${escapeHtml(item.id)}" aria-label="Quitar «${escapeHtml(item.titulo)}»">${icons.trash(16)}</button>` : ''}
  </li>`
}

export const listaHtml = (items, opciones) => `<ul class="cpk-lista">${items.map((i) => filaHtml(i, opciones)).join('')}</ul>`

// Plegado en un botón (1567, PINGU: «arriba se ve todo lo que has colgado…
// y tienes que scrollear»): el formulario se abre al tocar «Colgar un post».
const formularioHtml = () => `<details class="cpk-colgar"><summary class="btn-primary">${icons.plus(16)} Colgar un post</summary><form class="cpk-nuevo" id="cpkNuevo">
    <h3>Cuelga un post con PokeDoc</h3>
    <p class="cpk-regla">${icons.shield(20)}<span><b>Solo posts donde salga PokeDoc</b>Sus datos, la web o una mención. Tus otros vídeos, en tus redes: si un post no tiene que ver, el equipo lo quita. <a href="/creadores/unete#cuenta">Qué cuenta</a></span></p>
    <label class="cpk-campo"><span>Enlace</span><input type="url" id="cpkEnlace" required placeholder="https://www.instagram.com/p/…" inputmode="url"></label>
    <label class="cpk-campo"><span>Título</span><input type="text" id="cpkTitulo" required maxlength="120" placeholder="Top 10 más caras de Umbreon"></label>
    <fieldset class="cpk-como-elige"><legend>¿Cómo sale PokeDoc?</legend><div class="cpk-tejas">${COMO.map((c) => `<label class="cpk-teja"><input type="radio" name="cpkComo" value="${c.id}">${icons[c.icono](20)}<b>${c.titulo}</b><small>${c.sub}</small></label>`).join('')}</div></fieldset>
    <label class="cpk-minuto" id="cpkMinutoCaja" hidden><span>¿En qué minuto lo dices?</span><input type="text" id="cpkMinuto" inputmode="numeric" placeholder="3:20" maxlength="8"><small>Opcional. El enlace saltará justo ahí.</small></label>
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

export async function pintarConPokedoc(caja, { userId, propia = false, perfil = null, equipo = false, nombre = null } = {}) {
  if (!caja || !userId) return []
  const items = await cosasConPokedoc(userId)
  const vacio = propia ? 'Aquí saldrá lo que hagas con PokeDoc: tus posts y tus guías.' : 'Todavía no ha colgado nada con PokeDoc.'
  caja.innerHTML = `${propia ? fichaHtml(perfil) + formularioHtml() : ''}${items.length ? listaHtml(items, { borrar: propia, equipo: equipo && !propia }) : `<p class="empty-state">${vacio}</p>`}`
  if (propia) void rellenarPortadas(caja, items, userId)
  // Lo que usan los manejadores, al día: se enganchan UNA vez por caja.
  caja._cpk = { userId, propia, perfil, equipo, nombre, items }
  if (caja.dataset.cpkEnganchado) return items
  caja.dataset.cpkEnganchado = '1'
  caja.addEventListener('submit', (e) => {
    if (e.target.id !== 'cpkNuevo' || !caja._cpk.propia) return
    e.preventDefault()
    colgar(caja, caja._cpk.userId)
  })
  // El minuto solo tiene sentido en una mención de un vídeo de YouTube (1602).
  caja.addEventListener('input', (e) => {
    ponerMinuto(caja)
    // Elegir cómo sale PokeDoc quita el aviso de que faltaba.
    if (e.target.name === 'cpkComo') { const err = caja.querySelector('#cpkError'); if (err) err.hidden = true }
  })
  // Poner la portada a mano (1597): si la red no la da (Instagram, a veces), la
  // eliges tú, como al colgarlo.
  caja.addEventListener('change', async (e) => {
    ponerMinuto(caja)
    const input = e.target.closest('[data-cpk-portada]')
    const archivo = input?.files?.[0]
    if (!archivo || !caja._cpk.propia) return
    const label = input.closest('.cpk-poner')
    label?.classList.add('cpk-subiendo')
    try {
      const portada = await subirPortada(archivo, caja._cpk.userId)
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
    const como = e.target.closest('[data-cpk-como]')
    if (como) return void elegirComo(caja, como.dataset.cpkComo)
    const equipoBtn = e.target.closest('[data-cpk-equipo]')
    if (equipoBtn) return void quitarPost(caja, equipoBtn.dataset.cpkEquipo)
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
    if (error) pintarConPokedoc(caja, caja._cpk)
  })
  return items
}

function ponerMinuto(caja) {
  const hueco = caja.querySelector('#cpkMinutoCaja')
  if (!hueco) return
  const enlace = caja.querySelector('#cpkEnlace')?.value.trim() || ''
  const como = caja.querySelector('input[name="cpkComo"]:checked')?.value
  hueco.hidden = !(como === 'mencion' && redDePost(enlace) === 'youtube')
}

// Una hoja (1602): en el móvil sube desde abajo y se cierra arrastrando
// (hoja-arrastre.js la reconoce sola); en el PC, centrada.
function abrirHoja(html, etiqueta) {
  const d = document.createElement('dialog')
  d.className = 'cpk-hoja'
  d.setAttribute('aria-label', etiqueta)
  d.innerHTML = html
  document.body.append(d)
  d.addEventListener('close', () => d.remove())
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-cpk-cerrar]')) d.close()
  })
  d.showModal()
  return d
}

// «¿Cómo?» en un post tuyo de antes de la 1602: lo dices en un toque.
function elegirComo(caja, id) {
  const item = caja._cpk.items.find((i) => String(i.id) === String(id))
  if (!item) return
  const d = abrirHoja(`<div class="cpk-hoja-cuerpo">
      <p class="cpk-hoja-cab"><b>¿Cómo sale PokeDoc en «${escapeHtml(item.titulo)}»?</b><small>Así lo verá quien entre en tu perfil.</small></p>
      <div class="cpk-tejas">${COMO.map((c) => `<button type="button" class="cpk-teja" data-cpk-elige="${c.id}">${icons[c.icono](20)}<b>${c.titulo}</b><small>${c.sub}</small></button>`).join('')}</div>
      <p class="cpk-hoja-nota">¿No sale PokeDoc? Mejor quítalo: en tu perfil van solo los posts con PokeDoc.</p>
      <button type="button" class="cpk-hoja-btn" data-cpk-cerrar>Ahora no</button>
    </div>`, 'Cómo sale PokeDoc')
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cpk-elige]')
    if (!b) return
    b.disabled = true
    const { error } = await supabase.from('creador_posts').update({ como: b.dataset.cpkElige }).eq('id', item.id)
    d.close()
    if (error) {
      const { showToast } = await import('./toast.js')
      return showToast('No se ha podido guardar. Prueba otra vez.')
    }
    item.como = b.dataset.cpkElige
    const fila = caja.querySelector(`.cpk-fila[data-post="${CSS.escape(String(item.id))}"] .cpk-como-fila`)
    if (fila) fila.innerHTML = chapaComoHtml(item, { borrar: true })
  })
}

// Quitar un post que no es de PokeDoc (1602, solo el equipo). Se avisa SIEMPRE
// (PINGU eligió lo recomendado de la propuesta del aviso): el porqué según el motivo,
// la nota del equipo como cita (obligatoria con «Otro motivo»), un aviso en la web y
// un correo. Lo hace `quitar_post_de_creador` en la base; estos textos son la vista
// previa y tienen que decir LO MISMO que su `case` (lo vigila test-tanda-1602.mjs).
export const MOTIVOS = [
  { id: 'no-sale', texto: 'No sale PokeDoc' },
  { id: 'publicidad', texto: 'Es publicidad' },
  { id: 'roto', texto: 'Enlace roto o repetido' },
  { id: 'otro', texto: 'Otro motivo' },
]
export const TEXTO_DE_MOTIVO = {
  'no-sale': (t) => `«${t}» no es un post con PokeDoc: en tu perfil van los posts donde sale la web, sus datos o una mención.`,
  publicidad: (t) => `«${t}» es publicidad: en tu perfil no van sorteos ni anuncios, solo posts donde sale PokeDoc.`,
  roto: (t) => `«${t}» tenía el enlace roto o ya estaba colgado. Si fue un error, vuelve a colgarlo con el enlace bueno.`,
  otro: (t) => `«${t}» no cumple lo que cuenta como post con PokeDoc.`,
}
export const MAX_NOTA = 280
export function avisoDeQuitado(titulo, motivo, nota = '') {
  const texto = (TEXTO_DE_MOTIVO[motivo] || TEXTO_DE_MOTIVO['no-sale'])(titulo)
  const limpia = String(nota || '').trim()
  return {
    type: 'creador_post_quitado',
    title: 'Hemos quitado un post de tu perfil',
    body: limpia ? `${texto}\n«${limpia}»` : texto,
    link: '/creadores/unete#cuenta',
  }
}

function quitarPost(caja, id) {
  const item = caja._cpk.items.find((i) => String(i.id) === String(id))
  if (!item) return
  const nombre = caja._cpk.nombre || 'el creador'
  const d = abrirHoja(`<form class="cpk-hoja-cuerpo" method="dialog">
      <div class="cpk-hoja-post">${item.portada ? `<img src="${escapeHtml(item.portada)}" alt="" width="56" height="70">` : `<span class="cpk-sin" aria-hidden="true">${icons.link(20)}</span>`}<p><b>Quitar «${escapeHtml(item.titulo)}»</b><small>${escapeHtml(item.red || 'Post')} · solo lo ve el equipo</small></p></div>
      <fieldset class="cpk-motivos"><legend class="sr-only">Motivo</legend>${MOTIVOS.map((m, i) => `<label class="cpk-motivo"><input type="radio" name="cpkMotivo" value="${m.id}"${i ? '' : ' checked'}><span>${m.texto}</span></label>`).join('')}</fieldset>
      <label class="cpk-nota"><span>Nota para ${escapeHtml(nombre)} <small id="cpkNotaPista">(opcional)</small></span><textarea id="cpkNota" maxlength="${MAX_NOTA}" rows="2" placeholder="Por ejemplo: si lo haces usando PokeDoc para ver lo que vale, ese sí cuenta."></textarea></label>
      <div class="cpk-previa" aria-live="polite"><small>Así le llegará</small><div class="cpk-previa-fila"><span class="cpk-previa-ico" aria-hidden="true">${icons.shield(16)}</span><div><b></b><p></p></div></div><small class="cpk-previa-pie">También por correo.</small></div>
      <p class="cpk-error" hidden></p>
      <div class="cpk-hoja-botones"><button type="button" class="cpk-hoja-btn" data-cpk-cerrar>Cancelar</button><button type="submit" class="cpk-hoja-btn cpk-quitar">${icons.trash(18)} Quitar y avisar</button></div>
    </form>`, 'Quitar post')
  const motivo = () => d.querySelector('input[name="cpkMotivo"]:checked')?.value || 'no-sale'
  const nota = () => d.querySelector('#cpkNota').value.trim()
  const previa = () => {
    const a = avisoDeQuitado(item.titulo, motivo(), nota())
    d.querySelector('.cpk-previa b').textContent = a.title
    d.querySelector('.cpk-previa p').innerHTML = cuerpoDeQuitadoHtml(a.body)
    d.querySelector('#cpkNotaPista').textContent = motivo() === 'otro' ? '(obligatoria con «Otro motivo»)' : '(opcional)'
  }
  previa()
  // Al cambiar algo, el aviso de que faltaba la nota se va.
  const cambio = () => { previa(); d.querySelector('.cpk-error').hidden = true }
  d.addEventListener('input', cambio)
  d.addEventListener('change', cambio)
  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault()
    const error = d.querySelector('.cpk-error')
    const decir = (t) => { error.textContent = t; error.hidden = !t }
    if (motivo() === 'otro' && !nota()) return decir('Con «Otro motivo», cuéntale por qué en la nota.')
    decir('')
    const boton = d.querySelector('.cpk-quitar')
    boton.disabled = true
    let { error: e1 } = await supabase.rpc('quitar_post_de_creador', { p_post: item.id, p_motivo: motivo(), p_nota: nota() || null })
    // Sin la migración 1602 no está la función: se quita y se avisa desde aquí (sin correo).
    if (e1 && (e1.code === 'PGRST202' || e1.code === '42883')) {
      ;({ error: e1 } = await supabase.from('creador_posts').delete().eq('id', item.id))
      if (!e1) {
        const { data } = await supabase.auth.getSession()
        const { createNotification } = await import('./notifications.js')
        createNotification({ recipientId: caja._cpk.userId, actorId: data?.session?.user?.id || null, ...avisoDeQuitado(item.titulo, motivo(), nota()) }).catch(() => {})
      }
    }
    if (e1) {
      boton.disabled = false
      return decir('No se ha podido quitar. Prueba otra vez.')
    }
    d.close()
    caja._cpk.items = caja._cpk.items.filter((i) => i !== item)
    caja.querySelector(`.cpk-fila[data-post="${CSS.escape(String(item.id))}"]`)?.remove()
    const { showToast } = await import('./toast.js')
    showToast(`Post quitado. Le hemos avisado a ${nombre}.`)
  })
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
  const como = caja.querySelector('input[name="cpkComo"]:checked')?.value
  if (!comoDe(como)) return decir('Di cómo sale PokeDoc en este post.')
  const caja2 = $('cpkMinutoCaja')
  const minuto = como === 'mencion' && caja2 && !caja2.hidden ? segundosDe($('cpkMinuto').value) : null
  if (Number.isNaN(minuto)) return decir('El minuto, así: 3:20.')
  decir('')
  const boton = $('cpkEnviar')
  boton.disabled = true
  try {
    let portada = null
    const archivo = $('cpkPortada').files?.[0]
    if (archivo) portada = await subirPortada(archivo, userId)
    // Sin portada (1584): la del propio post. Si la red no la da, se cuelga sin ella.
    else portada = await portadaDelEnlace(enlace, userId).catch(() => null)
    let { error: e2 } = await supabase.from('creador_posts').insert({ user_id: userId, enlace, titulo, portada, como, minuto })
    // Sin la migración 1602 no existen esas columnas: se cuelga como antes.
    if (e2 && /como|minuto|column/i.test(e2.message || '') && e2.code !== '23514') ({ error: e2 } = await supabase.from('creador_posts').insert({ user_id: userId, enlace, titulo, portada }))
    if (e2) throw e2
    // Avisar a quien te sigue no puede tumbar lo ya colgado.
    avisarDePost(userId, titulo).catch(() => {})
    await pintarConPokedoc(caja, { ...caja._cpk, userId, propia: true })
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
