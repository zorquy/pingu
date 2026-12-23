import { supabase } from './supabase.js'
import { getSession, escapeHtml } from './app.js'
import { icons } from './icons.js'
import { migasHtml } from './migas.js'
import { iconoDeSala } from './foro-salas.js'
import { paginacionHtml } from './paginacion.js'
import { showToast } from './toast.js'
import { reportButtonHtml, wireReportButtons } from './report.js'
import { sanitizeRichText } from './richtext-format.js'
import { hydrateVideos } from './video-youtube.js'
import { createNotification } from './notifications.js'
import {
  haceCuanto,
  fechaLarga,
  nombreDe,
  perfilesPorId,
  avatarHtml,
  enlacePerfil,
  etiquetaHtml,
  ETIQUETAS,
  contributorCounts,
  badgeHtml,
  urlForo,
  urlTema,
  temaDeLaRuta,
  esDelEquipo,
  faltaElForo,
  PERFIL_POKEDOC,
  firmaPokedoc,
} from './foro-comun.js'
import { calculateLevel, levelBadgeHtml, levelLadderHtml, tierLadderHtml } from './gamification.js'
import { orosPorUsuario } from './medallero.js'
import { marcarLeido, marcasDeLectura, estaSuscrito, suscribir, desuscribir, avisarSuscritos } from './foro-lecturas.js'
import { perfilesMencionados, enlazarMenciones, porNombre } from './menciones.js'
import { engancharCompartir } from './compartir.js'
import { cargarEncuesta, encuestaHtml, engancharEncuesta } from './encuesta.js'
import { engancharAutocompletarMenciones } from './mencion-autocompletar.js'
import { citaDeMensaje, enriquecerCitas } from './foro-citas.js'
import { apuntarVisto } from './vistos.js'

const PAGINA = 20

const params = new URLSearchParams(window.location.search)
const temaId = temaDeLaRuta()
const paginaPedida = Math.max(1, Number(params.get('p') || 1))

const elMigas = document.getElementById('temaMigas')
const elCabecera = document.getElementById('temaCabecera')
const elMensajes = document.getElementById('temaMensajes')
import('./doble-toque.js').then(({ dobleToque, corazonEn }) => elMensajes && dobleToque(elMensajes, '.foro-mensaje-cuerpo', (el, x, y) => {
  const b = el.closest('.foro-mensaje')?.querySelector('[data-reaccion][data-kind="love"]')
  if (!b) return
  corazonEn(x, y)
  if (b.getAttribute('aria-pressed') !== 'true') b.click()
}, { soloDedo: true })).catch(() => {})
const elPaginacion = document.getElementById('temaPaginacion')
const elPaginacionArriba = document.getElementById('temaPaginacionArriba')
const elResponder = document.getElementById('temaResponder')

let sesion = null
let soyStaff = false
// A quién tienes bloqueado (1674); null mientras no exista la tabla.
let bloqueados = null
let tema = null
let foro = null
let pagina = paginaPedida
let lecturaPrevia
let listaPintada = []
let barraTema = null
let barraPedida = false

function tituloDe(perfil, guiasAprobadas) {
  const nivel = perfil?.level || calculateLevel(perfil?.total_xp || 0)
  const trozos = [
    `<button type="button" class="foro-chapa-rango" data-ver-niveles="${perfil?.total_xp || 0}"
       title="Ver todos los niveles">${levelBadgeHtml(nivel)}</button>`,
  ]
  if (perfil?.forum_title) {
    const color = /^#[0-9a-fA-F]{6}$/.test(perfil.forum_title_color || '') ? perfil.forum_title_color : null
    trozos.push(
      `<span class="foro-titulo-etiqueta"${
        color ? ` style="--chapa:${color}"` : ''
      }>${escapeHtml(perfil.forum_title)}</span>`
    )
  } else if (guiasAprobadas > 0) {
    trozos.push(
      `<button type="button" class="foro-chapa-rango" data-ver-colaborador="${guiasAprobadas}"
         title="Ver los rangos de colaborador">${badgeHtml(guiasAprobadas)}</button>`
    )
  }
  return trozos.length ? `<span class="foro-autor-titulo foro-autor-rangos">${trozos.join('')}</span>` : ''
}

function chapaDeAutorDelTema(esAutorDelTema) {
  return esAutorDelTema ? '<span class="foro-chapa foro-chapa-abrio">Abrió el tema</span>' : ''
}

// ─────────────────────────────────────────────────────────────
async function cargar() {
  const { data, error } = await supabase.from('forum_threads').select('*').eq('id', temaId).maybeSingle()
  if (faltaElForo(error)) {
    import('./no-encontrado.js').then((m) => m.pintarSinRespuesta(elMensajes, 'el tema')).catch(() => {})
    return false
  }
  if (error) {
    // No es que no exista: no se ha podido preguntar (la 510).
    import('./no-encontrado.js').then((m) => m.pintarSinRespuesta(elMensajes, 'el tema')).catch(() => {})
    return false
  }
  if (!data) {
    // Lo que no existe, con salida (1149, C2).
    const main = document.querySelector('main')
    import('./no-encontrado.js').then((m) => m.pintarNoEncontrado(main, { tipo: 'tema', trozo: temaId })).catch(() => {
      elMensajes.innerHTML = `<p class="empty-state">Este tema no existe o lo han retirado.</p>`
    })
    return false
  }
  tema = data

  const { data: b } = await supabase.from('forum_boards').select('*').eq('id', tema.board_id).maybeSingle()
  foro = b
  const { data: seccion } = foro
    ? await supabase.from('forum_sections').select('name').eq('id', foro.section_id).maybeSingle()
    : { data: null }

  document.title = `${tema.title} — Foro de PokeDoc`
  apuntarVisto({ tipo: 'hilo', id: tema.id, titulo: tema.title, href: location.pathname })
  elMigas.innerHTML = migasHtml(
    [
      { texto: 'Inicio', url: '/' },
      { texto: 'Foro', url: '/foro.html' },
      seccion ? { texto: seccion.name, url: '/foro.html', icono: 'layers' } : null,
      foro ? { texto: foro.name, url: urlForo(foro.slug), icono: iconoDeSala(foro) } : null,
      { texto: tema.title },
    ].filter(Boolean)
  )
  return true
}

function puedoEditarTema() {
  return !!sesion && (soyStaff || tema.author_id === sesion.user.id)
}

function pintarCabecera(perfilAutor) {
  elCabecera.innerHTML = `
    <h1>
      ${tema.is_pinned ? '<span class="foro-chapa">Fijado</span>' : ''}
      ${tema.is_locked ? '<span class="foro-chapa foro-chapa-cerrado">Cerrado</span>' : ''}
      ${
        tema.solved_post_id
          ? `<a class="foro-chapa foro-chapa-resuelto" href="#mensaje-${tema.solved_post_id}">${icons.checkCircle(12)} Resuelto</a>`
          : ''
      }
      ${etiquetaHtml(tema.prefix)}
      ${escapeHtml(tema.title)}
    </h1>
    <!-- La cabecera de un foro (1205, PINGU con capturas de WhatsHack: «no
         ocupa tanto espacio arriba»): quién y cuándo a la izquierda, y a la
         derecha Compartir en icono, Seguir y un «⋯» con editar y moderar,
         en el PC y en el móvil. -->
    <div class="tema-meta">
      <p class="subtext tema-firma">
        ${avatarHtml(perfilAutor, 20)} ${enlacePerfil(perfilAutor)}
        · <span title="${escapeHtml(fechaLarga(tema.created_at))}">${escapeHtml(haceCuanto(tema.created_at))}</span>
        ${tema.view_count ? `<span class="tema-vistas" title="Visitas">· ${icons.eye(13)} ${tema.view_count}</span>` : ''}
      </p>
      <div class="tema-botones">
        ${
          `<button type="button" class="tema-icono" id="btnCompartirTema" aria-label="Compartir" title="Compartir">${icons.share(16)}</button>`
        }
        ${sesion ? '<button type="button" class="tema-seguir" id="btnSeguirTema" aria-pressed="false">…</button>' : ''}
        ${puedoEditarTema() || soyStaff || puedoBorrarTema() ? `<button type="button" class="tema-icono tema-mas-btn" id="temaMasBtn" aria-expanded="false" aria-controls="temaMas" aria-label="Más opciones del tema" title="Más opciones">${icons.moreHorizontal(18)}</button>` : ''}
      </div>
      ${
        puedoEditarTema() || soyStaff || puedoBorrarTema()
          ? `<div class="tema-mas" id="temaMas">
        ${puedoEditarTema() ? `<button type="button" class="tema-seguir" id="btnEditarTema">${icons.edit(13)} Editar título</button>` : ''}
        ${soyStaff || puedoBorrarTema() ? panelModeracionHtml() : ''}
      </div>`
          : ''
      }
    </div>
    <p class="subtext tema-leyendo hidden" id="temaLeyendo"></p>`
  const masBtn = document.getElementById('temaMasBtn')
  const menu = document.getElementById('temaMas')
  // Por id, no por las de arriba: la cabecera se repinta al moderar.
  const cerrarMenu = () => { document.getElementById('temaMas')?.classList.remove('abierto'); document.getElementById('temaMasBtn')?.setAttribute('aria-expanded', 'false') }
  masBtn?.addEventListener('click', (e) => {
    const abierto = menu?.classList.toggle('abierto')
    e.currentTarget.setAttribute('aria-expanded', abierto ? 'true' : 'false')
  })
  if (masBtn && !document.body.dataset.menuTema) {
    document.body.dataset.menuTema = '1'
    document.addEventListener('click', (e) => { if (!e.target.closest?.('#temaMas, #temaMasBtn')) cerrarMenu() })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenu() })
  }

  engancharCompartir(document.getElementById('btnCompartirTema'), { titulo: tema.title })
  if (sesion) engancharSeguir()
  pintarQuienLee().catch(() => {})
  document.getElementById('btnEditarTema')?.addEventListener('click', () => editarTitulo(perfilAutor))
  if (soyStaff) {
    document.getElementById('btnFijar')?.addEventListener('click', () => moderar({ is_pinned: !tema.is_pinned }))
    document.getElementById('btnCerrar')?.addEventListener('click', () => moderar({ is_locked: !tema.is_locked }))
  }
  document.getElementById('btnBorrarTema')?.addEventListener('click', borrarTema)
}

