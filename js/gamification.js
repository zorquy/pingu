import { supabase } from './supabase.js'
import { burstConfetti, achievementIconHtml, escapeHtml, getProfile } from './app.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { logClientError } from './error-log.js'
import { NIVELES, RANGOS_COLABORADOR, milesXp } from './niveles.js'

// Los logros se gestionan desde /admin en la tabla `achievement_definitions`.
// `condition` es jsonb: { type: 'completed_guides_count' | 'total_xp' | 'quiz_correct_count', count: number }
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

// Los niveles viven en js/niveles.js (1124: diez, de Novato a Maestro),
// que también lee la insignia de las firmas. `next` es el umbral siguiente.
export const LEVEL_THRESHOLDS = NIVELES

// Deriva de LEVEL_THRESHOLDS a propósito: antes esta función repetía los
// mismos números escritos a mano, así que tocar la tabla de niveles sin
// tocar esto (o al revés) dejaba las dos versiones diciendo cosas
// distintas.
export function calculateLevel(xp) {
  const total = xp || 0
  const match = [...LEVEL_THRESHOLDS].reverse().find((l) => total >= l.min)
  return (match || LEVEL_THRESHOLDS[0]).level
}

// El color y el icono de cada nivel. El nivel era una palabra gris que
// no decía nada de un vistazo; con su chapa de color se distingue al
// veterano del recién llegado en el foro, los perfiles y la comunidad,
// igual que ya pasa con las etiquetas de los temas.
export const NIVEL_ESTILOS = Object.fromEntries(NIVELES.map((n) => [n.level, { color: n.color, icono: n.icono, especial: !!n.especial }]))

// La chapa de un nivel. Los colores salen de la tabla de arriba (una
// lista cerrada nuestra, no de la base), así que pueden ir al style con
// tranquilidad; el nombre se escapa por costumbre.
// El primer nivel lo tiene todo el mundo al llegar: en una lista de gente
// es ruido que tapa lo que sí distingue (781, SI9). El perfil sí lo enseña.
export const esPrimerNivel = (nivel) => nivel === LEVEL_THRESHOLDS[0].level

export function levelBadgeHtml(nivel, tamanoIcono = 12) {
  const estilo = NIVEL_ESTILOS[nivel]
  if (!estilo) return `<span class="nivel-chapa">${escapeHtml(nivel || '')}</span>`
  const dibujo = icons[estilo.icono]
  return `<span class="nivel-chapa${estilo.especial ? ' nivel-chapa-especial' : ''}" style="--chapa:${estilo.color}">${
    dibujo ? dibujo(tamanoIcono) : ''
  }${escapeHtml(nivel)}</span>`
}

// La subida de nivel pasaba en silencio: el número cambiaba en el perfil
// y nadie se enteraba. Confeti y un toast, como con los logros — y en un
// try porque una celebración no puede tumbar jamás el guardado del XP.
// Desde la 1399, una pantalla con la mascota (js/celebrar-momento.js, por
// import(): no pesa en la portada); el toast queda si el módulo no llega.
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


// Para quien suma XP por su cuenta en la base (los retos, 835): con el total
// de antes y el de después, la misma fiesta si se cruza un nivel.
export function celebrarSiSubeDeNivel(antes, despues) {
  if (calculateLevel(antes) !== calculateLevel(despues)) celebrarSubidaDeNivel(calculateLevel(despues))
}

// Reputación de colaborador, basada en cuántas guías/cursos ha aprobado
// la moderación (no en XP, que ya mide el progreso como estudiante).
export const CONTRIBUTOR_TIERS = RANGOS_COLABORADOR.map((r) => ({ min: r.min, title: r.title, icon: icons[r.icono] }))

export function contributorTier(approvedGuidesCount) {
  const tier = [...CONTRIBUTOR_TIERS].reverse().find((t) => approvedGuidesCount >= t.min) || CONTRIBUTOR_TIERS[0]
  return { title: tier.title, icon: tier.icon(16) }
}

