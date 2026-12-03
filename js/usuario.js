import { supabase } from './supabase.js'
import { sinMigracion } from './sin-migracion.js'
import { servidoDeAutor } from './guias-servido.js'
import { escapeHtml, getInitial, getSession, getProfile, profileUrl, profileParamsFromLocation, achievementIconHtml, avatarStyle, applyAvatarTo, bannerPorDefecto } from './app.js'
import { urlParaCss } from './html.js'
import { contributorTier, getAllAchievements, levelLadderHtml, tierLadderHtml } from './gamification.js'
import { pintarTorneosDe } from './perfil-torneos.js'
import { pintarFranja, ponerLogrosEnFranja, arrobaHtml, medalleroHtml, pintarSocial } from './perfil-cabecera.js'
import { showToast } from './toast.js'
import { tarjetaDeGuia } from './guia-tarjeta.js'
import { cifrasHtml, contarCartasYTorneos, urlDeColeccion, ponerCartasEnLosa } from './perfil-cifras.js'
import { createNotification } from './notifications.js'
import { icons } from './icons.js'
import { inlineIconHtml } from './content-icon.js'
import { MOSTRAR_PLANES } from './planes.js'
import { montarPestanias, contarPestania, abrirLaQueTengaAlgo, abrirPestania, vitrinaLista } from './perfil-pestanias.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'
import { vistaVigilada, claveDeVista } from './ultima-vista.js'
import { rachaVisible } from './racha-visible.js'

const { username: usernameParam, id: idParam } = profileParamsFromLocation()
const esEvento = /^\/evento\//.test(location.pathname)
let profileId = idParam

let currentSession = null
let isViewerAdmin = false
let profile = null
let achievementsCache = []
let followingCache = []
let followerCache = []
// Lo de la tarjeta de Cambios que ya trae `ficha_de_persona` (1531), o null.
let adelantoDeCambios = null

async function resolveProfileId() {
  if (profileId) return true
  if (!usernameParam) return false
  // La fila entera, no solo el id (983): la cabecera la usa tal cual y se
  // ahorra otra espera.
  // Desde la 1531, la persona con su reputación y lo que da y busca, de una vez
  // (`ficha_de_persona`): la tarjeta de Cambios ya no espera a otro viaje.
  const ficha = await supabase.rpc('ficha_de_persona', { p_usuario: usernameParam })
  if (!ficha.error) {
    const d = ficha.data
    if (d?.perfil) {
      profile = d.perfil
      profileId = profile.id
      adelantoDeCambios = { rep: d.rep || null, cuentas: { da: Number(d.da) || 0, busca: Number(d.busca) || 0 } }
    }
    return !!profileId
  }
  if (!sinMigracion(ficha.error)) console.warn('[usuario] ficha_de_persona:', ficha.error.message)
  const { data } = await supabase.from('user_profiles').select('*').ilike('username', usernameParam).maybeSingle()
  profileId = data?.id || null
  if (data) profile = data
  return !!profileId
}

// ── Modal genérico (popups de Siguiendo/Seguidores/Trofeos) ──
const modal = document.getElementById('profileModal')
const modalContent = document.getElementById('profileModalContent')

function openModal(html) {
  modalContent.innerHTML = html
  modal.classList.remove('hidden')
}

function closeModal() {
  modal.classList.add('hidden')
  modalContent.innerHTML = ''
}

document.getElementById('profileModalClose')?.addEventListener('click', closeModal)
modal?.addEventListener('click', (e) => {
  if (e.target === modal) closeModal()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal?.classList.contains('hidden')) closeModal()
})