function editarTitulo(perfilAutor) {
  const lista = ETIQUETAS.includes(tema.prefix) || !tema.prefix ? ETIQUETAS : [tema.prefix, ...ETIQUETAS]
  elCabecera.innerHTML = `
    <form class="foro-form tema-editar-titulo" id="formEditarTema">
      <div class="foro-form-fila">
        <select id="temaEtiqueta" aria-label="Etiqueta">
          <option value="">Sin etiqueta</option>
          ${lista
            .map((e) => `<option value="${escapeHtml(e)}" ${e === tema.prefix ? 'selected' : ''}>${escapeHtml(e)}</option>`)
            .join('')}
        </select>
        <input type="text" id="temaTitulo" maxlength="140" value="${escapeHtml(tema.title)}" aria-label="Título del tema" />
      </div>
      <div class="foro-form-acciones">
        <button type="submit" class="btn-primary" id="btnGuardarTitulo">Guardar</button>
        <button type="button" class="btn-secondary" id="btnCancelarTitulo">Cancelar</button>
      </div>
    </form>`

  document.getElementById('temaTitulo').focus()
  document.getElementById('btnCancelarTitulo').addEventListener('click', () => pintarCabecera(perfilAutor))

  document.getElementById('formEditarTema').addEventListener('submit', async (e) => {
    e.preventDefault()
    const titulo = document.getElementById('temaTitulo').value.trim()
    if (!titulo) {
      showToast('El tema no puede quedarse sin título.')
      return
    }
    const boton = document.getElementById('btnGuardarTitulo')
    boton.disabled = true
    const cambios = { title: titulo, prefix: document.getElementById('temaEtiqueta').value || null }
    const { error } = await supabase.from('forum_threads').update(cambios).eq('id', tema.id)
    boton.disabled = false
    if (error) {
      showToast('No se ha podido guardar: ' + error.message)
      return
    }
    Object.assign(tema, cambios)
    document.title = `${tema.title} — Foro de PokeDoc`
    const miga = elMigas.querySelector('[aria-current="page"]')
    if (miga) miga.textContent = tema.title
    pintarCabecera(perfilAutor)
    showToast('Título guardado.', 'success')
  })
}

async function engancharSeguir() {
  const boton = document.getElementById('btnSeguirTema')
  if (!boton) return

  let siguiendo = await estaSuscrito(sesion.user.id, tema.id)
  const pintar = () => {
    boton.innerHTML = siguiendo
      ? `${icons.bell(13)} Siguiendo`
      : `${icons.bell(13)} Seguir`
    boton.classList.toggle('tema-seguir-si', siguiendo)
    boton.setAttribute('aria-pressed', String(siguiendo))
    boton.title = siguiendo
      ? 'Te avisamos cuando alguien responda. Pulsa para dejar de seguirlo.'
      : 'Te avisaremos cuando alguien responda.'
  }
  pintar()

  boton.addEventListener('click', async () => {
    boton.disabled = true
    const antes = siguiendo
    siguiendo = !siguiendo
    pintar()
    const ok = antes
      ? await desuscribir(sesion.user.id, tema.id)
      : await suscribir(sesion.user.id, tema.id)
    if (!ok) {
      siguiendo = antes
      pintar()
      showToast('No se ha podido cambiar. Puede que falte la migración del foro.')
    }
    boton.disabled = false
  })
}

async function pintarQuienLee() {
  const linea = document.getElementById('temaLeyendo')
  if (!linea) return
  try {
    const { quienLeeElTema } = await import('./en-linea.js')
    const gente = await quienLeeElTema(tema.id)
    if (!gente || gente.total === 0) return

    const perfiles = await perfilesPorId(gente.miembros)
    const nombrados = gente.miembros.map((id) => perfiles[id]).filter((p) => p && !p.hide_activity)
    const trozos = []
    if (nombrados.length) trozos.push(nombrados.map((p) => enlacePerfil(p)).join(', '))
    const anonimos = gente.total - nombrados.length
    if (anonimos > 0) trozos.push(`${anonimos} ${anonimos === 1 ? 'invitado' : 'invitados'}`)

    linea.innerHTML = `${icons.eye(12)} Leyendo ahora: ${trozos.join(' y ')}`
    linea.classList.remove('hidden')
  } catch {}
}

function puedoBorrarTema() {
  if (!sesion || !tema) return false
  if (soyStaff) return true
  return tema.author_id === sesion.user.id && (tema.post_count || 0) <= 1
}

function panelModeracionHtml() {
  const borrar = puedoBorrarTema()
    ? `<button type="button" class="tema-borrar" id="btnBorrarTema">${icons.trash(13)} Borrar tema</button>`
    : ''
  return `
    <div class="tema-moderacion">
      ${
        soyStaff
          ? `<button type="button" class="btn-secondary" id="btnFijar">${icons.pin(13)} ${tema.is_pinned ? 'Quitar de arriba' : 'Fijar arriba'}</button>
      <button type="button" class="btn-secondary" id="btnCerrar">${icons.lock(13)} ${tema.is_locked ? 'Reabrir' : 'Cerrar'}</button>`
          : ''
      }
      ${borrar}
    </div>`
}

async function borrarTema() {
  const btn = document.getElementById('btnBorrarTema')
  if (!btn) return
  const respuestas = Math.max(0, (tema.post_count || 1) - 1)

  if (btn.dataset.confirmar !== '1') {
    btn.dataset.confirmar = '1'
    btn.textContent = respuestas
      ? `¿Seguro? Se van también ${respuestas} respuesta${respuestas === 1 ? '' : 's'}`
      : '¿Seguro? No hay vuelta atrás'
    return
  }

  btn.disabled = true
  const { data, error } = await supabase.from('forum_threads').delete().eq('id', tema.id).select('id')

  if (error || !data?.length) {
    btn.disabled = false
    btn.dataset.confirmar = ''
    btn.innerHTML = `${icons.trash(13)} Borrar tema`
    showToast(error ? 'No se ha podido borrar: ' + error.message : 'No se ha podido borrar este tema.')
    return
  }
  window.location.href = foro ? urlForo(foro.slug) : '/foro.html'
}

async function moderar(cambios) {
  const { error } = await supabase.from('forum_threads').update(cambios).eq('id', tema.id)
  if (error) {
    showToast('No se ha podido: ' + error.message)
    return
  }
  Object.assign(tema, cambios)
  window.location.reload()
}

const CERCA_DEL_FINAL = 160
const cercaDelFinal = () => innerHeight + scrollY >= document.documentElement.scrollHeight - CERCA_DEL_FINAL

