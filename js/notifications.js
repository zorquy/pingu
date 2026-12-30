import { supabase } from './supabase.js'
import { icons } from './icons.js'
import { anotarEnPestania } from './pestania.js'
import { avisosSinSeccion, avisosDeEstaPagina, entraEnLoNuevo } from './numeros-seccion.js'
import { esqueletoFilas } from './html.js'

const llegada = typeof window === 'undefined' || !window.location ? null : { pathname: window.location.pathname, search: window.location.search, host: window.location.host }

export const NOTIFICATION_TYPES = {
  // 1705: no salen en la campana (los cuenta el sobre); aquí se apaga que suenen en el móvil o el navegador.
  private_message: 'Mensajes privados',
  forum_mention: 'Cuando te mencionan con @tunombre',
  guide_comment: 'Comentarios en tus guías',
  comment_reply: 'Respuestas a tus comentarios',
  guide_helpful: 'Cuando a alguien le sirve tu guía o le gusta tu noticia',
  guide_suggestion: 'Correcciones que te sugieren',
  guide_suggestion_accepted: 'Cuando aceptan tu corrección',
  guide_request_fulfilled: 'Cuando se escribe una guía que pediste',
  forum_reply: 'Respuestas en tus temas del foro',
  forum_reaction: 'Reacciones a tus mensajes del foro',
  // 1319: la respuesta que escribiste resolvió una duda (+15 XP).
  forum_solucion: 'Cuando tu respuesta resuelve una duda',
  new_follower: 'Nuevos seguidores',
  followed_guide_published: 'Guías nuevas de quien sigues',
  // 1574: un creador que sigues cuelga un post con PokeDoc.
  creador_post: 'Posts nuevos de los creadores que sigues',
  guide_approved: 'Tu guía ha sido aprobada',
  guide_rejected: 'Tu guía ha sido rechazada',
  torneo_ronda: 'Cuando empieza tu ronda de torneo',
  // El tablón (878): lo que escribe quien organiza durante el torneo.
  torneo_aviso: 'Avisos del organizador durante un torneo',
  torneo_partida: 'Tu partida: check-in, rival que reporta, mesa resuelta',
  torneo_final: 'Cuando termina un torneo que has jugado',
  torneo_cancelado: 'Si se cancela un torneo en el que estás',
  torneo_recordatorio: 'Aviso de que tu torneo va a empezar',
  torneo_plaza: 'Cuando la lista de espera te da plaza',
  torneo_jornada: 'La víspera de cada jornada de tu liga',
  torneo_apertura: 'Torneos nuevos con inscripciones abiertas',
  // Solo le llega a quien organiza o arbitra un torneo.
  torneo_juez: 'Cuando llaman a un juez en un torneo tuyo',
  // Solo a quien organiza (1554): su torneo no empezó a su hora o se canceló solo.
  torneo_sin_empezar: 'Cuando un torneo tuyo no empieza a su hora',
  trade_match: 'Cuando alguien da una carta que buscas',
  trade_match_seguido: 'Cuando alguien a quien sigues da una carta que buscas',
  // El otro lado (1510): alguien apunta en «La quiero» una carta que das.
  trade_busca: 'Cuando alguien busca una carta que das',
  // Lo manda una tienda desde su Panel (1089), uno por carta y tienda.
  tienda_la_tiene: 'Cuando una tienda tiene una carta que buscas',
  // Lo que cuenta una tienda que sigues (1432), una por semana como mucho.
  tienda_novedad: 'Novedades de las tiendas que sigues',
  // Cada paso de una compra a una tienda (1250): oferta, respuesta, envío.
  tienda_oferta: 'Tus compras a tiendas: ofertas, respuestas y envíos',
  // «Pedir fotos» (1251): te las piden, o ya están.
  tienda_fotos: 'Tus compras a tiendas: ofertas, respuestas y envíos',
  // Te han valorado o te han contestado (1750), y el recordatorio de los tres días.
  valoracion: 'Valoraciones: lo que dicen de ti, y cuando te toca valorar',
  valorar: 'Valoraciones: lo que dicen de ti, y cuando te toca valorar',
  // El lunes de PokeDoc (794): lo manda netlify/functions/lunes.mjs.
  resumen_lunes: 'El resumen de tu semana, los lunes',
  // Lo que el equipo manda a todo el mundo desde /admin → Avisos (1120).
  aviso_equipo: 'Novedades y avisos del equipo de PokeDoc',
  // «Tu 2026 en PokeDoc ya está aquí» (1522): una vez, el 15 de diciembre.
  tu_anio: 'Tu año en PokeDoc, en diciembre',
  // La víspera de un evento al que vas (1415): quién allí da lo que buscas.
  evento_vispera: 'La víspera de un evento al que vas: quién lleva lo que buscas',
  // 1706: con algo tuyo, uno al día entre todos (`avisos_para_volver`).
  carta_sube: 'Cuando sube mucho una carta tuya',
  carta_baja: 'Cuando baja mucho una carta que quieres',
  trade_redondo: 'Cambio redondo: da una que buscas y busca una que das',
  set_casi: 'Cuando te faltan pocas para acabar una expansión',
  reto_dia: 'Los retos de hoy y tu racha',
  liga_cierra: 'Cuando va a cerrar la liga de la semana',
  invitado_premio: 'Cuando alguien que invitaste juega su primer reto',
}