async function loadHeader() {
  if (profile?.id !== profileId) {
    const { data } = await supabase.from('user_profiles').select('*').eq('id', profileId).single()
    profile = data
  }
  if (!profile) return false
  // Los logros (para la chapa del destacado) salen ya, mientras se pinta.
  const logros = getAllAchievements()

  const name = profile.display_name || profile.username || 'Usuario'
  const miga = document.getElementById('migaNombre')
  if (miga) miga.textContent = name
  const xp = profile.total_xp || 0

  document.title = `${name} — PokeDoc`

  const banner = document.getElementById('heroBanner')
  banner.style.background = urlParaCss(profile.banner_url)
    ? `url('${urlParaCss(profile.banner_url)}') center/cover`
    : profile.banner_color || bannerPorDefecto(profile)
  // Sin imagen, 160 px de color liso son 160 px de nada: la cabecera se
  // veía medio vacía y todo lo de debajo empezaba muy abajo. Con foto se
  // quedan los 160 —ahí sí hay algo que enseñar—; sin ella baja a 96.
  banner.classList.toggle('profile-hero-banner-vacio', !profile.banner_url)

  applyAvatarTo(document.getElementById('heroAvatar'), profile, getInitial(name))
  // El punto verde si está en línea ahora (1140).
  document.getElementById('heroAvatar').dataset.enLinea = profile.id
  import('./en-linea.js').then((m) => m.marcarEnLinea(document.getElementById('heroInfo')?.parentElement || document)).catch(() => {})

  const achievements = await logros
  const showcase = achievements.find((a) => a.id === profile.showcase_achievement)

  document.getElementById('heroInfo').innerHTML = `
    <!-- El nombre es el <h1> de la página desde la tanda 313: era
         la única pantalla del sitio sin ninguno, y el título de una
         ficha de persona es la persona. -->
    <div class="perfil-nombre"><h1>${escapeHtml(name)}${MOSTRAR_PLANES && profile.is_pro ? ' <span class="badge badge-pro">Pro</span>' : ''}</h1><span id="rangoHueco"></span></div>
    ${arrobaHtml(profile.username, profile.created_at)}
    ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
`
  // Su logro destacado ya no va en la cabecera (1271): arriba de Logros, en grande.
  const destacado = document.getElementById('logroDestacado')
  if (destacado && showcase) {
    destacado.hidden = false
    destacado.innerHTML = `<span class="icon rarity-${escapeHtml(showcase.rarity || 'bronze')}">${achievementIconHtml(showcase, 22)}</span><span class="perfil-logro-destacado-t"><b>${escapeHtml(showcase.title)}</b><small>Su logro destacado</small></span>`
    destacado.onclick = () => abrirFichaDeLogro(showcase)
  }

  // El nivel y la racha, en la franja de debajo (1273).
  pintarFranja({ xp, racha: rachaVisible(profile) })
  // Sin la franja (un HTML guardado de antes que el JS) no hay botón (1386).
  document.getElementById('btnLevelInfo')?.addEventListener('click', () => openModal(levelLadderHtml(xp)))

  return true
}

async function loadReputationAndGuides() {
  // Las cuatro cosas a la vez (983): antes iban de una en una. A cuántos les
  // ha servido lo que ESCRIBE (974), no una nota puesta a la persona.
  const [{ count: approvedCount }, servido, { cartas, torneos }, { data: guides }] = await Promise.all([
    supabase
      .from('guides')
      .select('*', { count: 'exact', head: true })
      .eq('author_id', profileId)
      .eq('review_status', 'approved')
      // Guías de verdad: en `guides` viven también las noticias (1284).
      .eq('kind', 'guide'),
    servidoDeAutor(profileId),
    contarCartasYTorneos(supabase, profileId),
    supabase
      .from('guides')
      .select('id, slug, title, description, kind, level, estimated_mins, cover_image, guide_rarity, categories(name, slug, emoji)')
      .eq('author_id', profileId)
      .eq('review_status', 'approved')
      .eq('kind', 'guide')
      .order('published_at', { ascending: false }),
  ])

  const tier = contributorTier(approvedCount || 0)

  // Las cifras (867), las mismas que en tu perfil; Guías y Torneos abren
  // su pestaña. Seguidores y siguiendo ya vienen en el HTML.
  const lote = document.getElementById('profileStats')
  // Con la colección pública, «Cartas» la abre entera (944).
  const coleccion = profile?.coleccion_publica && profile.username ? urlDeColeccion(profile.username) : ''
  lote.innerHTML = cifrasHtml({ cartas, guias: approvedCount ?? null, servido, torneos, coleccion, privada: profile?.coleccion_publica === false })
  for (const b of lote.querySelectorAll('[data-ver]')) b.addEventListener('click', () => abrirPestania(b.dataset.ver))
  // Si la vitrina llegó antes que las cifras, sus cartas a la losa ya (1270).
  ponerCartasEnLosa(lote, document.getElementById('perfilVitrina'))
  contarPestania('torneos', torneos || 0)

  // El rango NO es una cifra —es un título, con su icono— así que sube
  // a la fila de chapas, junto al nivel, en vez de desentonar entre
  // números.
  // «Miembro» (cero guías) no se enseña: solo cuando hay rango que contar.
  const hueco = document.getElementById('rangoHueco')
  if (hueco && approvedCount > 0) {
    hueco.outerHTML = `<button type="button" class="perfil-rango" id="btnTierInfo">${tier.icon}${escapeHtml(tier.title)}</button>`
    document.getElementById('btnTierInfo').addEventListener('click', () => openModal(tierLadderHtml(approvedCount || 0)))
  } else hueco?.remove()

  contarPestania('guides', approvedCount || 0)

  const container = document.getElementById('publishedGuides')
  if (!guides || guides.length === 0) {
    container.innerHTML = `<p class="empty-state">Todavía no tiene guías publicadas.</p>`
    return
  }
  // En portadas, el molde de Aprender (1271, «Guías en portadas»): antes era
  // una lista de títulos.
  container.innerHTML = `<div class="guia-rejilla perfil-guias">${guides.map((g) => tarjetaDeGuia(g)).join('')}</div>`
}

