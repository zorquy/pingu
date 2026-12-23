import { supabase } from './supabase.js'
import { sinMigracion } from './sin-migracion.js'
import { servidoDeAutor } from './guias-servido.js'
import { escapeHtml, getInitial, getSession, getProfile, profileUrl, profileParamsFromLocation, achievementIconHtml, avatarStyle, applyAvatarTo, bannerPorDefecto } from './app.js'
import { urlParaCss } from './html.js'
import { contributorTier, getAllAchievements, levelLadderHtml, tierLadderHtml } from './gamification.js'
import { pintarTorneosDe } from './perfil-torneos.js'
import { pintarFranja, ponerLogrosEnFranja, arrobaHtml, medalleroHtml, pintarSocial, colocarRedes, ponerCifraCreador } from './perfil-cabecera.js'
import { esCreador, checkHtml, redesHtml } from './perfil-redes.js'
import { showToast } from './toast.js'
import { tarjetaDeGuia } from './guia-tarjeta.js'
import { cifrasHtml, contarCartasYTorneos, urlDeColeccion, ponerCartasEnLosa } from './perfil-cifras.js'
import { createNotification } from './notifications.js'
import { icons } from './icons.js'
import { inlineIconHtml } from './content-icon.js'
import { MOSTRAR_PLANES } from './planes.js'
import { montarPestanias, contarPestania, abrirLaQueTengaAlgo, abrirPestania, vitrinaLista, pestaniaLista } from './perfil-pestanias.js'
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
  banner.classList.toggle('profile-hero-banner-vacio', !profile.banner_url)

  applyAvatarTo(document.getElementById('heroAvatar'), profile, getInitial(name))
  // El punto verde si está en línea ahora (1140).
  document.getElementById('heroAvatar').dataset.enLinea = profile.id
  import('./en-linea.js').then((m) => m.marcarEnLinea(document.getElementById('heroInfo')?.parentElement || document)).catch(() => {})

  const achievements = await logros
  const showcase = achievements.find((a) => a.id === profile.showcase_achievement)
  // El aro del tema en su foto (1591), si su destacado es el de completar un tema.
  import('./perfil-aro.js').then((m) => m.ponerAroDeTema(document.getElementById('heroAvatarWrap'), showcase)).catch(() => {})

  document.getElementById('heroInfo').innerHTML = `
    <!-- El nombre es el <h1> de la página desde la tanda 313: era
         la única pantalla del sitio sin ninguno, y el título de una
         ficha de persona es la persona. -->
    <div class="perfil-nombre"><h1>${escapeHtml(name)}${MOSTRAR_PLANES && profile.is_pro ? ' <span class="badge badge-pro">Pro</span>' : ''}${esCreador(profile) ? checkHtml() : ''}</h1><span id="rangoHueco"></span>${redesHtml(profile) ? `<span class="perfil-redes" id="perfilRedes">${redesHtml(profile)}</span>` : ''}</div>
    ${arrobaHtml(profile.username, profile.created_at, { xp, racha: rachaVisible(profile) })}
    ${profile.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
`
  // Su logro destacado ya no va en la cabecera (1271): arriba de Logros, en grande.
  const destacado = document.getElementById('logroDestacado')
  if (destacado && showcase) {
    destacado.hidden = false
    destacado.innerHTML = `<span class="icon rarity-${escapeHtml(showcase.rarity || 'bronze')}">${achievementIconHtml(showcase, 22)}</span><span class="perfil-logro-destacado-t"><b>${escapeHtml(showcase.title)}</b><small>Su logro destacado</small></span>`
    destacado.onclick = () => abrirFichaDeLogro(showcase)
  }

  // El nivel, en el avatar con su icono y su color (1555); la racha va en la línea del @.
  pintarFranja({ xp })
  colocarRedes()
  const btnNivel = document.getElementById('btnLevelInfo')
  if (btnNivel) btnNivel.onclick = () => openModal(levelLadderHtml(xp))

  return true
}

