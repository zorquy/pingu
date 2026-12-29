import { supabase } from './supabase.js'
import { burstConfetti, achievementIconHtml, escapeHtml, getProfile } from './app.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { logClientError } from './error-log.js'
import { NIVELES, RANGOS_COLABORADOR, milesXp } from './niveles.js'

let achievementsCache = null
// Dos que piden a la vez esperan a la misma consulta (983).
let achievementsPedidos = null

export async function getAllAchievements() {
  if (achievementsCache) return achievementsCache
  achievementsPedidos ??= supabase
    .from('achievement_definitions')
    .select('*')
    .eq('is_active', true)
    .order('xp_reward')
    .then(({ data }) => {
      achievementsCache = data || []
      return achievementsCache
    })
    .finally(() => { achievementsPedidos = null })
  return achievementsPedidos
}

export function invalidateAchievementsCache() {
  achievementsCache = null
}

export const LEVEL_THRESHOLDS = NIVELES

export function calculateLevel(xp) {
  const total = xp || 0
  const match = [...LEVEL_THRESHOLDS].reverse().find((l) => total >= l.min)
  return (match || LEVEL_THRESHOLDS[0]).level
}

export const NIVEL_ESTILOS = Object.fromEntries(NIVELES.map((n) => [n.level, { color: n.color, icono: n.icono, especial: !!n.especial }]))

export const esPrimerNivel = (nivel) => nivel === LEVEL_THRESHOLDS[0].level

export function levelBadgeHtml(nivel, tamanoIcono = 12) {
  const estilo = NIVEL_ESTILOS[nivel]
  if (!estilo) return `<span class="nivel-chapa">${escapeHtml(nivel || '')}</span>`
  const dibujo = icons[estilo.icono]
  return `<span class="nivel-chapa${estilo.especial ? ' nivel-chapa-especial' : ''}" style="--chapa:${estilo.color}">${
    dibujo ? dibujo(tamanoIcono) : ''
  }${escapeHtml(nivel)}</span>`
}

function celebrarSubidaDeNivel(nivel) {
  // Con «Compartir» (873): la hoja común, por import(), solo si se pulsa.
  const compartir = () => import('./logro-compartir.js').then((m) => m.compartirNivel(nivel)).catch(() => {})
  import('./celebrar-momento.js')
    .then((m) => m.celebrarNivel(nivel, { compartir }))
    .catch(() => {
      try {
        burstConfetti()
        showToast(`¡Has subido de nivel! Ahora eres ${nivel}.`, 'success', { accion: { texto: 'Compartir', alPulsar: compartir } })
      } catch {
        /* nada: era solo la fiesta */
      }
    })
}

export function celebrarSiSubeDeNivel(antes, despues) {
  if (calculateLevel(antes) !== calculateLevel(despues)) celebrarSubidaDeNivel(calculateLevel(despues))
}

export const CONTRIBUTOR_TIERS = RANGOS_COLABORADOR.map((r) => ({ min: r.min, title: r.title, icon: icons[r.icono] }))

export function contributorTier(approvedGuidesCount) {
  const tier = [...CONTRIBUTOR_TIERS].reverse().find((t) => approvedGuidesCount >= t.min) || CONTRIBUTOR_TIERS[0]
  return { title: tier.title, icon: tier.icon(16) }
}