export const EMAIL_TYPES = {
  private_message: 'Mensajes privados',
  comment_reply: 'Respuestas a tus comentarios',
  forum_reply: 'Respuestas en temas que sigues',
  forum_mention: 'Cuando te mencionan con @tunombre',
  new_follower: 'Seguidores nuevos',
  guide_approved: 'Cuando se aprueba tu guía',
  guide_rejected: 'Cuando tu guía necesita cambios',
  weekly_digest: 'El resumen semanal de la comunidad',
  vuelve: 'Si llevas semanas sin entrar, lo que te has perdido',
  tu_mes: 'Tu mes en cartas, el día 1 de cada mes',
  tu_anio: 'Tu año en PokeDoc, en diciembre',
  torneo_partida: 'Tu partida: rival que reporta, mesa resuelta',
  torneo_recordatorio: 'Aviso de que tu torneo va a empezar',
  torneo_cancelado: 'Si se cancela un torneo en el que estás',
  torneo_plaza: 'Cuando la lista de espera te da plaza',
  torneo_jornada: 'La víspera de cada jornada de tu liga',
  torneo_ronda: 'Cuando empieza tu ronda',
  torneo_aviso: 'Avisos del organizador durante un torneo',
  torneo_final: 'Cuando termina un torneo que has jugado',
  torneo_juez: 'Cuando llaman a un juez en un torneo tuyo',
}

export const EMAIL_TYPES_EQUIPO = {
  guide_submitted: 'Guías nuevas para revisar',
  collab_application: 'Cuando alguien se ofrece a colaborar',
}

export async function createNotification({ recipientId, actorId, type, title, body = null, link = null }) {
  if (!recipientId || recipientId === actorId) return
  const { data: recipient } = await supabase.from('user_profiles').select('notification_prefs_disabled').eq('id', recipientId).single()
  if ((recipient?.notification_prefs_disabled || []).includes(type)) return
  const { error } = await supabase.from('user_notifications').insert({ recipient_id: recipientId, type, title, body, link })
  if (error) console.error('No se pudo crear la notificación:', error.message)
}

async function adminIds() {
  const { data, error } = await supabase.from('user_profiles').select('id').eq('is_admin', true)
  if (error) return []
  return (data || []).map((p) => p.id)
}

export async function notifyGuideComment({ guideAuthorId, actorId, guideTitle, guideSlug, replyToAuthorId = null, esNoticia = false }) {
  const link = `/guia/${guideSlug}`
  const enviados = new Set([actorId])

  if (replyToAuthorId && !enviados.has(replyToAuthorId)) {
    enviados.add(replyToAuthorId)
    await createNotification({
      recipientId: replyToAuthorId,
      actorId,
      type: 'comment_reply',
      title: 'Te han respondido a un comentario',
      body: guideTitle,
      link,
    })
  }

  if (esNoticia) return

  // Sin autor es una guía oficial: la lleva el equipo.
  const destinos = guideAuthorId ? [guideAuthorId] : await adminIds()
  for (const id of destinos) {
    if (enviados.has(id)) continue
    enviados.add(id)
    await createNotification({
      recipientId: id,
      actorId,
      type: 'guide_comment',
      title: guideAuthorId ? 'Nuevo comentario en tu guía' : 'Nuevo comentario en una guía de PokeDoc',
      body: guideTitle,
      link,
    })
  }
}