function pintarPildoraDeNuevos(ids) {
  let pildora = document.getElementById('temaNuevos')
  if (!ids.length) {
    pildora?.remove()
    return
  }
  if (!pildora) {
    pildora = document.createElement('button')
    pildora.type = 'button'
    pildora.id = 'temaNuevos'
    pildora.className = 'tema-nuevos'
    document.body.appendChild(pildora)
    pildora.addEventListener('click', () => {
      document.getElementById(`mensaje-${pildora.dataset.primero}`)?.scrollIntoView({ block: 'center' })
      pildora.remove()
    })
    const alBajar = () => {
      if (!document.getElementById('temaNuevos')) return removeEventListener('scroll', alBajar)
      if (cercaDelFinal()) {
        pildora.remove()
        removeEventListener('scroll', alBajar)
      }
    }
    addEventListener('scroll', alBajar, { passive: true })
  }
  pildora.dataset.primero = ids[0]
  pildora.innerHTML = `${ids.length} ${ids.length === 1 ? 'nuevo' : 'nuevos'} ${icons.arrowDown(16)}`
  pildora.setAttribute('aria-label', `${ids.length} ${ids.length === 1 ? 'mensaje nuevo' : 'mensajes nuevos'}: ir al primero`)
}

async function pintarMensajes() {
  const yaPintados = new Set([...elMensajes.querySelectorAll('[data-mensaje]')].map((e) => e.dataset.mensaje))
  const estabaAbajo = cercaDelFinal()
  const totalPaginas = Math.max(1, Math.ceil((tema.post_count || 1) / PAGINA))
  pagina = Math.min(Math.max(1, pagina), totalPaginas)
  const desde = (pagina - 1) * PAGINA

  const { data: mensajes } = await supabase
    .from('forum_posts')
    .select('*')
    .eq('thread_id', tema.id)
    .order('created_at', { ascending: true })
    .range(desde, desde + PAGINA - 1)

  const lista = mensajes || []
  listaPintada = lista
  const mencionados = porNombre(await perfilesMencionados(lista.map((m) => m.body_html || '').join(' ')))
  const citados = [...new Set(lista.map((m) => m.reply_to_id).filter(Boolean))]
  const [perfiles, cuentas, { data: citadosData }, reaccionesRes] = await Promise.all([
    perfilesPorId([...lista.map((m) => m.author_id), tema.author_id]),
    contributorCounts(lista.map((m) => m.author_id)),
    citados.length
      ? supabase.from('forum_posts').select('id, author_id, body_html').in('id', citados)
      : Promise.resolve({ data: [] }),
    lista.length
      ? supabase.from('forum_post_reactions').select('post_id, user_id, kind').in('post_id', lista.map((m) => m.id))
      : Promise.resolve({ data: [] }),
  ])
  const hayReacciones = !reaccionesRes.error

  const autores = [...new Set(lista.map((m) => m.author_id).filter(Boolean))]
  if (autores.length) {
    let { data: extra, error: errorExtra } = await supabase
      .from('user_profiles')
      .select('id, is_admin, is_moderator, forum_title, forum_title_color, forum_post_count, forum_signature')
      .in('id', autores)
    if (errorExtra) {
      ;({ data: extra } = await supabase
        .from('user_profiles')
        .select('id, is_admin, is_moderator, forum_title')
        .in('id', autores))
    }
    for (const a of extra || []) if (perfiles[a.id]) Object.assign(perfiles[a.id], a)
  }

  const citadoPorId = Object.fromEntries((citadosData || []).map((c) => [c.id, c]))
  const reaccionesPorMensaje = {}
  for (const r of reaccionesRes.data || []) (reaccionesPorMensaje[r.post_id] ||= []).push(r)

  const reactores = [...new Set((reaccionesRes.data || []).map((r) => r.user_id).filter((id) => id && !perfiles[id]))]
  if (reactores.length) Object.assign(perfiles, await perfilesPorId(reactores))

  let graciasPorAutor = null
  if (hayReacciones && autores.length) {
    const { data: recibidas, error: errorGracias } = await supabase
      .from('forum_post_reactions')
      .select('post_id, post:forum_posts!inner(author_id)')
      .in('post.author_id', autores)
      .limit(1000)
    if (!errorGracias && recibidas) {
      graciasPorAutor = Object.fromEntries(autores.map((a) => [a, 0]))
      for (const r of recibidas) {
        const quien = r.post?.author_id
        if (quien in graciasPorAutor) graciasPorAutor[quien]++
      }
    }
  }

  const orosPorAutor = autores.length ? await orosPorUsuario(autores) : {}

  elMensajes.innerHTML = lista
    .map((m, i) =>
      mensajeHtml(m, desde + i + 1, perfiles, cuentas, citadoPorId, {
        seguido: esSeguido(lista[i - 1], m),
        reacciones: reaccionesPorMensaje[m.id] || [],
        hayReacciones,
        mencionados,
        gracias: graciasPorAutor,
        oros: orosPorAutor,
      })
    )
    .join('')
  if (pagina === 1 && tema.solved_post_id && lista[0]?.id !== tema.solved_post_id) {
    void respuestaUtilHtml(lista, perfiles).then((html) => {
      if (!html || listaPintada !== lista) return
      elMensajes.querySelector('.foro-util')?.remove()
      elMensajes.firstElementChild?.insertAdjacentHTML('afterend', html)
    }).catch(() => {})
  }
  // Las citas guardadas, con la misma cabecera y enlace que la primera (1116).
  enriquecerCitas(elMensajes)

  hydrateVideos(elMensajes)
  import('./spoilers.js').then((m) => m.engancharSpoilers(elMensajes)).catch(() => {})
  marcarConectados(perfiles).catch(() => {})
  // Los enlaces internos pegados a pelo se convierten en tarjetitas.
  import('./enlaces-internos.js').then((m) => m.enriquecerEnlacesInternos(elMensajes)).catch(() => {})
  import('./foro-cartas.js')
    .then((m) => {
      const marcados = m.marcarCartas(elMensajes)
      glosario()
      return m.rellenarCartas(marcados)
    })
    .catch(() => glosario())
  if (elMensajes.querySelector('tcg-deck')) import('./cards-block.js').then((m) => m.hydrateDecks(elMensajes)).catch(() => {})
  const glosario = () => import('./glosario.js').then((m) => { const vistos = new Set(); elMensajes.querySelectorAll('.foro-mensaje-cuerpo').forEach((c) => m.subrayarGlosario(c, vistos)) }).catch(() => {})

  elPaginacion.innerHTML = paginacionHtml(pagina, totalPaginas)
  // Y arriba también (995); una pestaña con el tema.html de antes no lo tiene.
  if (elPaginacionArriba) elPaginacionArriba.innerHTML = paginacionHtml(pagina, totalPaginas, { arriba: true })
  ;[elPaginacion, elPaginacionArriba].filter(Boolean).flatMap((el) => [...el.querySelectorAll('[data-pagina]')]).forEach((b) =>
    b.addEventListener('click', () => {
      pagina = Number(b.dataset.pagina)
      const url = new URL(window.location.href)
      url.searchParams.set('p', String(pagina))
      window.history.replaceState({}, '', url)
      // A la página nueva se llega por arriba, no por el pie de la vieja.
      elMensajes.scrollIntoView({ block: 'start' })
      pintarMensajes()
    })
  )

  if (yaPintados.size) {
    const nuevos = lista.filter((m) => !yaPintados.has(m.id) && !(sesion && m.author_id === sesion.user.id)).map((m) => m.id)
    pintarPildoraDeNuevos(estabaAbajo ? [] : nuevos)
  }

  enganchar(perfiles)
  pintarCabecera(firmaPokedoc(tema, tema.author_id, true) ? PERFIL_POKEDOC : perfiles[tema.author_id])
  marcarRayaDeNuevos()
  if (!barraPedida && window.matchMedia?.('(max-width: 900px)').matches) {
    barraPedida = true
    import('./barra-pegada.js').then((m) => {
      barraTema = m.montarBarraPegada({
        cabecera: elCabecera,
        titulo: tema.title,
        volverHref: foro?.id ? `/foro.html?foro=${encodeURIComponent(foro.id)}` : '/foro.html',
        volverTexto: 'Volver al foro',
        cifra: cifraDelTema,
      })
      if (botonDeNuevos) barraTema?.ponerAccion(botonDeNuevos)
    }).catch(() => {})
  }
  wireReportButtons(elMensajes, sesion)
  elMensajes.querySelectorAll('[data-bloquear]').forEach((b) =>
    b.addEventListener('click', async () => {
      const id = b.dataset.bloquear
      const { abrirMasDePersona } = await import('./persona-mas.js')
      abrirMasDePersona({ yo: sesion.user.id, persona: { ...perfiles[id], id }, bloqueada: bloqueados.has(id), boton: b, compartir: false, reporte: ['forum_post', b.closest('[data-mensaje]').dataset.mensaje], alBloquear: (si) => { bloqueados[si ? 'add' : 'delete'](id); void pintarMensajes() } })
    })
  )
  pintarEncuesta()
}

async function pintarEncuesta() {
  const hueco = document.getElementById('temaEncuesta')
  if (!hueco) return
  if (pagina !== 1) {
    hueco.innerHTML = ''
    return
  }
  const datos = await cargarEncuesta(tema.id)
  if (!datos) {
    hueco.innerHTML = ''
    return
  }
  hueco.innerHTML = encuestaHtml(datos, puedoEditarTema())
  engancharEncuesta(hueco, tema.id, pintarEncuesta, datos)
}

