import { supabase } from './supabase.js'
import { escapeHtml, getInitial, requireAuth, signOut, getProfile, uploadProfileImage, slugify, uniqueUsername, profileUrl, achievementIconHtml, avatarStyle, applyAvatarTo, bannerPorDefecto } from './app.js'
import { urlParaCss } from './html.js'
import { icons } from './icons.js'
import { inlineIconHtml } from './content-icon.js'
import { MOSTRAR_PLANES } from './planes.js'
import { getAllAchievements, contributorTier, levelLadderHtml, tierLadderHtml } from './gamification.js'
import { servidoDeAutor } from './guias-servido.js'
import { sugerenciasPendientes, resolverSugerencia } from './guide-suggestions.js'
import { montarPestanias, contarPestania, abrirLaQueTengaAlgo, abrirPestania, vitrinaLista, pestaniaLista } from './perfil-pestanias.js'
import { pintarTorneosDe } from './perfil-torneos.js'
import { pintarFranja, ponerLogrosEnFranja, arrobaHtml, medalleroHtml, pintarSocial, colocarRedes, ponerCifraCreador } from './perfil-cabecera.js'
import { esCreador, checkHtml, redesHtml, REDES, conRedes, nombreDeCuenta, TEMAS } from './perfil-redes.js'
import { showToast } from './toast.js'
import { vistaVigilada, claveDeVista } from './ultima-vista.js'
import { cifrasHtml, contarCartasYTorneos, ponerCartasEnLosa } from './perfil-cifras.js'
import { estadoDeGuia, ESTADOS } from './guia-estado.js'
import { tarjetaDeGuia } from './guia-tarjeta.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'

let currentSession = null
let currentProfile = null
let achievementsCache = []

function displayName(profile, fallbackEmail) {
  return profile?.display_name || profile?.username || fallbackEmail || 'Usuario'
}

function applyHeroVisuals(profile, name) {
  const banner = document.getElementById('heroBanner')
  const bannerUrl = profile?.banner_url
  banner.style.background = urlParaCss(bannerUrl)
    ? `url('${urlParaCss(bannerUrl)}') center/cover`
    : profile?.banner_color || bannerPorDefecto(profile)
  banner.classList.toggle('profile-hero-banner-vacio', !bannerUrl)

  applyAvatarTo(document.getElementById('heroAvatar'), profile, getInitial(name))
}

async function loadProfile(session, { fresco = false } = {}) {
  // El mismo que ya pidió la barra (983), salvo justo después de guardar.
  const profile = await getProfile(session.user.id, { fresco })
  currentProfile = profile
  if (new URLSearchParams(window.location.search).get('editar')) {
    const limpia = new URL(window.location.href)
    limpia.searchParams.delete('editar')
    window.history.replaceState({}, '', limpia)
    setTimeout(() => document.getElementById('btnEditProfile')?.click(), 0)
  }
  const name = displayName(profile, session.user.email)
  const xp = profile?.total_xp || 0

  applyHeroVisuals(profile, name)

  document.getElementById('heroInfo').innerHTML = `
    <!-- El nombre es el <h1> de la página desde la tanda 313: era
         la única pantalla del sitio sin ninguno, y el título de una
         ficha de persona es la persona. -->
    <div class="perfil-nombre"><h1>${escapeHtml(name)}${MOSTRAR_PLANES && profile?.is_pro ? ' <span class="badge badge-pro">Pro</span>' : ''}${esCreador(profile) ? checkHtml() : ''}</h1><span id="rangoHueco"></span>${redesHtml(profile) ? `<span class="perfil-redes" id="perfilRedes">${redesHtml(profile)}</span>` : ''}</div>
    ${arrobaHtml(profile?.username, profile?.created_at, { xp, racha: profile?.current_streak })}
    ${profile?.bio ? `<p class="profile-bio">${escapeHtml(profile.bio)}</p>` : ''}`

  // El nivel, en el avatar con su icono y su color (1555); la racha va en la línea del @.
  pintarFranja({ xp })
  colocarRedes()
  const btnNivel = document.getElementById('btnLevelInfo')
  if (btnNivel) btnNivel.onclick = () => openModal(levelLadderHtml(xp))

  return profile
}