// La actividad del foro se carga la PRIMERA vez que se abre su pestaña, y
// no al entrar al perfil: son varias consultas y la mayoría de las visitas
// no van a mirarla.
let foroCargado = false
async function cargarForoUnaVez() {
  if (foroCargado || !profileId) return
  foroCargado = true
  const { pintarActividadDelForo } = await import('./foro-actividad.js')
  await pintarActividadDelForo(document.getElementById('foroActividad'), profileId, { esMio: false })
}

// Los torneos (867, js/perfil-torneos.js): el palmarés y en cuáles está,
// la primera vez que se abre la pestaña.
let torneosCargado = false
async function cargarTorneosUnaVez() {
  if (torneosCargado || !profileId) return
  torneosCargado = true
  await pintarTorneosDe(document.getElementById('misTorneos'), { userId: profileId, propia: false, logros: profile?.achievements || [] })
}

// ── Pestañas del perfil (tanda 308: en js/perfil-pestanias.js) ──
montarPestanias({
  alAbrir: (cual) => {
    if (cual === 'foro') cargarForoUnaVez()
    if (cual === 'torneos') cargarTorneosUnaVez()
  },
})

// ── Mensaje privado ──
function loadMessageButton() {
  const btn = document.getElementById('btnMessageUser')
  if (!currentSession || currentSession.user.id === profileId) {
    btn.classList.add('hidden')
    return
  }
  btn.classList.remove('hidden')
  btn.href = `/mensajes.html?with=${profileId}`
  // Proponer un cambio, al lado (1273): el mismo pop-up que la tarjeta de cambios.
  const proponer = document.getElementById('btnProponerCambio')
  if (proponer) {
    proponer.classList.remove('hidden')
    proponer.onclick = () => import('./cambio-propuesta.js').then((m) => m.abrirPropuesta({ sesion: currentSession, otro: profile })).catch(() => {})
  }
}

// ── Seguir / Dejar de seguir ──
async function loadFollowButton() {
  const btn = document.getElementById('btnFollowToggle')
  if (!currentSession || currentSession.user.id === profileId) {
    btn.classList.add('hidden')
    return
  }
  btn.classList.remove('hidden')

  const { data } = await supabase
    .from('user_follows')
    .select('follower_id')
    .eq('follower_id', currentSession.user.id)
    .eq('following_id', profileId)
    .maybeSingle()

  let isFollowing = !!data
  function render() {
    btn.textContent = isFollowing ? 'Dejar de seguir' : '+ Seguir'
    btn.classList.toggle('btn-primary', !isFollowing)
    btn.classList.toggle('btn-outline', isFollowing)
  }
  render()

  btn.onclick = async () => {
    // CAMBIA YA, CONFIRMA DESPUÉS, DESHAZ SI FALLA (899, R6): el botón y la
    // cuenta de seguidores cambian en el acto; la base confirma por detrás.
    const antes = isFollowing
    isFollowing = !antes
    render()
    const cuenta = document.getElementById('followersCount')
    if (cuenta) cuenta.textContent = String(Math.max(0, (Number(cuenta.textContent) || 0) + (isFollowing ? 1 : -1)))
    const { error } = antes
      ? await supabase.from('user_follows').delete().eq('follower_id', currentSession.user.id).eq('following_id', profileId)
      : await supabase.from('user_follows').insert({ follower_id: currentSession.user.id, following_id: profileId })
    if (error) {
      isFollowing = antes
      render()
      showToast('No se ha podido guardar: ' + error.message, 'error')
      await loadFollowSummary()
      return
    }
    if (!antes) {
      const follower = await getProfile(currentSession.user.id)
      await createNotification({
        recipientId: profileId,
        actorId: currentSession.user.id,
        type: 'new_follower',
        title: 'Nuevo seguidor',
        body: follower?.display_name || follower?.username || 'Alguien',
        link: follower ? profileUrl(follower) : '/usuarios.html',
      })
    }
    await loadFollowSummary()
  }
}