// Contenido del modal "ver todos los niveles/rangos" — se abre al hacer
// clic en el nivel o en la tarjeta de Colaborador del perfil (propio o
// público), para que cualquiera pueda ver hasta dónde puede llegar.
// `ajeno: true` cuando la escalera se abre sobre OTRA persona (desde el
// foro): mismo contenido, pero hablando de ella y no de ti.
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
        // En tu escalón, además de la chapa: cuánto llevas y cuánto te
        // falta, con su barra. Antes el modal solo decía los umbrales y
        // había que restar de cabeza.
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

// «No existe esa función», de PostgREST (PGRST202) o de PostgreSQL
// (42883). Misma comprobación que `faltaLaRpc` en js/torneos/comun.js,
// copiada a mano porque ese fichero pesa 5,8 KB gzip y la portada no
// tiene ese margen; `test-tanda-388.mjs` vigila que las dos digan lo
// mismo (lección de la 322).
const noHayFuncion = (e) =>
  e?.code === 'PGRST202' || e?.code === '42883' || /could not find the function|does not exist/i.test(String(e?.message || ''))

// Sumar XP sin perderlo: la suma pasa DENTRO de la base, en una frase.
// Leer-sumar-escribir desde aquí perdía el premio que caía en medio —
// medido, 105 donde tocaba 255 cuando el barredor reparte un torneo a la
// vez. El porqué entero, en SCHEMA.md, tanda 388.
export async function addXP(userId, amount) {
  if (!amount) return

  // `xp_sumar` se lo suma a `auth.uid()`: si algún día alguien reparte XP
  // a OTRA persona, esto se va por el camino viejo en vez de sumárselo a
  // quien no toca.
  const { data: sesion } = await supabase.auth.getSession()
  if (sesion?.session?.user?.id === userId) {
    const { data: total, error } = await supabase.rpc('xp_sumar', { p_cuanto: amount })
    // Y no basta con que no haya error: hace falta que conteste un TOTAL.
    // Una respuesta vacía se tomaba por buena y `addXP` devolvía 0 sin
    // haber sumado nada — el premio se daba por dado. «La función
    // contestó» no es «el XP entró», así que sin número se sigue por el
    // camino viejo, que sí escribe.
    const nuevo = Number(total)
    if (!error && Number.isFinite(nuevo) && nuevo > 0) {
      const antes = calculateLevel(nuevo - amount)
      const ahora = calculateLevel(nuevo)
      if (ahora !== antes) celebrarSubidaDeNivel(ahora)
      await checkAchievements(userId)
      return nuevo
    }
    // Un error que NO sea «esa función no existe» es un error de verdad.
    // Sin error pero sin total (la función existe y contestó vacío) no se
    // grita: se sigue callado por el camino viejo, que escribe.
    if (error && !noHayFuncion(error)) {
      logClientError(`No se pudo sumar el XP: ${error.message}`, error.details || error.hint || null)
      throw new Error(error.message)
    }
  }

  // El camino viejo: puente hasta que la migración lleve un tiempo
  // puesta. Pierde XP en una carrera, que es lo que había.
  const { data } = await supabase.from('user_profiles').select('total_xp').eq('id', userId).single()

  const newXP = (data?.total_xp || 0) + amount
  const nivelAntes = calculateLevel(data?.total_xp || 0)
  const newLevel = calculateLevel(newXP)

  const { error } = await supabase.from('user_profiles').update({ total_xp: newXP, level: newLevel }).eq('id', userId)
  if (error) {
    // Si el XP no se guarda, checkAchievements() volvería a ver el mismo
    // total en la siguiente llamada; peor aún, si tampoco se guardan los
    // logros desbloqueados, addXP y checkAchievements se llamarían en
    // bucle. Se corta aquí.
    logClientError(`No se pudo guardar el XP: ${error.message}`, error.details || error.hint || null)
    throw new Error(error.message)
  }

  // Ya está guardado: si con este XP se cruza un umbral, se celebra.
  if (newLevel !== nivelAntes) celebrarSubidaDeNivel(newLevel)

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

// La bienvenida de la portada lee esta marca para avisar «tu protector
// salvó la racha» UNA vez. sessionStorage a propósito: el aviso es de
// esta visita, no un estado que arrastrar días.
export const CLAVE_RACHA_PROTEGIDA = 'pokedoc-racha-protegida'

// Racha diaria: la primera vez que alguien entra cada día suma un pequeño
// bonus de XP y avanza el contador (o lo reinicia a 1 si dejó pasar un día
// sin entrar). Idempotente dentro del mismo día — entrar varias veces el
// mismo día no vuelve a sumar nada.
// Devuelve la racha vigente de HOY (contando la visita de ahora mismo),
// que es lo que enseña el chip de la navbar. Null si no hay perfil.
export async function checkDailyStreak(userId) {
  // Lo normal (todas las páginas menos la primera del día): ya se contó hoy,
  // y eso lo dice el perfil que la barra ya pidió (983), sin otra consulta.
  const yaPedido = await getProfile(userId).catch(() => null)
  if (yaPedido?.last_active_date === todayISO()) return yaPedido.current_streak || 0
  // Entre el despliegue y la migración del protector, streak_shields no
  // existe y el select entero fallaría — y con él, la racha. Si la
  // columna falta, se repliega al camino de siempre, sin escudos.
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

  // Cada protector cubre UN día sin entrar, y se gastan solos (1424: con
  // dos guardados y dos días fuera se perdía la racha igual).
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

  // Cada semana completa de racha, un protector nuevo (tope 2: guardar
  // un cajón de escudos convertiría la racha en algo sin riesgo).
  // Un protector REGALADO puede dejarte en 3 (el de invitar, 1493): ganar el
  // de la semana nunca te quita uno.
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

// Estos dos escritos se hacían sin mirar el `{ error }` que devuelve
// Supabase, así que si la base los rechazaba (por RLS, o porque falta el
// índice único de (user_id, guide_id) que necesita el upsert para
// resolver el onConflict) el curso se veía terminado en pantalla y no se
// guardaba nada, sin ninguna pista de por qué. Ahora el fallo se registra
// y se propaga para que quien llama pueda avisar al usuario.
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

// XP por leerse una guía entera. Menos que un curso a propósito: leer
// cuesta menos que hacer los ejercicios, pero tenía que valer algo — la
// web es sobre todo de guías y hasta ahora leerlas no daba nada.
export const READ_XP = 10

// Devuelve true solo la primera vez que se lee esa guía, para que quien
// llama sepa si debe celebrarlo. Releer no vuelve a dar XP ni cambia la
// fecha original.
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

  // Solo se manda read_at: el upsert no toca `status`, así que si esta
  // guía tenía además un curso empezado o completado, ese estado se
  // queda como estaba.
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
    // Los tres primeros pasos: leer una guía, hacer un curso y escribir en
    // el foro. El valor es cuántos lleva (0 a 3) — ver js/primeros-pasos.js.
    case 'primeros_pasos':
      return stats.primerosPasos
    // Los trofeos del foro: mensajes escritos, temas abiertos y
    // reacciones recibidas. Los define el admin desde /admin, como los
    // demás — aquí solo se les da el número contra el que comparar.
    case 'forum_posts_count':
      return stats.mensajesForo
    case 'forum_threads_count':
      return stats.temasForo
    case 'forum_reactions_received':
      return stats.reaccionesRecibidas
    // Los de "invita a un amigo": cuántas cuentas te señalan como
    // padrino, y si tú mismo llegaste invitado. Cada cual desbloquea el
    // suyo en SU sesión — nada de escrituras cruzadas entre cuentas.
    case 'referrals_count':
      return stats.invitados
    // Los de coleccionista (793, NU9): solo llegan cuando los mira
    // /mi-coleccion, que es quien tiene la colección en memoria; desde
    // cualquier otra página valen 0 y no desbloquean nada.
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
    // Los de los retos diarios (835): salen de `retos_mis_numeros`, que solo
    // se pide si alguno de estos está activo.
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
    case 'completed_guides_count':
    default:
      return stats.completedCount
  }
}