async function loadStats(session, profile) {
  const [{ count: approvedGuidesCount }, { cartas, torneos }, servido] = await Promise.all([
    supabase
      .from('guides')
      .select('*', { count: 'exact', head: true })
      .eq('author_id', session.user.id)
      .eq('review_status', 'approved')
      // Guías de verdad: en `guides` viven también las noticias (1284).
      .eq('kind', 'guide'),
    contarCartasYTorneos(supabase, session.user.id),
    servidoDeAutor(session.user.id),
  ])
  const tier = contributorTier(approvedGuidesCount || 0)
  guiasAprobadas = approvedGuidesCount ?? null

  const lote = document.getElementById('profileStats')
  lote.innerHTML = cifrasHtml({ cartas, torneos, propia: true })
  for (const b of lote.querySelectorAll('[data-ver]')) b.addEventListener('click', () => abrirPestania(b.dataset.ver))
  // Si la vitrina llegó antes que las cifras, sus cartas a la losa ya (1270).
  ponerCartasEnLosa(lote, document.getElementById('perfilVitrina'))
  ponerCifraCreador()
  import('./perfil-trueque.js').then((m) => m.ponerCartas({ n: cartas, href: '/mi-coleccion' })).catch(() => {})
  // Tus guías, en su pestaña (1555: ya no tienen cifra en la cabecera).
  contarPestania('guides', approvedGuidesCount || 0)

  const hueco = document.getElementById('rangoHueco')
  if (hueco && approvedGuidesCount > 0) {
    hueco.outerHTML = `<button type="button" class="perfil-rango" id="btnTierInfo">${tier.icon}${escapeHtml(tier.title)}</button>`
    document.getElementById('btnTierInfo').addEventListener('click', () => openModal(tierLadderHtml(approvedGuidesCount || 0)))
  } else hueco?.remove()
}

// Para el avance de los logros de guías en «Ver todos» (1565).
let guiasAprobadas = null

async function loadAchievements(profile) {
  const unlocked = profile?.achievements || []
  const grid = document.getElementById('achievementsGrid')
  achievementsCache = await getAllAchievements()
  const cuentaVieja = document.getElementById('achievementsCount')
  if (cuentaVieja) cuentaVieja.textContent = `${unlocked.length} de ${achievementsCache.length}`
  ponerLogrosEnFranja(unlocked.length, achievementsCache.length)
  contarPestania('logros', unlocked.length)
  // La tarjeta como en Steam (1565): medallas en fila y «Ver todos».
  const abrir = (logro) =>
    import('./logro-ficha.js').then((m) =>
      m.abrirLogro(logro, {
        tiene: unlocked.includes(logro.id),
        propia: true,
        destacado: currentProfile?.showcase_achievement === logro.id,
        alDestacar: (l) => {
          currentProfile = { ...currentProfile, showcase_achievement: l.id }
          loadAchievements(currentProfile)
        },
      })
    )
  import('./perfil-logros.js').then((m) => m.pintarLogros(grid, {
    todos: achievementsCache, tengo: unlocked, propia: true, alTocar: abrir,
    destacado: document.getElementById('logroDestacado'),
    cifras: { total_xp: profile?.total_xp, approved_guides_count: guiasAprobadas },
  })).catch(() => {})
  const destacado = achievementsCache.find((a) => a.id === profile?.showcase_achievement)
  // El aro del tema en tu foto (1591), si el destacado es el de completar un tema.
  import('./perfil-aro.js').then((m) => m.ponerAroDeTema(document.getElementById('heroAvatarWrap'), destacado)).catch(() => {})
  const linea = document.getElementById('logroDestacado')
  if (linea) {
    linea.hidden = false
    linea.innerHTML = destacado
      ? `<span class="icon rarity-${escapeHtml(destacado.rarity || 'bronze')}">${achievementIconHtml(destacado, 22)}</span><span class="perfil-logro-destacado-t"><b>${escapeHtml(destacado.title)}</b><small>Tu logro destacado</small></span><button type="button" class="link-btn" data-editar-perfil>Cambiar</button>`
      : `<span>Sin logro destacado.</span><button type="button" class="link-btn" data-editar-perfil>Elegir uno</button>`
    linea.querySelector('[data-editar-perfil]').addEventListener('click', () => document.getElementById('btnEditProfile')?.click())
  }
}

async function loadMedallero(session) {
  const caja = document.getElementById('medalleroPerfil')
  if (!caja) return
  const { medallasPorCurso } = await import('./medallero.js')
  const html = medalleroHtml(await medallasPorCurso(session.user.id))
  caja.hidden = !html
  caja.innerHTML = html
}