const REACCIONES = [
  ['like', 'thumbsUp', 'me gusta'],
  ['love', 'heart', 'me encanta'],
  ['laugh', 'smile', 'me hace gracia'],
  ['wow', 'zap', 'me sorprende'],
]
const iconoDeReaccion = (nombre) => (icons[nombre] ? icons[nombre](14) : '')

function quienesReaccionaron(filas, perfiles) {
  const nombres = filas.map((r) => nombreDe(perfiles[r.user_id]) || 'Alguien')
  if (nombres.length > 8) return `${nombres.slice(0, 8).join(', ')} y ${nombres.length - 8} más`
  return nombres.join(', ')
}

function reaccionesHtml(m, reacciones, esMio, perfiles) {
  const mia = sesion ? reacciones.find((r) => r.user_id === sesion.user.id)?.kind : null
  return `<div class="foro-reacciones" data-reacciones="${m.id}">
    ${REACCIONES.map(([kind, icono, nombre]) => {
      const emoji = `<span class="foro-reaccion-icono" aria-hidden="true">${iconoDeReaccion(icono)}</span><span class="sr-only">${nombre}</span>`
      const deEsta = reacciones.filter((r) => r.kind === kind)
      const cuenta = deEsta.length
      const quienes = cuenta ? quienesReaccionaron(deEsta, perfiles) : ''
      if (esMio || !sesion) {
        return cuenta
          ? `<span class="foro-reaccion foro-reaccion-quieta" title="${escapeHtml(quienes)}">${emoji} ${cuenta}</span>`
          : ''
      }
      // Con gente detrás, el title dice QUIÉN; sin nadie, qué hace el botón.
      return `<button type="button" class="foro-reaccion ${mia === kind ? 'foro-reaccion-mia' : ''}"
        data-reaccion="${m.id}" data-kind="${kind}" aria-pressed="${mia === kind}"
        title="${cuenta ? escapeHtml(quienes) : mia === kind ? 'Quitar mi reacción' : 'Reaccionar'}">${emoji}${cuenta ? ` ${cuenta}` : ''}</button>`
    }).join('')}
  </div>`
}

async function marcarConectados(perfiles) {
  const { quienEstaEnLinea } = await import('./en-linea.js')
  const enLinea = await quienEstaEnLinea()
  if (!enLinea) return
  const conectados = new Set(enLinea.miembros)
  elMensajes.querySelectorAll('article[data-autor]').forEach((art) => {
    const id = art.dataset.autor
    if (!conectados.has(id) || perfiles[id]?.hide_activity) return
    const avatar = art.querySelector('.mini-avatar')
    if (avatar) {
      avatar.classList.add('avatar-conectado')
      avatar.title = 'En línea ahora'
    }
  })
}

const MS_SEGUIDO = 10 * 60 * 1000
function esSeguido(anterior, m) {
  if (!anterior || !m.author_id || anterior.author_id !== m.author_id) return false
  if (m.reply_to_id || (tema.solved_post_id && (tema.solved_post_id === m.id || tema.solved_post_id === anterior.id))) return false
  return new Date(m.created_at) - new Date(anterior.created_at) < MS_SEGUIDO
}

function mensajeHtml(m, numero, perfiles, cuentas, citadoPorId, { seguido = false, reacciones, hayReacciones, mencionados, gracias, oros }) {
  // El primer mensaje sin autor de un hilo de PokeDoc lo firma PokeDoc (1198).
  const perfil = firmaPokedoc(tema, m.author_id, numero === 1) ? PERFIL_POKEDOC : perfiles[m.author_id]
  const nombre = nombreDe(perfil)
  const citado = m.reply_to_id ? citadoPorId[m.reply_to_id] : null
  const esMio = sesion && m.author_id === sesion.user.id
  const esLaSolucion = tema.solved_post_id && tema.solved_post_id === m.id
  const puedeResolver = puedoEditarTema() && numero > 1

  const html = `
  <article class="foro-mensaje${esLaSolucion ? ' foro-mensaje-solucion' : ''}${esMio ? ' foro-mensaje-mio' : ''}${seguido ? ' foro-mensaje-seguido' : ''}" id="mensaje-${m.id}" data-mensaje="${m.id}" data-autor="${escapeHtml(m.author_id || '')}">
    <div class="foro-mensaje-autor">
      ${avatarHtml(perfil, 56)}
      <div class="foro-autor-nombre">${enlacePerfil(perfil)}</div>
      ${esMio ? '<span class="foro-chapa foro-chapa-tu">Tú</span>' : ''}
      <time class="foro-autor-hora" datetime="${escapeHtml(m.created_at || '')}" title="${escapeHtml(fechaLarga(m.created_at))}">${escapeHtml(haceCuanto(m.created_at))}${m.edited_at ? ' · editado' : ''}</time>
      ${perfil?.esPokedoc ? '<span class="foro-autor-titulo foro-autor-rangos"><span class="foro-titulo-etiqueta">Cuenta oficial</span></span>' : tituloDe(perfil, cuentas[m.author_id] || 0)}
      ${
        Number.isFinite(perfil?.forum_post_count)
          ? `<span class="foro-autor-mensajes">Mensajes: ${perfil.forum_post_count}</span>`
          : ''
      }
      ${
        gracias && m.author_id in gracias
          ? `<span class="foro-autor-mensajes">Gracias: ${gracias[m.author_id]}</span>`
          : ''
      }
      ${
        oros && oros[m.author_id] > 0
          ? `<span class="foro-autor-mensajes foro-autor-oros" title="Cursos completados con medalla de oro">${icons.trophy(12)} Oros: ${oros[m.author_id]}</span>`
          : ''
      }
    </div>
    <div class="foro-mensaje-cuerpo">
      <header class="foro-mensaje-cabecera">
        <span class="subtext foro-mensaje-hora" title="${escapeHtml(fechaLarga(m.created_at))}">${escapeHtml(haceCuanto(m.created_at))}${
          m.edited_at ? ' · editado' : ''
        }</span>
        ${chapaDeAutorDelTema(m.author_id && m.author_id === tema.author_id)}
        <button type="button" class="foro-copiar-enlace" data-copiar-enlace="${m.id}" data-num="${numero}" title="Copiar el enlace a este mensaje" aria-label="Copiar el enlace a este mensaje">${icons.link(13)}</button>
        <a class="foro-mensaje-num" href="#mensaje-${m.id}" title="Enlace a este mensaje">#${numero}</a>
        <button type="button" class="foro-mensaje-mas" data-mas-mensaje="${m.id}" aria-expanded="false" aria-label="Más opciones del mensaje">${icons.moreHorizontal(16)}</button>
      </header>
      ${esLaSolucion ? `<p class="foro-solucion-banda">${icons.checkCircle(14)} Esta respuesta resolvió el tema</p>` : ''}
      ${
        citado
          ? `<blockquote class="foro-cita">
               <a class="foro-cita-quien" href="#mensaje-${citado.id}" title="Ver el mensaje completo en su sitio">${escapeHtml(
                 nombreDe(perfiles[citado.author_id])
               )} escribió: <span class="foro-cita-salto" aria-hidden="true">↩</span></a>
               <div class="article-body">${sanitizeRichText(recortar(citado.body_html))}</div>
             </blockquote>`
          : ''
      }
      ${
        m.oculto_spam_at && !soyStaff
          ? `<p class="foro-spam-oculto" data-spam-oculto>Este mensaje está escondido mientras lo revisa el equipo.${esMio ? ' Si crees que es un error, no hace falta que hagas nada: lo verán.' : ''}</p>`
          : `${m.oculto_spam_at ? `<p class="foro-spam-oculto foro-spam-equipo" data-spam-oculto>Escondido por denuncias. <button type="button" class="foro-accion" data-spam-revisar="${m.id}" data-spam-borrar="0">Devolverlo</button> <button type="button" class="foro-accion" data-spam-revisar="${m.id}" data-spam-borrar="1">Borrarlo</button></p>` : ''}
      <div class="article-body foro-mensaje-texto" data-texto="${m.id}">${enlazarMenciones(
        sanitizeRichText(m.body_html || ''),
        mencionados
      )}</div>`
      }
      ${
        perfil?.forum_signature
          ? `<div class="foro-firma article-body">${sanitizeRichText(perfil.forum_signature)}</div>`
          : ''
      }
      <footer class="foro-mensaje-pie">
        <div class="foro-mensaje-izq">
          ${hayReacciones ? reaccionesHtml(m, reacciones, esMio, perfiles) : ''}
        </div>
        <div class="foro-mensaje-der">
          ${hayReacciones ? `<button type="button" class="foro-accion foro-reaccionar" data-mas-mensaje="${m.id}" aria-expanded="false" aria-label="Reaccionar">${icons.smile(14)}</button>` : ''}
          <button type="button" class="foro-accion" data-citar="${m.id}">${icons.quote(14)} Citar</button>
          ${
            `<details class="foro-mas">
              <summary class="foro-accion" aria-label="Más acciones">${icons.moreHorizontal(16)}</summary>
              <div class="foro-mas-menu">
                ${esMio || soyStaff ? `<button type="button" class="foro-mas-item" data-editar="${m.id}">${icons.edit(14)} Editar</button>` : ''}
                ${esMio || soyStaff ? `<button type="button" class="foro-mas-item" data-borrar="${m.id}">${icons.trash(14)} Borrar</button>` : ''}
                ${
                  puedeResolver
                    ? `<button type="button" class="foro-mas-item foro-btn-resolver" data-resolver="${m.id}">${icons.checkCircle(14)} ${
                        esLaSolucion ? 'Quitar la marca de solución' : 'Marcar como solución'
                      }</button>`
                    : ''
                }
                ${reportButtonHtml('forum_post', m.id)}
                ${sesion && !esMio && m.author_id && bloqueados ? `<button type="button" class="foro-mas-item" data-bloquear="${m.author_id}">${icons.ban(14)} Bloquear</button>` : ''}
              </div>
            </details>`
          }
        </div>
      </footer>
    </div>
  </article>`
  // De alguien que has bloqueado (1674): plegado, por si hace falta para seguir el hilo.
  return bloqueados?.has(m.author_id) ? `<details class="foro-bloqueado"><summary>${icons.ban(14)} Mensaje de alguien que has bloqueado</summary>${html}</details>` : html
}