export function levelLadderHtml(xp, { ajeno = false } = {}) {
  const progreso = levelProgress(xp)
  return `
    <h3>Niveles</h3>
    <p class="subtext" style="margin-bottom:14px;">${
      ajeno ? 'El nivel sube automáticamente según el XP total.' : 'Subes de nivel automáticamente según tu XP total.'
    }</p>
    <div class="ladder-list ladder-niveles">
      ${LEVEL_THRESHOLDS.map((l, i) => {
        const isCurrent = xp >= l.min && (l.next === null || xp < l.next)
        const pasado = l.next !== null && xp >= l.next
        const siguiente = LEVEL_THRESHOLDS[i + 1]?.level
        const barra = isCurrent
          ? `<div class="ladder-progreso">
               <div class="progress-track"><div class="fill" style="width:${progreso.pct}%"></div></div>
               <span class="subtext">${
                 l.next === null
                   ? `${milesXp(xp)} XP — nivel máximo`
                   : `${milesXp(xp)} / ${milesXp(l.next)} XP — ${ajeno ? 'le faltan' : 'te faltan'} ${milesXp(l.next - xp)} para ${siguiente}`
               }</span>
             </div>`
          : ''
        return `
        <div class="ladder-item ${isCurrent ? 'ladder-item-current' : pasado ? 'ladder-item-pasado' : ''}">
          <div class="ladder-item-main">
            <strong>${levelBadgeHtml(l.level)}</strong>
            <span class="subtext">${milesXp(l.min)}+ XP</span>
            ${barra}
          </div>
          ${isCurrent ? `<span class="badge badge-completed">${ajeno ? 'Su nivel' : 'Tu nivel'}</span>` : ''}
        </div>`
      }).join('')}
    </div>`
}

export function tierLadderHtml(approvedGuidesCount, { ajeno = false } = {}) {
  return `
    <h3>Colaborador</h3>
    <p class="subtext" style="margin-bottom:14px;">${
      ajeno ? 'Depende de cuántas guías suyas ha aprobado la moderación.' : 'Depende de cuántas guías tuyas ha aprobado la moderación.'
    }</p>
    <div class="ladder-list">
      ${CONTRIBUTOR_TIERS.map((t, i) => {
        const nextMin = CONTRIBUTOR_TIERS[i + 1]?.min
        const isCurrent = approvedGuidesCount >= t.min && (nextMin === undefined || approvedGuidesCount < nextMin)
        return `
        <div class="ladder-item ${isCurrent ? 'ladder-item-current' : ''}">
          <span class="ladder-item-icon">${t.icon(18)}</span>
          <div class="ladder-item-main">
            <strong>${t.title}</strong>
            <span class="subtext">${t.min === 0 ? 'Desde el principio' : `${t.min}+ guías aprobadas`}</span>
          </div>
          ${isCurrent ? `<span class="badge badge-completed">${ajeno ? 'Su rango' : 'Tu rango'}</span>` : ''}
        </div>`
      }).join('')}
    </div>`
}

export function levelProgress(xp) {
  const current = LEVEL_THRESHOLDS.find((l) => l.next === null || xp < l.next) || LEVEL_THRESHOLDS[0]
  if (current.next === null) return { ...current, pct: 100 }
  const pct = Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
  return { ...current, pct }
}

const noHayFuncion = (e) =>
  e?.code === 'PGRST202' || e?.code === '42883' || /could not find the function|does not exist/i.test(String(e?.message || ''))

// Dónde tocaste la última vez: de ahí sale volando la XP (1539).
let ultimoToque = null
if (typeof addEventListener === 'function') addEventListener('pointerdown', (e) => { ultimoToque = [e.clientX, e.clientY] }, { capture: true, passive: true })
const vuelaXP = (n) => import('./xp-vuela.js').then((m) => m.xpVuela(n, ultimoToque)).catch(() => {})

const XP_MAX_DE_GOLPE = 500