let foroCargado = false
async function cargarForoUnaVez() {
  if (foroCargado || !currentSession) return
  foroCargado = true
  const { pintarActividadDelForo } = await import('./foro-actividad.js')
  await pintarActividadDelForo(document.getElementById('foroActividad'), currentSession.user.id, { esMio: true })
}

let torneosCargado = false
async function cargarMisTorneosUnaVez() {
  if (torneosCargado || !currentSession) return
  torneosCargado = true
  await pintarTorneosDe(document.getElementById('misTorneos'), { userId: currentSession.user.id, propia: true, logros: currentProfile?.achievements || [] })
}

montarPestanias({
  propia: true,
  alAbrir: (cual) => {
    if (cual === 'foro') cargarForoUnaVez()
    if (cual === 'torneos') cargarMisTorneosUnaVez()
  },
})

// ── Siguiendo / Seguidores ──
function followChipHtml(p) {
  const name = displayName(p, '')
  const estiloAvatar = avatarStyle(p)
  return `<a class="follow-avatar-chip" href="${profileUrl(p)}"${atributosDeRango(p)}><span class="mini-avatar" style="${estiloAvatar}">${p.avatar_url ? '' : getInitial(name)}</span>${escapeHtml(name)}</a>`
}

let followingCache = []
let followerCache = []

async function loadFollowSummary(session) {
  const [{ data: following }, { data: followers }] = await Promise.all([
    supabase.from('user_follows').select('following_id').eq('follower_id', session.user.id),
    supabase.from('user_follows').select('follower_id').eq('following_id', session.user.id),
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
  // En caras (1270); en el tuyo, los que tú sigues van delante.
  pintarSocial({ seguidores: followerCache, siguiendo: followingIds.length, conocidos: new Set(followingIds) })
}

function openFollowListModal(title, list, emptyMessage) {
  openModal(`
    <h3>${title}</h3>
    <div class="follow-avatar-row">${list.length ? list.map(followChipHtml).join('') : `<p class="empty-state">${emptyMessage}</p>`}</div>`)
}

document.getElementById('btnShowFollowing')?.addEventListener('click', () =>
  openFollowListModal('Siguiendo', followingCache, 'Todavía no sigues a nadie.')
)
document.getElementById('btnShowFollowers')?.addEventListener('click', () =>
  openFollowListModal('Seguidores', followerCache, 'Todavía no tienes seguidores.')
)

async function loadCompletedCourses(session) {
  const { data } = await supabase
    .from('user_progress')
    .select('completed_at, guides(title)')
    .eq('user_id', session.user.id)
    .eq('status', 'completed')
    .order('completed_at', { ascending: false })

  // Solo si hay alguno (867): es un historial, no un hueco que llenar.
  const container = document.getElementById('completedCourses')
  if (!data || data.length === 0) return
  container.hidden = false
  container.innerHTML = `<h2 class="section-title">Cursos hechos</h2>` + data
    .filter((row) => row.guides)
    .map(
      (row) => `
    <div class="completed-course-row">
      <span>${escapeHtml(row.guides.title)}</span>
      <span class="date">${new Date(row.completed_at).toLocaleDateString('es-ES')}</span>
    </div>`
    )
    .join('')
}

// ── Foto y banner ──
document.getElementById('btnEditBanner')?.addEventListener('click', (e) => {
  e.stopPropagation()
  document.getElementById('bannerFileInput').click()
})
document.getElementById('btnEditAvatar')?.addEventListener('click', (e) => {
  e.stopPropagation()
  document.getElementById('avatarFileInput').click()
})

document.getElementById('bannerFileInput')?.addEventListener('change', async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const url = await uploadProfileImage(currentSession.user.id, file, 'banner')
    await supabase.from('user_profiles').update({ banner_url: url }).eq('id', currentSession.user.id)
    currentProfile = { ...currentProfile, banner_url: url }
    applyHeroVisuals(currentProfile, displayName(currentProfile, currentSession.user.email))
  } catch (err) {
    showToast('No se pudo subir la imagen: ' + err.message)
  }
})

document.getElementById('avatarFileInput')?.addEventListener('change', async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const url = await uploadProfileImage(currentSession.user.id, file, 'avatar')
    await supabase.from('user_profiles').update({ avatar_url: url }).eq('id', currentSession.user.id)
    currentProfile = { ...currentProfile, avatar_url: url }
    applyHeroVisuals(currentProfile, displayName(currentProfile, currentSession.user.email))
  } catch (err) {
    showToast('No se pudo subir la imagen: ' + err.message)
  }
})

// ── Mis guías ──
let myGuidesCache = []