function recortar(html) {
  const texto = String(html || '')
  return texto.length > 600 ? texto.slice(0, 600) + '…' : texto
}

// ─────────────────────────────────────────────────────────────
let citandoA = null
let citadosExtra = new Set()
// Los perfiles de la página, para nombrar a todos los citados en el aviso.
let perfilesCitados = new Map()

let menusDelForoAtados = false
function atarMenusDelForo() {
  if (menusDelForoAtados) return
  menusDelForoAtados = true
  const abiertos = () => [...document.querySelectorAll('details.foro-mas[open]')]
  document.addEventListener('click', (e) => {
    const dentro = e.target.closest('details.foro-mas')
    // Una opción del menú: hace lo suyo (su propio escuchador) y el menú se va.
    if (dentro && e.target.closest('.foro-mas-menu button, .foro-mas-menu a')) {
      dentro.removeAttribute('open')
      return
    }
    for (const d of abiertos()) if (d !== dentro) d.removeAttribute('open')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    const d = abiertos()[0]
    if (!d) return
    d.removeAttribute('open')
    d.querySelector('summary')?.focus()
  })
}

function enganchar(perfiles) {
  atarMenusDelForo()
  elMensajes.querySelectorAll('[data-mas-mensaje]').forEach((b) =>
    b.addEventListener('click', () => {
      const abierto = b.closest('.foro-mensaje')?.classList.toggle('foro-mensaje-abierto')
      b.setAttribute('aria-expanded', abierto ? 'true' : 'false')
    })
  )
  elMensajes.querySelectorAll('[data-reaccion]').forEach((b) =>
    b.addEventListener('click', () => alternarReaccion(b.dataset.reaccion, b.dataset.kind, b))
  )
  // Lo escondido por denuncias (1308): el equipo lo devuelve o lo borra.
  elMensajes.querySelectorAll('[data-spam-revisar]').forEach((b) =>
    b.addEventListener('click', async () => {
      const borrar = b.dataset.spamBorrar === '1'
      b.disabled = true
      const { error } = await supabase.rpc('foro_spam_revisar', { p_post: b.dataset.spamRevisar, p_borrar: borrar })
      if (error) { b.disabled = false; showToast('No se ha podido: ' + error.message); return }
      showToast(borrar ? 'Mensaje borrado.' : 'Mensaje devuelto: ya se ve.', 'success')
      pintarMensajes()
    })
  )
  elMensajes.querySelectorAll('[data-resolver]').forEach((b) =>
    b.addEventListener('click', () => alternarSolucion(b.dataset.resolver))
  )
  elMensajes.querySelectorAll('[data-citar]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.dataset.citar
      const autorId = elMensajes.querySelector(`[data-mensaje="${id}"]`)?.dataset.autor
      perfilesCitados = new Map(Object.entries(perfiles))
      if (citandoA && citandoA !== id && !citadosExtra.has(id)) {
        citadosExtra.add(id)
        meterCita(citaDe(id, perfiles[autorId]))
        pintarAvisoDeCita(perfiles[elMensajes.querySelector(`[data-mensaje="${citandoA}"]`)?.dataset.autor])
        if (window.matchMedia?.('(pointer: coarse)').matches) document.getElementById('respuestaForm')?.classList.remove('abierta')
        showToast(`Cita añadida (${citadosExtra.size + 1} mensajes citados).`, 'success')
        return
      }
      if (citadosExtra.has(id)) return
      citandoA = id
      pintarAvisoDeCita(perfiles[autorId])
      const ancla = citaDe(id, perfiles[autorId])
      ancla.dataset.ancla = ''
      meterCita(ancla, { arriba: true })
      if (window.matchMedia?.('(pointer: coarse)').matches) {
        // Y se queda recogida abajo, con «Citando a…» a la vista (1132).
        document.getElementById('respuestaForm')?.classList.remove('abierta')
        showToast('Citado. Toca «Citar» en otro mensaje para citarlo también, o escribe tu respuesta.')
        return
      }
      const cuadro = document.getElementById('respuestaCuerpo')
      cuadro?.focus({ preventScroll: true })
      if (cuadro) cursorAlFinal(cuadro)
    })
  )
  elMensajes.querySelectorAll('[data-borrar]').forEach((b) =>
    b.addEventListener('click', () => borrarMensaje(b.dataset.borrar))
  )
  elMensajes.querySelectorAll('[data-editar]').forEach((b) =>
    b.addEventListener('click', () => editarMensaje(b.dataset.editar))
  )
  abrirEditorSiLoPideLaUrl()
}

function abrirEditorSiLoPideLaUrl() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('editar') !== 'primero') return
  if (Number(params.get('p') || 1) !== 1) return
  const primero = elMensajes.querySelector('[data-editar]')
  if (!primero) return
  params.delete('editar')
  const limpia = window.location.pathname + (params.toString() ? `?${params}` : '')
  window.history.replaceState(null, '', limpia)
  primero.click()
  primero.closest('article')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function editarMensaje(postId) {
  const caja = elMensajes.querySelector(`[data-texto="${postId}"]`)
  if (!caja || caja.dataset.editando === '1') return
  caja.dataset.editando = '1'

  const { data: mensaje } = await supabase.from('forum_posts').select('body_html').eq('id', postId).maybeSingle()
  const original = mensaje?.body_html || ''

  const [{ richTextToolbarHtml, initRichTextEditor }, { uploadGuideImage }] = await Promise.all([
    import('./richtext-editor.js'),
    import('./app.js'),
  ])

  const antes = caja.innerHTML
  caja.innerHTML = `
    <div class="rte-wrap rte-compacta">
      <div class="rte-toolbar" id="editarBarra-${postId}"></div>
      <div class="rte-surface" id="editarCuerpo-${postId}"></div>
    </div>
    <div class="foro-form-acciones">
      <button type="button" class="btn-primary" data-guardar-edicion="${postId}">Guardar</button>
      <button type="button" class="btn-secondary" data-cancelar-edicion="${postId}">Cancelar</button>
    </div>`

  const barra = document.getElementById(`editarBarra-${postId}`)
  barra.innerHTML = richTextToolbarHtml()
  const superficieEdicion = document.getElementById(`editarCuerpo-${postId}`)
  let html = original
  initRichTextEditor({
    toolbarEl: barra,
    surfaceEl: superficieEdicion,
    initialHtml: original,
    onChange: (nuevo) => {
      html = nuevo
    },
    uploadImage: (file) => uploadGuideImage(sesion.user.id, file),
  })
  engancharAutocompletarMenciones(superficieEdicion)

  const cerrar = () => {
    caja.dataset.editando = ''
    caja.innerHTML = antes
  }
  caja.querySelector('[data-cancelar-edicion]').addEventListener('click', cerrar)

  caja.querySelector('[data-guardar-edicion]').addEventListener('click', async (e) => {
    const limpio = sanitizeRichText(html || document.getElementById(`editarCuerpo-${postId}`).innerHTML)
    if (limpio.replace(/<[^>]*>/g, '').trim().length < 2) {
      showToast('El mensaje no puede quedarse vacío. Si querías quitarlo, bórralo.')
      return
    }
    e.target.disabled = true
    const { error } = await supabase.from('forum_posts').update({ body_html: limpio }).eq('id', postId)
    e.target.disabled = false
    if (error) {
      showToast('No se ha podido guardar: ' + error.message)
      return
    }
    caja.dataset.editando = ''
    await pintarMensajes()
    showToast('Guardado.', 'success')
  })
}