export async function addXP(userId, amount) {
  if (!amount) return
  // 1611: xp_sumar no acepta más de 500 de golpe. Varios logros a la vez (o un
  // curso doble) pasaban de ahí y se perdía todo el premio: se manda a trozos.
  if (amount > XP_MAX_DE_GOLPE) {
    let total
    for (let resto = amount; resto > 0; resto -= XP_MAX_DE_GOLPE) total = await addXP(userId, Math.min(XP_MAX_DE_GOLPE, resto))
    return total
  }

  const { data: sesion } = await supabase.auth.getSession()
  if (sesion?.session?.user?.id === userId) {
    const { data: total, error } = await supabase.rpc('xp_sumar', { p_cuanto: amount })
    const nuevo = Number(total)
    if (!error && Number.isFinite(nuevo) && nuevo > 0) {
      const antes = calculateLevel(nuevo - amount)
      const ahora = calculateLevel(nuevo)
      vuelaXP(amount)
      if (ahora !== antes) celebrarSubidaDeNivel(ahora)
      await checkAchievements(userId)
      return nuevo
    }
    if (error && !noHayFuncion(error)) {
      logClientError(`No se pudo sumar el XP: ${error.message}`, error.details || error.hint || null)
      throw new Error(error.message)
    }
  }

  const { data } = await supabase.from('user_profiles').select('total_xp').eq('id', userId).single()

  const newXP = (data?.total_xp || 0) + amount
  const nivelAntes = calculateLevel(data?.total_xp || 0)
  const newLevel = calculateLevel(newXP)

  const { error } = await supabase.from('user_profiles').update({ total_xp: newXP, level: newLevel }).eq('id', userId)
  if (error) {
    logClientError(`No se pudo guardar el XP: ${error.message}`, error.details || error.hint || null)
    throw new Error(error.message)
  }

  // Ya está guardado: si con este XP se cruza un umbral, se celebra.
  if (newLevel !== nivelAntes) celebrarSubidaDeNivel(newLevel)
  vuelaXP(amount)

  await checkAchievements(userId)
  return newXP
}

export async function incrementQuizCorrect(userId) {
  const { data } = await supabase.from('user_profiles').select('quiz_correct_count').eq('id', userId).single()
  await supabase
    .from('user_profiles')
    .update({ quiz_correct_count: (data?.quiz_correct_count || 0) + 1 })
    .eq('id', userId)
  await checkAchievements(userId)
}

const STREAK_BONUS_XP = 5

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

// Los días sin entrar entre la última visita y hoy (0: entró ayer).
export const diasPerdidos = (ultima, hoy) => (ultima ? Math.round((Date.parse(hoy) - Date.parse(ultima)) / 86400_000) - 1 : Infinity)

export const CLAVE_RACHA_PROTEGIDA = 'pokedoc-racha-protegida'

export async function checkDailyStreak(userId) {
  const yaPedido = await getProfile(userId).catch(() => null)
  if (yaPedido?.last_active_date === todayISO()) return yaPedido.current_streak || 0
  let { data: profile, error } = await supabase
    .from('user_profiles')
    .select('current_streak, last_active_date, streak_shields')
    .eq('id', userId)
    .single()
  let sinProtector = false
  if (error) {
    sinProtector = true
    ;({ data: profile } = await supabase
      .from('user_profiles')
      .select('current_streak, last_active_date')
      .eq('id', userId)
      .single())
  }
  if (!profile) return null

  const today = todayISO()
  if (profile.last_active_date === today) return profile.current_streak || 0

  let escudos = sinProtector ? 0 : profile.streak_shields || 0
  const perdidos = diasPerdidos(profile.last_active_date, today)
  let newStreak
  if (perdidos <= 0) {
    newStreak = (profile.current_streak || 0) + 1
  } else if (perdidos <= escudos) {
    escudos -= perdidos
    newStreak = (profile.current_streak || 0) + 1
    try {
      sessionStorage.setItem(CLAVE_RACHA_PROTEGIDA, String(perdidos))
    } catch {}
  } else {
    newStreak = 1
  }

  if (!sinProtector && newStreak > 0 && newStreak % 7 === 0) escudos = Math.max(escudos, Math.min(escudos + 1, 2))

  const cambios = sinProtector
    ? { current_streak: newStreak, last_active_date: today }
    : { current_streak: newStreak, last_active_date: today, streak_shields: escudos }
  await supabase.from('user_profiles').update(cambios).eq('id', userId)
  await addXP(userId, STREAK_BONUS_XP)
  // 7, 30 y 100 días, en grande (1399); con el protector ganado si toca.
  if (newStreak === 7 || newStreak === 30 || newStreak === 100) {
    const escudo = !sinProtector && newStreak % 7 === 0
    import('./celebrar-momento.js').then((m) => m.celebrarRacha(newStreak, { escudo, hoy: today })).catch(() => {})
  }
  return newStreak
}