function followChipHtml(p) {
  const name = p.display_name || p.username || 'Usuario'
  const estiloAvatar = avatarStyle(p)
  return `<a class="follow-avatar-chip" href="${profileUrl(p)}"${atributosDeRango(p)}><span class="mini-avatar" style="${estiloAvatar}">${p.avatar_url ? '' : getInitial(name)}</span>${escapeHtml(name)}</a>`
}

function openFollowListModal(title, list, emptyMessage) {
  openModal(`
    <h3>${title}</h3>
    <div class="follow-avatar-row">${list.length ? list.map(followChipHtml).join('') : `<p class="empty-state">${emptyMessage}</p>`}</div>`)
}

document.getElementById('btnShowFollowing')?.addEventListener('click', () =>
  openFollowListModal('Siguiendo', followingCache, 'Todavía no sigue a nadie.')
)
document.getElementById('btnShowFollowers')?.addEventListener('click', () =>
  openFollowListModal('Seguidores', followerCache, 'Todavía no tiene seguidores.')
)

async function loadFollowSummary() {
  const [{ data: following }, { data: followers }] = await Promise.all([
    supabase.from('user_follows').select('following_id').eq('follower_id', profileId),
    supabase.from('user_follows').select('follower_id').eq('following_id', profileId),
  ])

  const followingIds = (following || []).map((f) => f.following_id)
  const followerIds = (followers || []).map((f) => f.follower_id)
  const allIds = [...new Set([...followingIds, ...followerIds])]

  let profilesById = {}
  if (allIds.length > 0) {
    const { data: profiles } = await supabase.from('user_profiles').select(`id, display_name, username, avatar_url, ${COLUMNAS_RANGO}`).in('id', allIds)
    profilesById = Object.fromEntries((profiles || []).map((p) => [p.id, p]))
  }

  followingCache = followingIds.map((id) => profilesById[id] || { id })
  followerCache = followerIds.map((id) => profilesById[id] || { id })
  // En caras (1270), con la gente que TÚ sigues delante: «entre ellos…».
  let conocidos = new Set()
  if (currentSession && currentSession.user.id !== profileId && followerIds.length) {
    const { data: mios } = await supabase.from('user_follows').select('following_id').eq('follower_id', currentSession.user.id).in('following_id', followerIds)
    conocidos = new Set((mios || []).map((f) => f.following_id))
  }
  pintarSocial({ seguidores: followerCache, siguiendo: followingIds.length, conocidos })
}

// ── Logros ──
function achievementTileHtml(a, unlocked) {
  const isUnlocked = unlocked.includes(a.id)
  return `
      <button type="button" class="achievement-tile ${isUnlocked ? '' : 'locked'}" data-logro="${escapeHtml(a.id)}">
        <span class="icon rarity-${a.rarity || 'bronze'}">${isUnlocked ? achievementIconHtml(a, 22) : icons.lock(22)}</span>
        <span class="name">${escapeHtml(a.title)}</span>
      </button>`
}

function abrirFichaDeLogro(logro) {
  if (!logro) return
  const nombre = profile?.display_name || profile?.username || ''
  import('./logro-ficha.js').then((m) => m.abrirLogro(logro, { tiene: (profile?.achievements || []).includes(logro.id), nombre }))
}

async function loadAchievementsGrid() {
  const unlocked = profile?.achievements || []
  achievementsCache = await getAllAchievements()
  document.getElementById('achievementsCount').textContent = `${unlocked.length} de ${achievementsCache.length}`
  ponerLogrosEnFranja(unlocked.length, achievementsCache.length)
  contarPestania('logros', unlocked.length)
  const grid = document.getElementById('achievementsGrid')
  grid.innerHTML = achievementsCache.map((a) => achievementTileHtml(a, unlocked)).join('')
  // Tocar un logro abre su ficha (1117): lo que hizo o cómo se consigue.
  grid.onclick = (e) => abrirFichaDeLogro(achievementsCache.find((a) => a.id === e.target.closest('[data-logro]')?.dataset.logro))
  import('./logros-reparto.js').then((m) => m.ponerReparto(document.getElementById('achievementsGrid'))).catch(() => {})
}