async function loadGuideStats(userId) {
  const { data, error } = await supabase.rpc('guide_author_stats', { p_author: userId })
  if (error) return {}
  return Object.fromEntries((data || []).map((r) => [r.guide_id, r]))
}

function statsHtml(s) {
  if (!s) return ''
  const publicada = !!s.published_at
  if (!publicada) return ''

  const total = (s.lecturas || 0) + Number(s.guardados || 0) + Number(s.comentarios || 0) + Number(s.agradecimientos || 0)
  if (total === 0) {
    return `<p class="my-guide-stats my-guide-stats-vacio">Publicada hace poco — todavía no ha pasado nada por aquí.</p>`
  }

  const trozo = (n, uno, varios) => (Number(n) > 0 ? `<span><strong>${n}</strong> ${Number(n) === 1 ? uno : varios}</span>` : '')
  return `
    <p class="my-guide-stats">
      ${trozo(s.lecturas, 'lectura', 'lecturas')}
      ${Number(s.agradecimientos) > 0 ? `<span>A <strong>${s.agradecimientos}</strong> ${Number(s.agradecimientos) === 1 ? 'le ha' : 'les ha'} servido</span>` : ''}
      ${trozo(s.guardados, 'guardado', 'guardados')}
      ${trozo(s.comentarios, 'comentario', 'comentarios')}
    </p>`
}

async function loadMyGuides(session) {
  const [{ data }, stats] = await Promise.all([
    supabase
      .from('guides')
      .select('id, title, slug, kind, description, level, estimated_mins, cover_image, guide_rarity, cover_emoji, review_status, published_at, rejection_reason, categories(name, slug, emoji)')
      .eq('author_id', session.user.id)
      .eq('kind', 'guide')
      .order('submitted_at', { ascending: false, nullsFirst: false }),
    loadGuideStats(session.user.id),
  ])

  myGuidesCache = data || []
  const sugerencias = await sugerenciasPendientes(myGuidesCache.map((g) => g.id)).catch(() => ({}))
  const container = document.getElementById('myGuidesList')

  if (myGuidesCache.length === 0) {
    container.innerHTML = `<p class="empty-state">Todavía no has creado ninguna guía. Anímate a compartir lo que sabes.<br>
      ¿No sabes de qué? <a href="/usuarios.html#peticiones">Mira lo que está pidiendo la gente</a>.</p>`
    return
  }

  // Tarjetas con su portada, como las de Aprender (1566, PINGU: «las guías se
  // muestran así como una lista… está horrible»). Lo tuyo va encima: el estado
  // si no está publicada, «⋯» con Ver, Editar y Borrar, y lo que ha pasado.
  // Se ven 4; «Ver las N» enseña el resto.
  const VISIBLES = 4
  container.innerHTML = `<div class="guia-rejilla perfil-guias mis-guias">${myGuidesCache
    .map((g, i) => {
      const status = estadoDeGuia(g)
      const canEdit = ['draft', 'rejected', 'pending', 'approved'].includes(g.review_status)
      const canDelete = g.review_status === 'draft' || g.review_status === 'rejected'
      return `
      <div class="mi-guia${i >= VISIBLES ? ' mi-guia-mas-tarde' : ''}" data-mi-guia="${g.id}">
        ${tarjetaDeGuia({ ...g, title: g.title || 'Sin título' })}
        ${status === ESTADOS.publicada ? '' : `<span class="badge mi-guia-estado ${status.clase}">${escapeHtml(status.texto)}</span>`}
        <button type="button" class="mi-guia-boton" data-mi-guia-menu aria-haspopup="true" aria-expanded="false" aria-label="${escapeHtml(`Opciones de «${g.title || 'Sin título'}»`)}">${icons.moreHorizontal ? icons.moreHorizontal(18) : '⋯'}</button>
        <span class="mi-guia-menu" hidden>
          ${g.slug ? `<a class="my-guide-ver" href="/guia?slug=${encodeURIComponent(g.slug)}">${status === ESTADOS.publicada ? 'Ver' : 'Vista previa'}</a>` : ''}
          ${canEdit ? `<button type="button" data-edit="${g.id}">Editar</button>` : ''}
          ${canDelete ? `<button type="button" class="danger" data-delete="${g.id}">Borrar</button>` : ''}
        </span>
        ${g.review_status === 'rejected' && g.rejection_reason ? `<p class="my-guide-reason">Motivo del rechazo: ${escapeHtml(g.rejection_reason)}</p>` : ''}
        ${statsHtml(stats[g.id])}
        ${
          (sugerencias[g.id] || []).length
            ? `<button type="button" class="my-guide-sugerencias" data-sugerencias="${g.id}">
                 ${icons.flag(13)} ${sugerencias[g.id].length} ${sugerencias[g.id].length === 1 ? 'corrección sugerida' : 'correcciones sugeridas'}
               </button>`
            : ''
        }
      </div>`
    })
    .join('')}</div>${myGuidesCache.length > VISIBLES ? `<button type="button" class="btn-secondary perfil-ver-mas" data-mis-guias-todas>Ver las ${myGuidesCache.length} guías</button>` : ''}`

  container.querySelector('[data-mis-guias-todas]')?.addEventListener('click', (e) => {
    container.querySelector('.mis-guias').classList.add('todas')
    e.currentTarget.remove()
  })
  // El «⋯» de cada tarjeta: abre su menú y cierra los demás.
  container.onclick = (e) => {
    const boton = e.target.closest('[data-mi-guia-menu]')
    for (const m of container.querySelectorAll('.mi-guia-menu')) {
      const suyo = boton && m.previousElementSibling === boton
      m.hidden = suyo ? !m.hidden : true
      m.previousElementSibling?.setAttribute('aria-expanded', String(!m.hidden))
    }
  }

  container.querySelectorAll('[data-sugerencias]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const guia = myGuidesCache.find((g) => g.id === btn.dataset.sugerencias)
      abrirSugerencias(guia, sugerencias[btn.dataset.sugerencias] || [], session)
    })
  )

  const pedida = new URLSearchParams(window.location.search).get('sugerencias')
  if (pedida && (sugerencias[pedida] || []).length) {
    const guia = myGuidesCache.find((g) => g.id === pedida)
    if (guia) {
      abrirSugerencias(guia, sugerencias[pedida], session)
      const limpia = new URL(window.location.href)
      limpia.searchParams.delete('sugerencias')
      window.history.replaceState({}, '', limpia)
    }
  }

  container.querySelectorAll('[data-edit]').forEach((btn) =>
    btn.addEventListener('click', () => (window.location.href = `/editor-guia.html?id=${btn.dataset.edit}`))
  )
  container.querySelectorAll('[data-delete]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta guía? No se puede deshacer.')) return
      await supabase.from('guides').delete().eq('id', btn.dataset.delete)
      loadMyGuides(currentSession)
    })
  )
}