export async function checkAchievements(userId, extra = null) {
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
    // Las dos que faltaban para los "primeros pasos". Son consultas de
    // contar (head: true): no traen filas, solo el número.
    supabase
      .from('user_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .not('read_at', 'is', null),
    supabase.from('forum_posts').select('*', { count: 'exact', head: true }).eq('author_id', userId),
    // Quién te invitó es privado desde la 1306 (y sin la migración, del perfil).
    import('./perfil-privado.js').then(({ leerPrivado }) => leerPrivado(supabase, userId)).catch(() => ({})),
  ])

  // Para los trofeos del foro: temas abiertos y reacciones recibidas.
  // Solo se consultan si algún logro activo los usa — la mayoría de las
  // veces esto no cuesta ni una petición.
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
    // El mismo join embebido que usa el perfil (foro-comun tiene su
    // gemela; importarla desde aquí cerraría un ciclo de módulos con
    // contributor-badge). Nunca un .in() con todos sus mensajes: a 300
    // mensajes, la URL del filtro revienta.
    const { count } = await supabase
      .from('forum_post_reactions')
      .select('post_id, post:forum_posts!inner(author_id)', { count: 'exact', head: true })
      .eq('post.author_id', userId)
    reaccionesForo = count || 0
  }

  // Los números de los retos (835), una consulta y solo si hace falta. Sin
  // la migración la función no existe: valen 0 y no desbloquean nada.
  let retos = extra?.retos || null
  if (!retos && ['retos_racha', 'retos_perfectos', 'carta_primera', 'carta_aciertos', 'caro_perfectos', 'retos_jugados'].some((t) => tiposActivos.has(t))) {
    try {
      const { data } = await supabase.rpc('retos_mis_numeros', { p_dias: 1 })
      retos = data || null
    } catch {
      retos = null
    }
  }

  if (!profile) return []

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
    primerosPasos:
      ((leidasCount || 0) > 0 ? 1 : 0) +
      ((completedCount || 0) > 0 ? 1 : 0) +
      ((mensajesForoCount || 0) > 0 ? 1 : 0),
  }
  const newlyUnlocked = []

  for (const a of achievements) {
    if (unlocked.includes(a.id)) continue
    const value = achievementValue(a.condition, stats)
    const threshold = a.condition?.count ?? Infinity
    if (value >= threshold) newlyUnlocked.push(a)
  }

  if (newlyUnlocked.length > 0) {
    await supabase
      .from('user_profiles')
      .update({ achievements: [...unlocked, ...newlyUnlocked.map((a) => a.id)] })
      .eq('id', userId)

    const bonusXp = newlyUnlocked.reduce((sum, a) => sum + (a.xp_reward || 0), 0)
    if (bonusXp > 0) await addXP(userId, bonusXp)

    showAchievementModal(newlyUnlocked[0])
  }

  return newlyUnlocked.map((a) => a.id)
}

export function showAchievementModal(achievement) {
  if (!achievement) return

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
    // Compartir el logro (873): la hoja común, por import(), con lo que
    // la tarjeta tiene puesto en ese momento.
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
  // La mascota baila al lado del trofeo (1389): un hueco nuevo cada vez, para
  // que el baile empiece con cada logro (js/mascota.js lo monta solo).
  modal.querySelector('.achievement-mascota').outerHTML = '<span class="achievement-mascota mascota-3d" data-mascota="bailar"></span>'
  modal.classList.remove('hidden')
}

export function closeAchievementModal() {
  const modal = document.getElementById('achievementModal')
  if (modal) modal.classList.add('hidden')
}