async function loadReputationAndGuides() {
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

  const lote = document.getElementById('profileStats')
  // Con la colección pública, «Cartas» la abre entera (944).
  const coleccion = profile?.coleccion_publica && profile.username ? urlDeColeccion(profile.username) : ''
  lote.innerHTML = cifrasHtml({ cartas, torneos, coleccion, privada: profile?.coleccion_publica === false })
  for (const b of lote.querySelectorAll('[data-ver]')) b.addEventListener('click', () => abrirPestania(b.dataset.ver))
  // Si la vitrina llegó antes que las cifras, sus cartas a la losa ya (1270).
  ponerCartasEnLosa(lote, document.getElementById('perfilVitrina'))
  ponerCifraCreador()
  import('./perfil-trueque.js').then((m) => m.ponerCartas({ n: cartas, href: coleccion, privada: profile?.coleccion_publica === false })).catch(() => {})
  contarPestania('torneos', torneos || 0)
  pestaniaLista('torneos', (torneos || 0) > 0)

  const hueco = document.getElementById('rangoHueco')
  if (hueco && approvedCount > 0) {
    hueco.outerHTML = `<button type="button" class="perfil-rango" id="btnTierInfo">${tier.icon}${escapeHtml(tier.title)}</button>`
    document.getElementById('btnTierInfo').addEventListener('click', () => openModal(tierLadderHtml(approvedCount || 0)))
  } else hueco?.remove()

  contarPestania('guides', approvedCount || 0)
  pestaniaLista('guides', (approvedCount || 0) > 0)

  const container = document.getElementById('publishedGuides')
  if (!guides || guides.length === 0) {
    container.innerHTML = `<p class="empty-state">Todavía no tiene guías publicadas.</p>`
    return
  }
  container.innerHTML = `<div class="guia-rejilla perfil-guias">${guides.map((g) => tarjetaDeGuia(g)).join('')}</div>`
}

let foroCargado = false
async function cargarForoUnaVez() {
  if (foroCargado || !profileId) return
  foroCargado = true
  const { pintarActividadDelForo } = await import('./foro-actividad.js')
  await pintarActividadDelForo(document.getElementById('foroActividad'), profileId, { esMio: false })
}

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