function abrirSugerencias(guia, lista, session) {
  if (!guia) return
  const overlay = document.createElement('div')
  overlay.className = 'modal-overlay'
  overlay.innerHTML = `
    <div class="modal-box modal-box-wide" role="dialog" aria-modal="true" aria-label="Correcciones sugeridas">
      <button type="button" class="modal-close" data-cerrar aria-label="Cerrar">×</button>
      <h3>Correcciones sugeridas</h3>
      <p class="subtext">En <strong>${escapeHtml(guia.title || 'tu guía')}</strong>. Aceptar no cambia el texto —
        quiere decir "tienes razón, ya lo he arreglado", y acredita a quien avisó.</p>
      <div id="listaSugerencias"></div>
    </div>`
  document.body.appendChild(overlay)

  const cerrar = () => overlay.remove()
  overlay.querySelector('[data-cerrar]').addEventListener('click', cerrar)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) cerrar()
  })
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') {
      cerrar()
      document.removeEventListener('keydown', esc)
    }
  })

  const lista_el = overlay.querySelector('#listaSugerencias')
  const pintar = () => {
    if (lista.length === 0) {
      lista_el.innerHTML = `<p class="empty-state">No queda ninguna pendiente.</p>`
      return
    }
    lista_el.innerHTML = lista
      .map(
        (s) => `
      <div class="sugerencia-item" data-id="${s.id}">
        ${s.quote ? `<p class="sugerencia-cita">“${escapeHtml(s.quote)}”</p>` : ''}
        <p class="sugerencia-cuerpo">${escapeHtml(s.body)}</p>
        <div class="sugerencia-item-acciones">
          <button type="button" class="btn-primary" data-aceptar="${s.id}">Aceptar</button>
          <button type="button" class="btn-secondary" data-descartar="${s.id}">Descartar</button>
        </div>
      </div>`
      )
      .join('')

    lista_el.querySelectorAll('[data-aceptar], [data-descartar]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.aceptar || btn.dataset.descartar
        const acepta = !!btn.dataset.aceptar
        const s = lista.find((x) => x.id === id)
        const donde = lista.indexOf(s)
        lista.splice(donde, 1)
        pintar()
        const { error } = await resolverSugerencia(s, acepta, guia.title, guia.slug)
        if (error) {
          lista.splice(donde, 0, s)
          pintar()
          showToast('No se ha podido guardar: ' + error.message, 'error')
          return
        }
        showToast(acepta ? 'Aceptada. Se le ha avisado y aparece acreditado en la guía.' : 'Descartada.', 'success')
        if (lista.length === 0) loadMyGuides(session)
      })
    )
  }
  pintar()
}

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