function pintarAvisoDeCita(perfil, nombre) {
  const aviso = document.getElementById('respondiendoA')
  if (!aviso) return
  aviso.classList.toggle('hidden', !citandoA)
  const quien = aviso.querySelector('[data-quien]')
  if (!quien) return
  const primero = nombre || (perfil ? nombreDe(perfil) : 'un mensaje')
  const otros = [...citadosExtra].map((id) => {
    const autor = elMensajes.querySelector(`[data-mensaje="${id}"]`)?.dataset.autor
    return nombreDe(perfilesCitados.get(autor))
  })
  const todos = [primero, ...otros]
  quien.textContent = todos.length > 1 ? `${todos.slice(0, -1).join(', ')} y ${todos[todos.length - 1]}` : primero
}

async function alternarReaccion(postId, kind, boton) {
  if (!sesion) {
    showToast('Entra con tu cuenta para reaccionar a un mensaje.')
    return
  }
  const laMia = boton.getAttribute('aria-pressed') === 'true'
  const yaTeniaAlguna = !!boton.closest('.foro-reacciones')?.querySelector('.foro-reaccion-mia')
  const { error } = laMia
    ? await supabase.from('forum_post_reactions').delete().eq('post_id', postId).eq('user_id', sesion.user.id)
    : await supabase
        .from('forum_post_reactions')
        .upsert({ post_id: postId, user_id: sesion.user.id, kind }, { onConflict: 'post_id,user_id' })

  if (error) {
    const propio = /row-level security/i.test(error.message || '')
    showToast(propio ? 'No puedes reaccionar a tu propio mensaje.' : 'No se ha podido: ' + error.message)
    return
  }
  if (!laMia && !yaTeniaAlguna) {
    const autor = boton.closest('article[data-mensaje]')?.dataset.autor
    createNotification({
      recipientId: autor,
      actorId: sesion.user.id,
      type: 'forum_reaction',
      title: `Han reaccionado a tu mensaje: ${REACCIONES.find(([k]) => k === kind)?.[2] || ''}`.trim(),
      body: tema.title,
      link: `${urlTema(tema.id)}#mensaje-${postId}`,
    }).catch(() => {})
  }
  await pintarMensajes()
}

async function respuestaUtilHtml(lista, perfiles) {
  let m = lista.find((x) => x.id === tema.solved_post_id)
  if (!m) {
    const { data } = await supabase.from('forum_posts').select('id, author_id, body_html').eq('id', tema.solved_post_id).maybeSingle()
    m = data
  }
  if (!m) return ''
  const quien = perfiles[m.author_id] || (await perfilesPorId([m.author_id]))[m.author_id] || {}
  const nombre = quien.display_name || quien.username || 'Alguien'
  return `<aside class="foro-util" aria-label="Respuesta útil">
      <p class="foro-util-cabeza">${icons.checkCircle(16)}<b>Respuesta útil</b><span>de ${escapeHtml(nombre)}</span></p>
      <div class="foro-util-cuerpo article-body">${sanitizeRichText(m.body_html || '')}</div>
      <a class="foro-util-ir" href="#mensaje-${escapeHtml(m.id)}" data-ir-mensaje="${escapeHtml(m.id)}">Ver en el hilo ›</a>
    </aside>`
}

async function alternarSolucion(postId) {
  const cambios = { solved_post_id: tema.solved_post_id === postId ? null : postId }
  const { error } = await supabase.from('forum_threads').update(cambios).eq('id', tema.id)
  if (error) {
    const faltaColumna = /solved_post_id/.test(error.message || '')
    showToast(
      faltaColumna
        ? 'Falta ejecutar supabase-migration-foro-extras.sql en el SQL Editor de Supabase.'
        : 'No se ha podido: ' + error.message
    )
    return
  }
  Object.assign(tema, cambios)
  await pintarMensajes()
  showToast(cambios.solved_post_id ? 'Marcado como la solución.' : 'Marca quitada.', 'success')
}

async function borrarMensaje(postId) {
  if (!confirm('¿Borrar este mensaje?')) return
  const { error } = await supabase.from('forum_posts').delete().eq('id', postId)
  if (error) {
    showToast('No se ha podido borrar: ' + error.message)
    return
  }
  const { data } = await supabase.from('forum_threads').select('post_count').eq('id', tema.id).maybeSingle()
  if (data) tema.post_count = data.post_count
  await pintarMensajes()
}

async function montarRespuesta() {
  if (tema.is_locked && !soyStaff) {
    elResponder.innerHTML = `<p class="empty-state">${icons.lock(14)} Este tema está cerrado. Ya no se puede responder.</p>`
    return
  }
  if (!sesion) {
    elResponder.innerHTML = `<p class="empty-state"><a href="/auth.html">Entra con tu cuenta</a> para responder.</p>`
    return
  }

  const [{ richTextToolbarHtml, initRichTextEditor }, { uploadGuideImage }] = await Promise.all([
    import('./richtext-editor.js'),
    import('./app.js'),
  ])

  elResponder.innerHTML = `
    <form class="simple-card foro-form" id="respuestaForm">
      <p class="foro-respondiendo hidden" id="respondiendoA">
        ${icons.quote(13)} Citando a <strong data-quien>un mensaje</strong>.
        <button type="button" class="link-btn" id="btnQuitarCita">Quitar la cita</button>
      </p>
      <div class="rte-wrap rte-compacta">
        <div class="rte-toolbar" id="respuestaBarra"></div>
        <div class="rte-surface" id="respuestaCuerpo"></div>
      </div>
      <div class="foro-previa hidden" id="respuestaPrevia">
        <span class="foro-previa-eti">Así se va a ver</span>
        <div class="article-body foro-mensaje-texto" id="respuestaPreviaCuerpo"></div>
      </div>
      <div class="foro-form-acciones">
        <button type="submit" class="btn-primary" id="btnResponder">${icons.send(14)} Responder</button>
        <button type="button" class="btn-secondary" id="btnVistaPrevia">${icons.eye(14)} Vista previa</button>
      </div>
    </form>`

  const barra = document.getElementById('respuestaBarra')
  barra.innerHTML = richTextToolbarHtml()
  const superficie = document.getElementById('respuestaCuerpo')
  let cuerpoHtml = borradoSalvado.leer()
  initRichTextEditor({
    toolbarEl: barra,
    surfaceEl: superficie,
    initialHtml: cuerpoHtml,
    placeholder: 'Escribe tu respuesta…',
    onChange: (html) => {
      cuerpoHtml = html
      borradoSalvado.guardar(html)
      if (vistaPreviaAbierta) pintarVistaPrevia(html)
    },
    uploadImage: (file) => uploadGuideImage(sesion.user.id, file),
  })
  engancharAutocompletarMenciones(superficie)
  if (cuerpoHtml) showToast('Hemos recuperado lo que estabas escribiendo.')

  document.getElementById('btnVistaPrevia').addEventListener('click', () => {
    vistaPreviaAbierta = !vistaPreviaAbierta
    const caja = document.getElementById('respuestaPrevia')
    caja.classList.toggle('hidden', !vistaPreviaAbierta)
    document.getElementById('btnVistaPrevia').classList.toggle('activo', vistaPreviaAbierta)
    if (vistaPreviaAbierta) pintarVistaPrevia(cuerpoHtml || superficie.innerHTML)
  })

  document.getElementById('btnQuitarCita').addEventListener('click', () => {
    superficie.querySelectorAll('blockquote[data-ancla]').forEach((q) => q.remove())
    superficie.dispatchEvent(new Event('input', { bubbles: true }))
    citandoA = null
    pintarAvisoDeCita()
  })

  const formulario = document.getElementById('respuestaForm')
  formulario.addEventListener('focusin', () => formulario.classList.add('abierta'))
  const conAlgo = () => !superficie.classList.contains('rte-vacia')
  const abrirSiHayAlgo = () => { if (conAlgo()) formulario.classList.add('abierta') }
  superficie.addEventListener('input', abrirSiHayAlgo)
  abrirSiHayAlgo()
  const enMovil = () => window.matchMedia?.('(max-width: 900px)').matches
  const recoger = () => {
    if (formulario.contains(document.activeElement)) document.activeElement.blur()
    formulario.classList.remove('abierta')
  }
  let abiertaDesde = 0
  formulario.addEventListener('focusin', () => {
    abiertaDesde = Date.now()
    if (enMovil()) requestAnimationFrame(() => {
      const r = formulario.getBoundingClientRect()
      if (r.top > window.innerHeight || r.bottom < 0) formulario.scrollIntoView({ block: 'end' })
    })
  })
  document.addEventListener('click', (e) => {
    if (!formulario.isConnected || formulario.contains(e.target) || e.target.closest?.('dialog')) return
    if (enMovil() && Date.now() - abiertaDesde < 700) return
    if (conAlgo() && !enMovil()) return
    formulario.classList.remove('abierta')
  })
  let ultimaY = window.scrollY
  window.addEventListener('scroll', () => {
    const y = window.scrollY
    if (Math.abs(y - ultimaY) < 32) return
    const sube = y < ultimaY
    ultimaY = y
    if (!sube || !enMovil() || !formulario.isConnected || !formulario.classList.contains('abierta')) return
    if (Date.now() - abiertaDesde < 1200) return
    recoger()
  }, { passive: true })

  let enviando = false
  document.getElementById('respuestaForm').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (enviando) return
    const cuadroDe = document.getElementById('respuestaCuerpo')
    const cuerpo = sanitizeRichText(cuadroDe.querySelector('blockquote[data-ancla]') ? sinAncla(cuadroDe) : cuerpoHtml || cuadroDe.innerHTML)
    if (cuerpo.replace(/<[^>]*>/g, '').trim().length < 2) {
      showToast('Escribe algo antes de enviar.')
      return
    }

    enviando = true

    const cuadro = document.getElementById('respuestaCuerpo')
    const escrito = { html: cuadro.innerHTML, cuerpoHtml, citandoA }
    const [perfilMio] = Object.values(await perfilesPorId([sesion.user.id]))
    const provisional = document.createElement('article')
    provisional.className = 'foro-mensaje foro-mensaje-mio foro-mensaje-enviando'
    provisional.setAttribute('aria-busy', 'true')
    provisional.innerHTML = `
    <div class="foro-mensaje-autor">${avatarHtml(perfilMio, 56)}<div class="foro-autor-nombre">${escapeHtml(nombreDe(perfilMio))}</div><time class="foro-autor-hora">enviando…</time></div>
    <div class="foro-mensaje-cuerpo"><div class="article-body foro-mensaje-texto">${cuerpo}</div></div>`
    elMensajes.appendChild(provisional)
    cuadro.innerHTML = '<p><br></p>'
    cuerpoHtml = ''
    provisional.scrollIntoView({ block: 'nearest' })

    const { error } = await supabase.from('forum_posts').insert({
      thread_id: tema.id,
      author_id: sesion.user.id,
      body_html: cuerpo,
      reply_to_id: citandoA,
    })

    enviando = false
    if (error) {
      provisional.remove()
      cuadro.innerHTML = escrito.html
      cuerpoHtml = escrito.cuerpoHtml
      citandoA = escrito.citandoA
      showToast('No se ha podido publicar: ' + error.message, 'error')
      return
    }

    await avisar(cuerpo)
    marcarLeido(sesion.user.id, tema.id)
    citandoA = null
    citadosExtra = new Set()
    borradoSalvado.borrar()
    pintarAvisoDeCita()

    const { data } = await supabase.from('forum_threads').select('post_count').eq('id', tema.id).maybeSingle()
    if (data) tema.post_count = data.post_count
    pagina = Math.max(1, Math.ceil((tema.post_count || 1) / PAGINA))
    await pintarMensajes()
    provisional.remove()
    showToast('Publicado.', 'success')
  })
}