export async function markCourseStarted(userId, guideId) {
  const { error } = await supabase.from('user_progress').upsert(
    {
      user_id: userId,
      guide_id: guideId,
      status: 'started',
      started_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,guide_id' }
  )
  if (error) {
    logClientError(`No se pudo marcar el curso como empezado: ${error.message}`, error.details || error.hint || null)
    throw new Error(error.message)
  }
}

export const READ_XP = 10

export async function markGuideRead(userId, guideId) {
  const { data: existing, error: readError } = await supabase
    .from('user_progress')
    .select('read_at')
    .eq('user_id', userId)
    .eq('guide_id', guideId)
    .maybeSingle()

  if (readError) {
    logClientError(`No se pudo comprobar si la guía estaba leída: ${readError.message}`, readError.details || null)
    throw new Error(readError.message)
  }
  if (existing?.read_at) return false

  const { error } = await supabase.from('user_progress').upsert(
    { user_id: userId, guide_id: guideId, read_at: new Date().toISOString() },
    { onConflict: 'user_id,guide_id' }
  )
  if (error) {
    logClientError(`No se pudo marcar la guía como leída: ${error.message}`, error.details || error.hint || null)
    throw new Error(error.message)
  }

  await addXP(userId, READ_XP)
  return true
}

export async function markCourseCompleted(userId, guideId, xpEarned = 20) {
  const { error } = await supabase.from('user_progress').upsert(
    {
      user_id: userId,
      guide_id: guideId,
      status: 'completed',
      completed_at: new Date().toISOString(),
      xp_earned: xpEarned,
    },
    { onConflict: 'user_id,guide_id' }
  )
  if (error) {
    logClientError(`No se pudo guardar el curso completado: ${error.message}`, error.details || error.hint || null)
    throw new Error(error.message)
  }

  await addXP(userId, xpEarned)
  await checkAchievements(userId)
}

function achievementValue(condition, stats) {
  switch (condition?.type) {
    case 'total_xp':
      return stats.totalXp
    case 'quiz_correct_count':
      return stats.quizCorrectCount
    case 'approved_guides_count':
      return stats.approvedGuidesCount
    case 'primeros_pasos':
      return stats.primerosPasos
    case 'forum_posts_count':
      return stats.mensajesForo
    case 'forum_threads_count':
      return stats.temasForo
    case 'forum_reactions_received':
      return stats.reaccionesRecibidas
    case 'referrals_count':
      return stats.invitados
    case 'collection_cards_count':
      return stats.coleccion?.cartas || 0
    case 'collection_sets_complete':
      return stats.coleccion?.setsCompletos || 0
    case 'collection_top_card_eur':
      return stats.coleccion?.cartaMasCara || 0
    case 'collection_illustrator_cards':
      return stats.coleccion?.maxIlustrador || 0
    case 'collection_pokedex_regions':
      return stats.coleccion?.regiones || 0
    case 'trades_done_count':
      return stats.coleccion?.cambios || 0
    // «Muy de fiar» (1224): 1 si ya lo es (lo cuenta cambios-hechos.js).
    case 'trades_trusted':
      return stats.coleccion?.muyDeFiar || 0
    case 'was_referred':
      return stats.invitado
    case 'retos_racha':
      return stats.retos?.mejorRacha || 0
    case 'retos_perfectos':
      return stats.retos?.diasPerfectos || 0
    case 'carta_primera':
      return stats.retos?.cartaPrimera || 0
    case 'carta_aciertos':
      return stats.retos?.cartaAciertos || 0
    case 'caro_perfectos':
      return stats.retos?.caroPerfectos || 0
    case 'retos_jugados':
      return stats.retos?.jugados || 0
    // Todos los cursos de un tema (1591): lo sabe el curso al acabar (`extra.temasCompletos`).
    case 'cursos_tema':
      return (stats.temasCompletos || []).includes(condition.tema) ? 1 : 0
    case 'completed_guides_count':
    default:
      return stats.completedCount
  }
}

// Lo que llevas hecho de cada logro que se cuenta. Lo mira `checkAchievements` y lo enseña la app (1738).
async function numerosDe(userId, extra = null) {
  const [
    { count: completedCount },
    { count: approvedGuidesCount },
    { data: profile },
    achievements,
    { count: leidasCount },
    { count: mensajesForoCount },
    privado,
  ] = await Promise.all([
    supabase
      .from('user_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed'),
    supabase
      .from('guides')
      .select('*', { count: 'exact', head: true })
      .eq('author_id', userId)
      .eq('review_status', 'approved')
      .eq('kind', 'guide'),
    supabase
      .from('user_profiles')
      .select('total_xp, achievements, quiz_correct_count')
      .eq('id', userId)
      .single(),
    getAllAchievements(),
    supabase
      .from('user_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .not('read_at', 'is', null),
    supabase.from('forum_posts').select('*', { count: 'exact', head: true }).eq('author_id', userId),
    // Quién te invitó es privado desde la 1306 (y sin la migración, del perfil).
    import('./perfil-privado.js').then(({ leerPrivado }) => leerPrivado(supabase, userId)).catch(() => ({})),
  ])

  const tiposActivos = new Set(achievements.map((a) => a.condition?.type))
  let temasForo = 0
  let reaccionesForo = 0
  if (tiposActivos.has('forum_threads_count')) {
    const { count } = await supabase.from('forum_threads').select('id', { count: 'exact', head: true }).eq('author_id', userId)
    temasForo = count || 0
  }
  let invitados = 0
  if (tiposActivos.has('referrals_count')) {
    const { misInvitados } = await import('./perfil-privado.js')
    invitados = (await misInvitados(supabase, userId)).total || 0
  }
  if (tiposActivos.has('forum_reactions_received')) {
    const { count } = await supabase
      .from('forum_post_reactions')
      .select('post_id, post:forum_posts!inner(author_id)', { count: 'exact', head: true })
      .eq('post.author_id', userId)
    reaccionesForo = count || 0
  }

  let retos = extra?.retos || null
  if (!retos && ['retos_racha', 'retos_perfectos', 'carta_primera', 'carta_aciertos', 'caro_perfectos', 'retos_jugados'].some((t) => tiposActivos.has(t))) {
    try {
      const { data } = await supabase.rpc('retos_mis_numeros', { p_dias: 1 })
      retos = data || null
    } catch {
      retos = null
    }
  }

  if (!profile) return null

  const unlocked = profile.achievements || []
  const stats = {
    completedCount: completedCount || 0,
    totalXp: profile.total_xp || 0,
    quizCorrectCount: profile.quiz_correct_count || 0,
    approvedGuidesCount: approvedGuidesCount || 0,
    mensajesForo: mensajesForoCount || 0,
    temasForo,
    reaccionesRecibidas: reaccionesForo,
    invitados,
    invitado: privado?.referred_by ? 1 : 0,
    coleccion: extra?.coleccion || null,
    retos,
    temasCompletos: extra?.temasCompletos || [],
    primerosPasos:
      ((leidasCount || 0) > 0 ? 1 : 0) +
      ((completedCount || 0) > 0 ? 1 : 0) +
      ((mensajesForoCount || 0) > 0 ? 1 : 0),
  }
  return { achievements, unlocked, stats }
}

// Los de un tema o un quiz no salen: la cuenta que los da no es la que dice su frase, y sería enseñar un número falso.
const SE_CUENTAN = /^(total_xp|completed_guides_count|quiz_correct_count|approved_guides_count|forum_|referrals_count|collection_|trades_done_count|retos_|carta_aciertos|caro_perfectos)/
export async function avancesDeLogros(userId, extra = null) {
  const n = await numerosDe(userId, extra)
  if (!n) return {}
  return Object.fromEntries(n.achievements.filter((a) => !n.unlocked.includes(a.id) && Number(a.condition?.count) > 1 && SE_CUENTAN.test(a.condition.type)).map((a) => [a.id, { lleva: Math.min(Math.floor(Number(achievementValue(a.condition, n.stats)) || 0), Number(a.condition.count)), meta: Number(a.condition.count) }]))
}

export async function checkAchievements(userId, extra = null) {
  const numeros = await numerosDe(userId, extra)
  if (!numeros) return []
  const { achievements, unlocked, stats } = numeros
  const newlyUnlocked = []

  for (const a of achievements) {
    if (unlocked.includes(a.id)) continue
    const value = achievementValue(a.condition, stats)
    const threshold = a.condition?.count ?? Infinity
    if (value >= threshold) newlyUnlocked.push(a)
  }

  if (newlyUnlocked.length > 0) {
    // Si no se ha guardado, ni XP ni fiesta: `addXP` vuelve a mirar los logros y daría vueltas sin parar (1699).
    const { error } = await supabase
      .from('user_profiles')
      .update({ achievements: [...unlocked, ...newlyUnlocked.map((a) => a.id)] })
      .eq('id', userId)
    if (error) return []

    const bonusXp = newlyUnlocked.reduce((sum, a) => sum + (a.xp_reward || 0), 0)
    if (bonusXp > 0) await addXP(userId, bonusXp)

    // En la app hacen cola, uno detrás de otro (1737); en la web, el primero.
    for (const a of newlyUnlocked.slice(0, typeof document === 'undefined' ? 3 : 1)) showAchievementModal(a)
  }

  return newlyUnlocked.map((a) => a.id)
}

export function showAchievementModal(achievement) {
  if (!achievement) return
  // La app nativa no tiene página: su puente lo celebra (1668).
  if (typeof document === 'undefined') return void import('./celebrar-momento.js').then((m) => m.celebrarLogro?.(achievement)).catch(() => {})

  burstConfetti()

  let modal = document.getElementById('achievementModal')
  if (!modal) {
    modal = document.createElement('div')
    modal.id = 'achievementModal'
    modal.className = 'achievement-modal'
    modal.innerHTML = `
      <div class="achievement-card">
        <div class="achievement-cabeza"><span class="achievement-mascota"></span><div class="achievement-icon" id="achievementIcon"></div></div>
        <h3 id="achievementName"></h3>
        <p id="achievementDesc"></p>
        <div class="achievement-xp">+<span id="achievementXP"></span> XP</div>
        <button class="btn-primary btn-block" id="achievementCloseBtn">¡Genial!</button>
        <button type="button" class="btn-secondary btn-block" id="achievementShareBtn">Compartir</button>
      </div>`
    document.body.appendChild(modal)
    modal.querySelector('#achievementCloseBtn').addEventListener('click', closeAchievementModal)
    modal.querySelector('#achievementShareBtn').addEventListener('click', () => {
      const logro = modal.__logro
      if (logro) import('./logro-compartir.js').then((m) => m.compartirLogro(logro)).catch(() => {})
    })
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAchievementModal()
    })
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeAchievementModal()
    })
  }

  const iconEl = modal.querySelector('#achievementIcon')
  iconEl.innerHTML = achievementIconHtml(achievement, 42)
  iconEl.className = `achievement-icon rarity-${achievement.rarity || 'bronze'}`
  modal.querySelector('#achievementName').textContent = achievement.title
  modal.querySelector('#achievementDesc').textContent = achievement.description || ''
  modal.querySelector('#achievementXP').textContent = achievement.xp_reward || 0
  modal.__logro = achievement
  modal.querySelector('.achievement-mascota').outerHTML = '<span class="achievement-mascota mascota-3d" data-mascota="bailar"></span>'
  modal.classList.remove('hidden')
}

export function closeAchievementModal() {
  const modal = document.getElementById('achievementModal')
  if (modal) modal.classList.add('hidden')
}