document.getElementById('btnEditProfile')?.addEventListener('click', () => {
  const BANNER_COLORS = ['var(--ice)', 'var(--navy)', 'var(--indigo)', 'var(--success)', 'var(--warning)', 'var(--pink)']
  const unlocked = currentProfile?.achievements || []
  const unlockedAchievements = achievementsCache.filter((a) => unlocked.includes(a.id))

  openModal(`
    <h3>Editar perfil</h3>
    <div class="form-group">
      <label>Nombre visible</label>
      <input id="peDisplayName" value="${escapeHtml(currentProfile?.display_name || '')}" placeholder="Cómo quieres que te vean" />
    </div>
    <div class="form-group">
      <label>Nombre de usuario (para tu enlace público)</label>
      <input id="peUsername" value="${escapeHtml(currentProfile?.username || '')}" placeholder="tu-nombre-de-usuario" />
      <p class="subtext" id="peUsernamePreview" style="margin:0;"></p>
      <p class="subtext" id="peUsernameError" style="margin:0; color:var(--danger); display:none;">Ese nombre de usuario ya está en uso, prueba con otro.</p>
    </div>
    <div class="form-group"><label>Sobre ti</label><textarea id="peBio" placeholder="Cuéntanos algo sobre ti...">${escapeHtml(currentProfile?.bio || '')}</textarea></div>
    ${
      conRedes(currentProfile)
        ? `<fieldset class="form-group pe-redes"><legend>Tus redes</legend><p class="subtext">Salen en tu perfil. Pon tu nombre de usuario o el enlace a tu perfil.</p>
      ${REDES.map((r) => `<label class="pe-red">${icons[r.icono](18)}<span class="sr-only">${r.nombre}</span><input id="pe_${r.col}" value="${escapeHtml(currentProfile?.[r.col] || '')}" placeholder="${r.nombre}" autocomplete="off" autocapitalize="none" spellcheck="false" /></label>`).join('')}
    </fieldset>`
        : ''
    }
    ${
      esCreador(currentProfile)
        ? `<fieldset class="form-group pe-temas"><legend>De qué hablas</legend><p class="subtext">Para que te encuentren en Comunidad → Creadores.</p>
      <div class="pe-temas-chips">${TEMAS.map((t) => `<label class="chip"><input type="checkbox" value="${t.id}" ${(currentProfile?.creador_temas || []).includes(t.id) ? 'checked' : ''} /> ${t.nombre}</label>`).join('')}</div>
    </fieldset>`
        : ''
    }
    <div class="form-group">
      <label>Firma del foro</label>
      <p class="subtext" style="margin:0 0 6px;">Sale al pie de tus mensajes del foro. El mismo editor que los mensajes:
      texto con formato, enlaces o una imagen — con límites: 240 letras, y en el foro la firma se recorta a su altura
      (si pones más, dentro de la firma se hace scroll).</p>
      <div class="rte-wrap rte-compacta">
        <div class="rte-toolbar" id="firmaBarra"></div>
        <div class="rte-surface" id="firmaCuerpo"></div>
      </div>
    </div>
    ${
      currentProfile?.banner_url
        ? ''
        : `<div class="form-group">
      <label>Color de tu cabecera</label>
      <p class="subtext" style="margin:0 0 6px;">Se usa mientras no subas una imagen de cabecera.</p>
      <div class="color-swatch-row" id="peBannerSwatches">
        ${BANNER_COLORS.map((c) => `<span class="color-swatch ${c === (currentProfile?.banner_color || 'var(--ice)') ? 'selected' : ''}" data-color="${c}" style="background:${c}"></span>`).join('')}
      </div>
    </div>`
    }
    <div class="form-group">
      <label>Logro destacado en tu perfil</label>
      <select id="peShowcase">
        <option value="">Ninguno</option>
        ${unlockedAchievements.map((a) => `<option value="${a.id}" ${a.id === currentProfile?.showcase_achievement ? 'selected' : ''}>${escapeHtml(a.title)}</option>`).join('')}
      </select>
    </div>
    <p class="subtext">Los avisos, tu cuenta y la privacidad están en <a href="/ajustes">Ajustes</a>.</p>
    <button class="btn-primary btn-block" id="btnSaveProfileEdit">Guardar</button>`)

  let firmaHtml = currentProfile?.forum_signature || ''
  ;(async () => {
    try {
      const { richTextToolbarHtml, initRichTextEditor } = await import('./richtext-editor.js')
      const { uploadGuideImage } = await import('./app.js')
      const barra = document.getElementById('firmaBarra')
      const superficie = document.getElementById('firmaCuerpo')
      if (!barra || !superficie) return
      barra.innerHTML = richTextToolbarHtml()
      initRichTextEditor({
        toolbarEl: barra,
        surfaceEl: superficie,
        initialHtml: firmaHtml,
        placeholder: 'Ej: Busco cartas de Lugia · Colecciono desde el 99',
        onChange: (html) => {
          firmaHtml = html
        },
        uploadImage: (file) => uploadGuideImage(currentSession.user.id, file),
      })
    } catch {}
  })()

  let selectedBanner = currentProfile?.banner_color || 'var(--ice)'
  modalContent.querySelectorAll('.color-swatch').forEach((sw) =>
    sw.addEventListener('click', () => {
      modalContent.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('selected'))
      sw.classList.add('selected')
      selectedBanner = sw.dataset.color
    })
  )

  const usernameInput = document.getElementById('peUsername')
  const usernamePreview = document.getElementById('peUsernamePreview')
  function updateUsernamePreview() {
    usernamePreview.textContent = `${window.location.host}/usuario/${slugify(usernameInput.value) || '…'}`
  }
  updateUsernamePreview()
  usernameInput.addEventListener('input', updateUsernamePreview)

  document.getElementById('btnSaveProfileEdit').addEventListener('click', async () => {
    const usernameError = document.getElementById('peUsernameError')
    usernameError.style.display = 'none'

    const desiredUsername = slugify(usernameInput.value) || currentProfile?.username
    if (desiredUsername !== currentProfile?.username) {
      const { data: taken } = await supabase.from('user_profiles').select('id').ilike('username', desiredUsername).neq('id', currentSession.user.id).maybeSingle()
      if (taken) {
        usernameError.style.display = 'block'
        return
      }
    }

    const payload = {
      display_name: document.getElementById('peDisplayName').value.trim() || null,
      username: desiredUsername,
      bio: document.getElementById('peBio').value.trim(),
      banner_color: selectedBanner,
      showcase_achievement: document.getElementById('peShowcase').value || null,
    }

    // Las redes (1556): el nombre de la cuenta, aunque peguen el enlace entero.
    if (conRedes(currentProfile)) {
      for (const r of REDES) {
        const cuenta = nombreDeCuenta(r, document.getElementById(`pe_${r.col}`)?.value)
        if (cuenta === null) {
          showToast(`Esa cuenta de ${r.nombre} no parece buena: pon tu nombre de usuario.`)
          return
        }
        payload[r.col] = cuenta || null
      }
    }
    if (esCreador(currentProfile)) payload.creador_temas = [...document.querySelectorAll('.pe-temas input:checked')].map((i) => i.value)

    const { sanitizeRichText } = await import('./richtext-format.js')
    const firmaLimpia = sanitizeRichText(firmaHtml || '')
    const firmaTexto = firmaLimpia.replace(/<[^>]*>/g, '').trim()
    if (firmaTexto.length > 240) {
      showToast('La firma es demasiado larga: 240 letras como mucho.')
      return
    }
    if (firmaLimpia.length > 1000) {
      showToast('La firma es demasiado grande. Con una imagen y una línea de texto va sobrada.')
      return
    }
    payload.forum_signature = firmaTexto || /<img|<tcg/.test(firmaLimpia) ? firmaLimpia : null
    let intento = { ...payload }
    let { error } = await supabase.from('user_profiles').update(intento).eq('id', currentSession.user.id)
    if (error && /forum_signature/.test(error.message || '')) {
      delete intento.forum_signature
      ;({ error } = await supabase.from('user_profiles').update(intento).eq('id', currentSession.user.id))
    }
    if (error) {
      showToast('No se pudo guardar el perfil: ' + error.message)
      return
    }
    closeModal()
    currentProfile = { ...currentProfile, ...payload }
    await loadProfile(currentSession, { fresco: true })
    loadAchievements(currentProfile)
  })
})