let vistaPreviaAbierta = false

let previaEnCurso = 0
function pintarVistaPrevia(html) {
  const caja = document.getElementById('respuestaPreviaCuerpo')
  if (!caja) return
  const limpio = sanitizeRichText(html || '')
  if (!limpio.replace(/<[^>]*>/g, '').trim()) {
    caja.innerHTML = '<p class="subtext">Todavía no has escrito nada.</p>'
    return
  }
  caja.innerHTML = limpio

  const mio = ++previaEnCurso
  perfilesMencionados(limpio)
    .then((gente) => {
      // Si se ha seguido escribiendo, esta respuesta ya no vale.
      if (mio !== previaEnCurso || !gente.length) return
      caja.innerHTML = enlazarMenciones(limpio, porNombre(gente))
    })
    .catch(() => {})
}

const borradoSalvado = {
  clave: () => `pokedoc-borrador-tema-${temaId}`,
  leer() {
    try {
      return sessionStorage.getItem(this.clave()) || ''
    } catch {
      return ''
    }
  },
  guardar(html) {
    try {
      if (!String(html || '').replace(/<[^>]*>/g, '').trim()) sessionStorage.removeItem(this.clave())
      else sessionStorage.setItem(this.clave(), html)
    } catch {
    }
  },
  borrar() {
    try {
      sessionStorage.removeItem(this.clave())
    } catch {}
  },
}

function engancharCitarSeleccion() {
  let boton = null

  const quitar = () => {
    boton?.remove()
    boton = null
  }

  document.addEventListener('selectionchange', () => {
    if (!boton) return
    if (boton.matches(':hover')) return
    if ((window.getSelection()?.toString().trim() || '') === boton.dataset.cita) return
    quitar()
  })

  elMensajes.addEventListener('mouseup', (e) => {
    const sel = window.getSelection()
    const texto = sel?.toString().trim()
    if (!texto || texto.length < 3) return quitar()

    const dentro = e.target.closest?.('[data-texto]')
    if (!dentro) return quitar()

    quitar()
    boton = document.createElement('button')
    boton.type = 'button'
    boton.className = 'foro-citar-flotante'
    boton.innerHTML = `${icons.quote(13)} Citar esto`
    boton.dataset.cita = texto
    boton.style.left = `${e.pageX}px`
    boton.style.top = `${e.pageY + 10}px`
    const quien = dentro.closest('.foro-mensaje')?.querySelector('.foro-autor-nombre')?.textContent.trim()
    boton.addEventListener('click', () => {
      citarTexto(texto, dentro.dataset.texto, quien)
      quitar()
    })
    document.body.appendChild(boton)
  })
}

function citaDe(id, perfil) {
  return citaDeMensaje({ id, nombre: nombreDe(perfil), cuerpo: elMensajes.querySelector(`[data-texto="${id}"]`) })
}

function meterCita(cita, { arriba = false } = {}) {
  const superficie = document.getElementById('respuestaCuerpo')
  if (!superficie) return
  const hueco = document.createElement('p')
  hueco.innerHTML = '<br>'
  if (arriba) {
    superficie.querySelectorAll('blockquote[data-ancla]').forEach((q) => q.remove())
    // Con la caja vacía ya hay un renglón en blanco: no se pone otro.
    const primero = superficie.firstElementChild
    const vacio = primero?.tagName === 'P' && !primero.textContent.trim() && !primero.querySelector('img')
    if (vacio) superficie.prepend(cita)
    else superficie.prepend(cita, hueco)
  } else superficie.append(cita, hueco)
  superficie.dispatchEvent(new Event('input', { bubbles: true }))
}

function sinAncla(superficie) {
  const copia = superficie.cloneNode(true)
  copia.querySelectorAll('blockquote[data-ancla]').forEach((q) => {
    const sig = q.nextElementSibling
    if (sig?.tagName === 'P' && !sig.textContent.trim() && !sig.querySelector('img')) sig.remove()
    q.remove()
  })
  return copia.innerHTML
}

function cursorAlFinal(el) {
  const sel = window.getSelection()
  if (!sel) return
  const r = document.createRange()
  r.selectNodeContents(el)
  r.collapse(false)
  sel.removeAllRanges()
  sel.addRange(r)
}