// ── Bloquear y reportar (1674) ──
async function montarMas() {
  const btn = document.getElementById('btnMasPersona')
  if (!btn || !currentSession || currentSession.user.id === profileId) return
  const yo = currentSession.user.id
  const bloqueados = await import('./bloqueos.js').then((m) => m.misBloqueados(yo)).catch(() => null)
  let si = bloqueados ? bloqueados.has(profileId) : null
  // Con alguien bloqueado no se ofrece lo que la base va a decir que no.
  const pintar = () => {
    document.querySelector('.perfil-ajena')?.classList.toggle('con-bloqueo', Boolean(si))
    let aviso = document.getElementById('avisoBloqueo')
    if (!si) return aviso?.remove()
    if (!aviso) document.getElementById('profileHero').insertAdjacentHTML('beforeend', `<p class="perfil-bloqueo" id="avisoBloqueo">${icons.ban(16)} Tienes bloqueada a esta persona. <button type="button" class="link-btn" id="btnDesbloquear">Desbloquear</button></p>`)
    aviso = document.getElementById('btnDesbloquear')
    if (aviso) aviso.onclick = async () => {
      try { await (await import('./bloqueos.js')).ponerBloqueo(yo, profileId, false); si = false; pintar(); loadFollowButton() } catch { showToast('No se ha podido guardar.', 'error') }
    }
  }
  pintar()
  btn.classList.remove('hidden')
  btn.onclick = () => import('./persona-mas.js').then((m) => m.abrirMasDePersona({ yo, persona: { ...profile, id: profileId }, bloqueada: si, boton: btn, alBloquear: (v) => { si = v; pintar(); loadFollowButton() } })).catch(() => showToast('No se ha podido abrir.', 'error'))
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
function abrirFichaDeLogro(logro) {
  if (!logro) return
  const nombre = profile?.display_name || profile?.username || ''
  import('./logro-ficha.js').then((m) => m.abrirLogro(logro, { tiene: (profile?.achievements || []).includes(logro.id), nombre }))
}

async function loadAchievementsGrid() {
  const unlocked = profile?.achievements || []
  achievementsCache = await getAllAchievements()
  const cuentaVieja = document.getElementById('achievementsCount')
  if (cuentaVieja) cuentaVieja.textContent = `${unlocked.length} de ${achievementsCache.length}`
  ponerLogrosEnFranja(unlocked.length, achievementsCache.length)
  contarPestania('logros', unlocked.length)
  pestaniaLista('logros', (unlocked.length) > 0)
  const grid = document.getElementById('achievementsGrid')
  // La tarjeta como en Steam (1565); tocar un logro abre su ficha (1117).
  import('./perfil-logros.js').then((m) => m.pintarLogros(grid, {
    todos: achievementsCache, tengo: unlocked, nombre: profile?.display_name || profile?.username || '',
    alTocar: abrirFichaDeLogro, destacado: document.getElementById('logroDestacado'),
    cifras: { total_xp: profile?.total_xp },
  })).catch(() => {})
}

async function loadMedallero() {
  const caja = document.getElementById('medalleroPerfil')
  if (!caja) return
  const { medallasPorCurso } = await import('./medallero.js')
  const html = medalleroHtml(await medallasPorCurso(profileId))
  caja.hidden = !html
  caja.innerHTML = html
}

async function init() {
  currentSession = await getSession()
  // El puesto de cambios (1426) no es el perfil: no se pinta lo de la última vez.
  if ((usernameParam || profileId) && !esEvento) vistaVigilada(claveDeVista(`usuario:${(usernameParam || profileId).toLowerCase()}`, currentSession?.user?.id), ['heroInfo', 'btnLevelInfo', 'franjaLogros', 'heroAvatar', 'profileStats', 'perfilTrueque', 'followersCount', 'followingCount', 'achievementsCount', 'achievementsGrid', 'publishedGuides'], { atributos: ['heroBanner', 'heroAvatar', 'heroAvatarWrap'] })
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

  if (profile?.tipo === 'tienda') {
    if (profile.username && !location.pathname.startsWith('/tiendas/') && !location.pathname.startsWith('/evento/')) {
      const sku = location.pathname.match(/^\/s\/[^/]+\/([^/?#]+)/)?.[1]
      let busca = location.search.replace(/([?&])(u|id)=[^&]*&?/g, '$1').replace(/[?&]$/, '')
      if (sku) busca += `${busca ? '&' : '?'}sku=${sku}`
      try { history.replaceState(history.state, '', `/tiendas/${encodeURIComponent(profile.username)}${busca}${location.hash}`) } catch {}
    }
    const main = document.querySelector('main')
    main.classList.remove('perfil-pagina')
    main.classList.add('pt-pagina')
    main.innerHTML = '<div id="perfilTienda"></div>'
    await import('./perfil-tienda.js').then((m) => m.montarPerfilTienda(document.getElementById('perfilTienda'), profile, currentSession))
    return
  }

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
  void montarMas()
  import('./perfil-trueque.js').then((m) => {
    const montado = m.montarTrueque(document.getElementById('perfilTrueque'), { persona: profile, sesion: currentSession, propia: false, adelanto: adelantoDeCambios })
    cuerpoListo()
    return montado
  }).catch(cuerpoListo)
  if (new URLSearchParams(location.search).has('cruce')) {
    import('./cruce-persona.js').then((m) => m.pintarCruce(document.getElementById('perfilCruce'), profile, currentSession)).catch(() => {})
  }
  // Lo que da y lo que busca (887): la pestaña Cambios y la chapa de arriba.
  import('./perfil-cambios.js').then((m) => m.pintarCambiosDe(document.getElementById('perfilCambios'), profile, currentSession)).catch(() => {})
  const resumen = import('./perfil-resumen.js')
  // Un creador (1556): su pestaña «Con PokeDoc», su cifra y, en el Resumen, lo primero.
  const conPokedoc = esCreador(profile)
    ? (pestaniaLista('conpokedoc', true),
      import('./perfil-creador.js')
        .then((m) =>
          m.pintarConPokedoc(document.getElementById('perfilConPokedoc'), { userId: profile.id, equipo: isViewerAdmin, nombre: profile.display_name || profile.username }).then((items) => {
            ponerCifraCreador(items.length)
            return m.bloqueResumenHtml(items)
          })
        )
        .catch(() => ''))
    : ''
  resumen.then((m) => m.pintarResumen(document.getElementById('perfilResumen'), { userId: profile.id, logros: profile?.achievements || [], arriba: conPokedoc })).catch(() => {})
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

  abrirLaQueTengaAlgo()
}

async function contarElForo() {
  const { contarActividadDelForo } = await import('./foro-actividad.js')
  // En el perfil de otra persona, una pestaña vacía no sale (1555, PINGU eligió lo recomendado).
  const enElForo = await contarActividadDelForo(profileId)
  contarPestania('foro', enElForo)
  pestaniaLista('foro', enElForo > 0)
}

init()