export async function renderNotificationBell(session) {
  if (!session) return
  const navRight = document.querySelector('.nav-right')
  const navUser = document.getElementById('nav-user')
  if (!navRight || !navUser || document.getElementById('navBell')) return

  const wrap = document.createElement('div')
  wrap.className = 'nav-bell-wrap'
  wrap.id = 'navBell'
  wrap.innerHTML = `
    <button type="button" class="nav-bell-btn" id="navBellBtn" aria-label="Notificaciones">
      ${icons.bell(19)}<span class="nav-bell-badge hidden" id="navBellBadge">0</span>
    </button>
    <div class="nav-bell-dropdown hidden" id="navBellDropdown">
      <div class="nav-bell-header">
        <strong>Notificaciones</strong>
        <button type="button" id="navBellMarkAll">Marcar todas como leídas</button>
      </div>
      <div id="navBellList">${esqueletoFilas(3)}</div>
      <a class="nav-bell-pie" href="/avisos">Ver todos los avisos</a>
    </div>`
  navRight.insertBefore(wrap, navUser)

  async function loadNotifications() {
    const { data } = await supabase
      .from('user_notifications')
      .select('*')
      .eq('recipient_id', session.user.id)
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .limit(60)
    return data || []
  }

  async function leerLasDeAqui(notifications) {
    if (document.visibilityState === 'hidden') return notifications
    const deAqui = avisosDeEstaPagina(notifications, llegada, window.location)
    if (!deAqui.length) return notifications
    const ids = new Set(deAqui.map((n) => n.id))
    supabase
      .from('user_notifications')
      .update({ read_at: new Date().toISOString() })
      .in('id', [...ids])
      .then(({ error }) => { if (error) console.warn('No se han podido marcar los avisos de esta página:', error.message) })
    window.__pdLoNuevo = [...(window.__pdLoNuevo || []), ...deAqui]
    window.dispatchEvent(new CustomEvent('pd-lo-nuevo', { detail: deAqui }))
    if (deAqui.some(entraEnLoNuevo)) import('./lo-nuevo.js').then((m) => m.ensenarLoNuevo(deAqui)).catch(() => {})
    return notifications.filter((n) => !ids.has(n.id))
  }

  function updateBadge(notifications) {
    const unreadCount = notifications.filter((n) => !n.read_at).length
    const paraTi = avisosSinSeccion(notifications).length
    const badge = document.getElementById('navBellBadge')
    badge.textContent = paraTi > 9 ? '9+' : String(paraTi)
    badge.classList.toggle('hidden', paraTi === 0)
    // Y el mismo número, al título de la pestaña: se ve sin estar aquí.
    anotarEnPestania('avisos', unreadCount)
    // Y a las barras, para el número de cada sección (1139).
    window.__pdAvisos = notifications
    window.dispatchEvent(new Event('pd-avisos'))
  }

  async function refresh() {
    const notifications = await leerLasDeAqui(await loadNotifications())
    updateBadge(notifications)
    const list = document.getElementById('navBellList')
    // Agrupada (736) y por `import()`: este módulo lo baja la portada.
    const { listaDeAvisos } = await import('./avisos-grupos.js')
    list.innerHTML = listaDeAvisos(notifications)

    list.querySelectorAll('[data-notif-id]').forEach((item) =>
      item.addEventListener('click', async (e) => {
        e.preventDefault()
        await supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).in('id', item.dataset.notifIds.split(','))
        const href = item.getAttribute('href')
        if (href && href !== '#') {
          // 1613: un aviso de una carta (bajada de precio…) la abre en su pop-up.
          const url = new URL(href, location.href)
          if (url.origin === location.origin && /^\/carta\//.test(url.pathname) && !/^\/carta(\/|\.html|$)/.test(location.pathname)) {
            const ok = await import('./ficha-rapida.js').then((m) => m.abrirCartaDeEnlace(url)).catch(() => false)
            if (ok) return
          }
          window.location.href = href
          return
        }
        await refresh()
      })
    )
  }

  document.getElementById('navBellBtn').addEventListener('click', async () => {
    const dropdown = document.getElementById('navBellDropdown')
    const willShow = dropdown.classList.contains('hidden')
    dropdown.classList.toggle('hidden', !willShow)
    if (willShow) await refresh()
  })
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) document.getElementById('navBellDropdown')?.classList.add('hidden')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('navBellDropdown')?.classList.add('hidden')
  })
  document.getElementById('navBellMarkAll').addEventListener('click', async () => {
    await supabase.from('user_notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', session.user.id).is('read_at', null)
    await refresh()
  })

  updateBadge(await leerLasDeAqui(await loadNotifications()))
  window.addEventListener('pd-avisos-cambiados', () => updateBadge(window.__pdAvisos || []))
  window.addEventListener('pd-ruta-cambiada', async () => {
    const antes = window.__pdAvisos || []
    const despues = await leerLasDeAqui(antes)
    if (despues.length !== antes.length) updateBadge(despues)
  })
  // Con la pestaña de fondo no se da nada por leído; al volver a ella, sí.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return
    const antes = window.__pdAvisos || []
    const despues = await leerLasDeAqui(antes)
    if (despues.length !== antes.length) updateBadge(despues)
  })

  const { escuchar } = await import('./vivo.js')
  escuchar({
    nombre: `campanita-${session.user.id}`,
    tablas: [
      { tabla: 'user_notifications', filtro: `recipient_id=eq.${session.user.id}`, evento: 'INSERT' },
    ],
    alCambiar: async () => {
      const antes = (window.__pdAvisos || []).map((n) => n.id)
      await refresh()
      if ((window.__pdAvisos || []).some((n) => !antes.includes(n.id))) import('./aviso-baja.js').then((m) => m.bajarAviso(m.elQueBaja(antes, window.__pdAvisos))).catch(() => {})
    },
  })
}