// El medallero de los cursos (867): sus oros, platas y bronces. Las
// partidas son públicas (salvo actividad oculta), así que se puede contar.
async function loadMedallero() {
  const caja = document.getElementById('medalleroPerfil')
  if (!caja) return
  const { medallasPorCurso } = await import('./medallero.js')
  const html = medalleroHtml(await medallasPorCurso(profileId))
  caja.hidden = !html
  caja.innerHTML = html
}

async function init() {
  // Lo de la última vez de esta persona, ya (984), antes incluso de buscarla.
  // La clave lleva a quien mira (lo que ve depende de si la sigue, de si es
  // su colección…).
  currentSession = await getSession()
  // El puesto de cambios (1426) no es el perfil: no se pinta lo de la última vez.
  if ((usernameParam || profileId) && !esEvento) vistaVigilada(claveDeVista(`usuario:${(usernameParam || profileId).toLowerCase()}`, currentSession?.user?.id), ['heroInfo', 'franjaNivel', 'heroAvatar', 'profileStats', 'perfilTrueque', 'followersCount', 'followingCount', 'achievementsCount', 'achievementsGrid', 'publishedGuides'], { atributos: ['heroBanner', 'heroAvatar'] })
  // El cuerpo espera a la tarjeta de Cambios (1531, perfil.css); con lo de la
  // última vez ya pintado, no espera. Y nunca más de 5 s, pase lo que pase.
  const main = document.querySelector('main')
  const cuerpoListo = () => main?.classList.remove('perfil-esperando')
  if (document.documentElement.classList.contains('uv-actualizando')) cuerpoListo()
  setTimeout(cuerpoListo, 5000)
  const found = await resolveProfileId()
  // Lo que no existe, con salida (1149, C2): la gente con ese nombre.
  const noEncontrado = () => import('./no-encontrado.js').then((m) => m.pintarNoEncontrado(document.querySelector('main'), { tipo: 'usuario', trozo: usernameParam || '' })).catch(() => {
    document.querySelector('main').innerHTML = `<p class="empty-state">Usuario no encontrado.</p>`
  })
  if (!found) {
    cuerpoListo()
    noEncontrado()
    return
  }

  // Quien mira y a quién se mira, a la vez (983).
  const [ok, yo] = await Promise.all([loadHeader(), currentSession ? getProfile(currentSession.user.id) : null])
  isViewerAdmin = !!yo?.is_admin

  if (!ok) {
    cuerpoListo()
    noEncontrado()
    return
  }

  // Una TIENDA (1069) no tiene el perfil de una persona: su perfil es su
  // escaparate, sin vitrina, guías, foro, torneos ni medallas.
  if (profile?.tipo === 'tienda') {
    // Su dirección es /tiendas/<usuario> (1243). El servidor ya manda ahí con un
    // 301; esto cubre lo que llegue por otro camino (usuario.html?u=…).
    // Desde una etiqueta (1253), /s/<tienda>/<SKU>: el SKU pasa a `?sku=`, que
    // lee el escaparate para abrir esa carta.
    if (profile.username && !location.pathname.startsWith('/tiendas/') && !location.pathname.startsWith('/evento/')) {
      const sku = location.pathname.match(/^\/s\/[^/]+\/([^/?#]+)/)?.[1]
      let busca = location.search.replace(/([?&])(u|id)=[^&]*&?/g, '$1').replace(/[?&]$/, '')
      if (sku) busca += `${busca ? '&' : '?'}sku=${sku}`
      try { history.replaceState(history.state, '', `/tiendas/${encodeURIComponent(profile.username)}${busca}${location.hash}`) } catch {}
    }
    const main = document.querySelector('main')
    // Ancha en el PC (1078): fuera la rejilla de dos columnas del perfil de
    // una persona, que la dejaba en la columna estrecha.
    main.classList.remove('perfil-pagina')
    main.classList.add('pt-pagina')
    main.innerHTML = '<div id="perfilTienda"></div>'
    await import('./perfil-tienda.js').then((m) => m.montarPerfilTienda(document.getElementById('perfilTienda'), profile, currentSession))
    return
  }

  // El QR del modo evento (1426): /evento/<usuario> es su PUESTO DE CAMBIOS,
  // las cartas primero y con filtros (js/evento-puesto.js), no el perfil
  // entero; el perfil queda a un enlace.
  if (esEvento) {
    const main = document.querySelector('main')
    main.classList.remove('perfil-pagina', 'perfil-ajena')
    main.classList.add('ep-pagina')
    main.innerHTML = '<div id="perfilPuesto"></div>'
    document.title = `Lo que cambia ${profile.display_name || profile.username || ''} — PokeDoc`
    await import('./evento-puesto.js').then((m) => m.montarPuesto(document.getElementById('perfilPuesto'), profile, currentSession))
    return
  }

  loadMessageButton()
  // La tarjeta de cambios (1270): la reputación, lo que da y lo que busca y lo
  // que tenéis en común, en una (antes, el sello de la 1105 y la chapa de la
  // 887 sueltos en la cabecera). Sin nada que contar, no sale.
  // Su primera pintada es en el acto (con lo que trajo la ficha, entera): el
  // cuerpo sale justo después, en el mismo cuadro.
  import('./perfil-trueque.js').then((m) => {
    const montado = m.montarTrueque(document.getElementById('perfilTrueque'), { persona: profile, sesion: currentSession, propia: false, adelanto: adelantoDeCambios })
    cuerpoListo()
    return montado
  }).catch(cuerpoListo)
  // Quien escanea el QR del modo evento (1029/1030) llega a /evento/<usuario>:
  // sin cuenta, la puerta a registrarse arriba (las listas se ven igual, en
  // Cambios); con cuenta, el cruce lo pinta la propia pestaña. `?cruce=1` es
  // el enlace de antes y sigue pintando la caja de arriba.
  if (new URLSearchParams(location.search).has('cruce')) {
    import('./cruce-persona.js').then((m) => m.pintarCruce(document.getElementById('perfilCruce'), profile, currentSession)).catch(() => {})
  }
  // Lo que da y lo que busca (887): la pestaña Cambios y la chapa de arriba.
  import('./perfil-cambios.js').then((m) => m.pintarCambiosDe(document.getElementById('perfilCambios'), profile, currentSession)).catch(() => {})
  // La vitrina (743), la de esta persona: solo lo que hay.
  // Y su nivel (752): sale si hay algo que enseñar y se abre si tiene cartas.
  // Debajo, su colección si la tiene pública (944): con ella la pestaña
  // sale aunque la vitrina esté vacía. Sale ya, sin esperar a las cifras (983).
  // El Resumen (1271), la pestaña de entrada: lo último de cada cosa.
  const resumen = import('./perfil-resumen.js')
  resumen.then((m) => m.pintarResumen(document.getElementById('perfilResumen'), { userId: profile.id, logros: profile?.achievements || [] })).catch(() => {})
  const vitrina = import('./vitrina.js').then((m) => m.montarVitrina(document.getElementById('perfilVitrina'), profile?.id || profileId, { nombre: profile?.display_name || profile?.username || '' })).catch(() => null)
  const coleccion = import('./perfil-coleccion.js').then((m) => m.pintarColeccionDe(document.getElementById('perfilColeccion'), profile)).catch(() => false)
  Promise.all([vitrina, coleccion]).then(([r, hayColeccion]) => {
    const conCartas = (r?.estado === 'ok' && r.cartas.length > 0) || hayColeccion
    vitrinaLista({ visible: conCartas, conCartas })
    // Tres cartas de su vitrina en la losa de la colección (1270).
    ponerCartasEnLosa(document.getElementById('profileStats'), document.getElementById('perfilVitrina'))
    resumen.then((m) => m.ponerVitrinaEnResumen(document.getElementById('perfilResumen'), document.getElementById('perfilVitrina'), profile?.display_name || profile?.username || '')).catch(() => {})
  })
  await Promise.all([loadReputationAndGuides(), loadFollowButton(), loadFollowSummary(), loadAchievementsGrid(), loadMedallero(), contarElForo()])
  if (document.getElementById('ptab-torneos')?.classList.contains('active')) cargarTorneosUnaVez()

  // Con las cuentas ya puestas, se abre la que tenga algo — y solo si
  // quien mira no ha tocado nada todavía ni ha llegado con un #hash.
  abrirLaQueTengaAlgo()
}

// La pestaña «Foro» se PINTA con pereza (son varias consultas), pero su
// número hace falta antes: para la chapa y para decidir qué se abre.
async function contarElForo() {
  const { contarActividadDelForo } = await import('./foro-actividad.js')
  contarPestania('foro', await contarActividadDelForo(profileId))
}

init()