async function contarElForo(session) {
  const { contarActividadDelForo } = await import('./foro-actividad.js')
  contarPestania('foro', await contarActividadDelForo(session.user.id))
}

async function contarMisTorneos(session) {
  const { count } = await supabase
    .from('tournament_registrations')
    .select('tournament_id', { count: 'exact', head: true })
    .eq('user_id', session.user.id)
  contarPestania('torneos', count || 0)
}

function montarConPokedoc(userId, propia) {
  pestaniaLista('conpokedoc', true)
  return import('./perfil-creador.js')
    .then((m) =>
      m.pintarConPokedoc(document.getElementById('perfilConPokedoc'), { userId, propia, perfil: propia ? currentProfile : null }).then((items) => {
        ponerCifraCreador(items.length)
        return m.bloqueResumenHtml(items)
      })
    )
    .catch(() => '')
}

async function init() {
  const session = await requireAuth()
  if (!session) return
  currentSession = session
  vistaVigilada(claveDeVista('perfil', session.user.id), ['heroInfo', 'btnLevelInfo', 'franjaLogros', 'heroAvatar', 'profileStats', 'perfilTrueque', 'followersCount', 'followingCount', 'achievementsCount', 'achievementsGrid', 'myGuidesList'], { atributos: ['heroBanner', 'heroAvatar', 'heroAvatarWrap'] })

  const profile = await loadProfile(session)
  import('./perfil-trueque.js').then((m) => m.montarTrueque(document.getElementById('perfilTrueque'), { persona: { ...(currentProfile || {}), id: session.user.id }, sesion: session, propia: true })).catch(() => {})
  // «Invita a tus amigos» ya no va en el perfil (1555): está en el menú «Tú» y en Ajustes.
  import('./perfil-cambios.js').then((m) => m.pintarCambiosDe(document.getElementById('perfilCambios'), { ...(currentProfile || {}), id: session.user.id }, session, { propia: true })).catch(() => {})
  import('./perfil-coleccion.js').then((m) => m.pintarColeccionDe(document.getElementById('perfilColeccion'), { ...(currentProfile || {}), id: session.user.id }, { propia: true, avisar: showToast })).catch(() => {})
  // Un creador (1556): su pestaña «Con PokeDoc», su cifra y, en el Resumen, lo primero.
  const conPokedoc = esCreador(currentProfile) ? montarConPokedoc(session.user.id, true) : ''
  const resumen = import('./perfil-resumen.js')
  resumen.then((m) => m.pintarResumen(document.getElementById('perfilResumen'), { userId: session.user.id, propia: true, logros: currentProfile?.achievements || [], arriba: conPokedoc })).catch(() => {})
  import('./vitrina.js')
    .then((m) => m.montarVitrina(document.getElementById('perfilVitrina'), session.user.id, { propia: true, avisar: showToast, usuario: currentProfile?.username || '', nombre: currentProfile?.display_name || currentProfile?.username || '' }))
    .then((r) => {
      vitrinaLista({ visible: r?.estado === 'ok', conCartas: r?.estado === 'ok' && r.cartas.length > 0 })
      ponerCartasEnLosa(document.getElementById('profileStats'), document.getElementById('perfilVitrina'))
      resumen.then((m) => m.ponerVitrinaEnResumen(document.getElementById('perfilResumen'), document.getElementById('perfilVitrina'), currentProfile?.display_name || currentProfile?.username || '')).catch(() => {})
    })
    .catch(() => vitrinaLista({ visible: false, conCartas: false }))
  await Promise.all([
    loadStats(session, profile),
    loadCompletedCourses(session),
    loadMyGuides(session),
    loadFollowSummary(session),
    contarElForo(session),
    contarMisTorneos(session),
    loadMedallero(session),
    loadAchievements(profile),
  ])
  if (document.getElementById('ptab-torneos')?.classList.contains('active')) cargarMisTorneosUnaVez()
  abrirLaQueTengaAlgo()
}

document.getElementById('btnCompartirPerfil')?.addEventListener('click', async () => {
  const url = new URL(profileUrl(currentProfile || {}), window.location.origin).href
  const name = displayName(currentProfile, '')
  try {
    if (navigator.share) await navigator.share({ title: `${name} en PokeDoc`, url })
    else {
      await navigator.clipboard.writeText(url)
      showToast('Enlace copiado.', 'success')
    }
  } catch {}
})

init()