function citarTexto(texto, postId, quien, { anclar = true, enfocar = true } = {}) {
  const superficie = document.getElementById('respuestaCuerpo')
  if (!superficie) {
    showToast('Entra con tu cuenta para poder citar.')
    return
  }
  if (anclar) {
    superficie.querySelectorAll('blockquote[data-ancla]').forEach((q) => delete q.dataset.ancla)
    citandoA = postId || null
    pintarAvisoDeCita(null, quien)
  }

  const cita = document.createElement('blockquote')
  cita.textContent = texto
  const hueco = document.createElement('p')
  hueco.innerHTML = '<br>'
  if (anclar) superficie.prepend(cita, hueco)
  else superficie.append(cita, hueco)
  superficie.dispatchEvent(new Event('input', { bubbles: true }))
  if (!enfocar) return
  superficie.focus()
  hueco.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function avisar(cuerpo) {
  const destinatarios = new Set()
  const citados = new Set()
  if (tema.author_id && tema.author_id !== sesion.user.id) destinatarios.add(tema.author_id)
  const idsCitados = [citandoA, ...citadosExtra].filter(Boolean)
  if (idsCitados.length) {
    const { data } = await supabase.from('forum_posts').select('author_id').in('id', idsCitados)
    for (const fila of data || []) {
      if (fila.author_id && fila.author_id !== sesion.user.id) {
        destinatarios.add(fila.author_id)
        citados.add(fila.author_id)
      }
    }
  }

  const mencionados = await perfilesMencionados(cuerpo || '', { avisar: true })
  mencionados.forEach((p) => {
    if (p.id !== sesion.user.id) destinatarios.add(p.id)
  })

  await Promise.all(
    [...destinatarios].map((uid) =>
      createNotification({
        recipientId: uid,
        actorId: sesion.user.id,
        type: 'forum_reply',
        // El aviso dice POR QUÉ te llega: mención > cita > respuesta.
        title: mencionados.some((p) => p.id === uid)
          ? 'Te han mencionado en el foro'
          : citados.has(uid)
            ? 'Te han citado en el foro'
            : 'Te han respondido en el foro',
        body: tema.title,
        link: urlTema(tema.id),
      })
    )
  )

  const { data: mio } = await supabase
    .from('forum_posts')
    .select('id')
    .eq('thread_id', tema.id)
    .eq('author_id', sesion.user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (mio?.id) await avisarSuscritos(tema.id, mio.id, tema.title, destinatarios)
}

async function paginaDelMensaje(postId) {
  const { data: post } = await supabase.from('forum_posts').select('created_at').eq('id', postId).maybeSingle()
  if (!post) return null
  const { count } = await supabase
    .from('forum_posts')
    .select('*', { count: 'exact', head: true })
    .eq('thread_id', tema.id)
    .lt('created_at', post.created_at)
  return Math.floor((count || 0) / PAGINA) + 1
}

function destellar(postId) {
  const el = document.getElementById(`mensaje-${postId}`)
  if (!el) return false
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el.classList.remove('foro-mensaje-destello')
  void el.offsetWidth
  el.classList.add('foro-mensaje-destello')
  return true
}

async function irAlMensaje(postId) {
  if (destellar(postId)) return
  const destino = await paginaDelMensaje(postId)
  if (!destino || destino === pagina) return
  pagina = destino
  const url = new URL(window.location.href)
  url.searchParams.set('p', String(pagina))
  window.history.replaceState({}, '', url)
  await pintarMensajes()
  destellar(postId)
}

function cifraDelTema() {
  const total = Number(tema.post_count) || 1
  for (const art of elMensajes.querySelectorAll('.foro-mensaje')) {
    if (art.getBoundingClientRect().bottom <= 130) continue
    const n = Number(art.querySelector('.foro-mensaje-num')?.textContent.replace('#', ''))
    if (n) return `${n} de ${total}`
    break
  }
  return `${total} ${total === 1 ? 'mensaje' : 'mensajes'}`
}

function marcarRayaDeNuevos() {
  elMensajes.querySelector('.foro-raya-nuevos')?.remove()
  if (!lecturaPrevia || !sesion) return
  const primero = listaPintada.find((m) => m.created_at > lecturaPrevia && m.author_id !== sesion.user.id)
  const el = primero && document.getElementById(`mensaje-${primero.id}`)
  if (el) el.insertAdjacentHTML('beforebegin', '<p class="foro-raya-nuevos"><span>Nuevo desde tu última visita</span></p>')
}

let botonDeNuevos = null
async function contarNuevos(referencia) {
  if (!referencia || !sesion) return
  const { count } = await supabase
    .from('forum_posts')
    .select('id', { count: 'exact', head: true })
    .eq('thread_id', tema.id)
    .gt('created_at', referencia)
    .neq('author_id', sesion.user.id)
  if (!count) return
  botonDeNuevos = {
    texto: `${count} ${count === 1 ? 'nuevo' : 'nuevos'} ↓`,
    alPulsar: () => {
      barraTema?.ponerAccion(null)
      botonDeNuevos = null
      irAlPrimerNoLeido(referencia).catch(() => {})
    },
  }
  barraTema?.ponerAccion(botonDeNuevos)
}

async function irAlPrimerNoLeido(referencia) {
  let q = supabase
    .from('forum_posts')
    .select('id')
    .eq('thread_id', tema.id)
    .order('created_at', { ascending: true })
    .limit(1)
  if (referencia) q = q.gt('created_at', referencia)
  const { data } = await q
  if (data?.[0]?.id) await irAlMensaje(data[0].id)
}

function abrirEscalera(html) {
  document.querySelector('.foro-modal-escalera')?.remove()
  const overlay = document.createElement('div')
  overlay.className = 'modal-overlay foro-modal-escalera'
  overlay.innerHTML = `
    <div class="modal-box" role="dialog" aria-modal="true" aria-label="Niveles y rangos">
      <button type="button" class="modal-close" aria-label="Cerrar">✕</button>
      ${html}
    </div>`
  document.body.appendChild(overlay)
  const cerrar = () => overlay.remove()
  overlay.querySelector('.modal-close').addEventListener('click', cerrar)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrar()
  })
  document.addEventListener(
    'keydown',
    function alEscape(e) {
      if (e.key !== 'Escape') return
      cerrar()
      document.removeEventListener('keydown', alEscape)
    }
  )
}

elMensajes.addEventListener('click', (e) => {
  const nivelBtn = e.target.closest('[data-ver-niveles]')
  if (nivelBtn) return abrirEscalera(levelLadderHtml(Number(nivelBtn.dataset.verNiveles) || 0, { ajeno: true }))
  const rangoBtn = e.target.closest('[data-ver-colaborador]')
  if (rangoBtn) return abrirEscalera(tierLadderHtml(Number(rangoBtn.dataset.verColaborador) || 0, { ajeno: true }))
})

elMensajes.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-copiar-enlace]')
  if (!btn) return
  const p = Math.max(1, Math.ceil(Number(btn.dataset.num || 1) / PAGINA))
  const url = new URL(urlTema(tema.id, p), window.location.origin)
  url.hash = `mensaje-${btn.dataset.copiarEnlace}`
  navigator.clipboard
    .writeText(url.toString())
    .then(() => showToast('Enlace copiado.', 'success'))
    .catch(() => showToast('No se ha podido copiar el enlace.'))
})

window.addEventListener('hashchange', () => {
  const id = window.location.hash.match(/^#mensaje-(.+)$/)?.[1]
  if (id && tema) irAlMensaje(decodeURIComponent(id))
})

// ─────────────────────────────────────────────────────────────
async function init() {
  if (!temaId) {
    elMensajes.innerHTML = `<p class="empty-state">No se ha dicho qué tema abrir.</p>`
    return
  }
  sesion = await getSession()
  if (sesion) bloqueados = await import('./bloqueos.js').then((x) => x.misBloqueados(sesion.user.id)).catch(() => null)
  if (sesion) soyStaff = await esDelEquipo(sesion)

  if (!(await cargar())) return

  const quiereNuevo = params.get('nuevo') === '1' && !!sesion
  const referenciaDe = (marcas) => (marcas ? [marcas.porTema[tema.id], marcas.todoHasta].filter(Boolean).sort().pop() || null : undefined)
  const marcasP = sesion ? marcasDeLectura(sesion.user.id).catch(() => null) : Promise.resolve(null)
  let referencia = null
  if (quiereNuevo) {
    referencia = referenciaDe(await marcasP) ?? null
    lecturaPrevia = referencia
  }

  await pintarMensajes()
  if (!quiereNuevo && sesion) {
    const ref = referenciaDe(await marcasP)
    if (ref !== undefined) {
      lecturaPrevia = ref
      marcarRayaDeNuevos()
      contarNuevos(ref).catch(() => {})
    }
  }
  await montarRespuesta()
  engancharCitarSeleccion()

  const enlazado = window.location.hash.match(/^#mensaje-(.+)$/)?.[1]
  if (quiereNuevo) irAlPrimerNoLeido(referencia).catch(() => {})
  else if (enlazado) irAlMensaje(decodeURIComponent(enlazado)).catch(() => {})

  if (sesion) marcarLeido(sesion.user.id, tema.id)

  supabase.rpc('forum_ver_tema', { p_thread: tema.id }).then(
    () => {},
    () => {}
  )

  import('./vivo.js')
    .then(({ escuchar }) => {
      escuchar({
        nombre: `tema-${tema.id}`,
        tablas: [{ tabla: 'forum_posts', filtro: `thread_id=eq.${tema.id}`, evento: 'INSERT' }],
        alCambiar: () => pintarMensajes(),
      })
    })
    .catch(() => {})
}

init().catch(() => {
  elMensajes.innerHTML = `<p class="empty-state">No se ha podido cargar el tema.</p>`
})
