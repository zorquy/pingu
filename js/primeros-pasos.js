import { supabase } from './supabase.js'
import { checkAchievements } from './gamification.js'
import { icons } from './icons.js'

export const LOGRO_PRIMEROS_PASOS = 'primeros_pasos'

export const PASOS = [
  {
    clave: 'leer',
    titulo: 'Lee una guía',
    texto: 'La que más te pique. Se leen enteras y gratis.',
    enlace: '/aprender.html',
    boton: 'Ver las guías',
  },
  {
    clave: 'curso',
    titulo: 'Haz un curso',
    texto: 'La misma guía, pero preguntándote. Con medalla al final.',
    enlace: '/aprender.html',
    boton: 'Empezar uno',
  },
  {
    clave: 'foro',
    titulo: 'Preséntate en el foro',
    texto: 'Di quién eres y qué coleccionas. Se contesta rápido.',
    enlace: '/foro.html',
    boton: 'Ir al foro',
  },
]

export async function estadoPrimerosPasos(userId) {
  const [leidas, cursos, mensajes] = await Promise.all([
    supabase
      .from('user_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .not('read_at', 'is', null),
    supabase
      .from('user_progress')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed'),
    supabase.from('forum_posts').select('*', { count: 'exact', head: true }).eq('author_id', userId),
  ])

  const hecho = {
    leer: (leidas.count || 0) > 0,
    curso: (cursos.count || 0) > 0,
    foro: (mensajes.count || 0) > 0,
  }
  return { hecho, hechos: PASOS.filter((p) => hecho[p.clave]).length }
}

export function siguientePaso(hecho) {
  return PASOS.find((p) => !hecho[p.clave]) || null
}

// Los pasos como un camino (1540): tres paradas y el logro, la mascota en la que toca y, debajo, solo esa con su botón.
const ICONO_PASO = { leer: 'bookOpen', curso: 'graduationCap', foro: 'messageSquare' }
const PARADAS = [[12, 76], [40, 30], [68, 76], [90, 30]]
export function panelPrimerosPasosHtml(estado) {
  const siguiente = siguientePaso(estado.hecho)
  const n = siguiente ? PASOS.indexOf(siguiente) : PASOS.length
  const paradas = [...PASOS.map((paso, i) => {
    const listo = estado.hecho[paso.clave]
    return `<li class="pp-parada${listo ? ' paso-hecho' : ''}${i === n ? ' paso-siguiente' : ''}" style="left:${PARADAS[i][0]}%;top:${PARADAS[i][1]}%"><i aria-hidden="true">${listo ? icons.checkCircle(20) : icons[ICONO_PASO[paso.clave]](20)}</i><span>${paso.titulo}${listo ? ' · hecho' : ''}</span></li>`
  }), `<li class="pp-parada pp-premio" style="left:${PARADAS[3][0]}%;top:${PARADAS[3][1]}%"><i aria-hidden="true">${icons.medal(20)}</i><span>Tu primer logro</span></li>`].join('')
  const [mx, my] = PARADAS[n]
  return `<div class="primeros-pasos">
    <div class="primeros-pasos-cabecera">
      <div>
        <span class="eyebrow">Para empezar</span>
        <h2>Tus primeros pasos</h2>
      </div>
      <span class="primeros-pasos-cuenta">${estado.hechos} de ${PASOS.length}</span>
    </div>
    <div class="pp-sendero">
      <svg class="pp-linea" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M12 76 C26 76 26 30 40 30 S54 76 68 76 S84 30 90 30" vector-effect="non-scaling-stroke"/></svg>
      <ol class="pp-paradas">${paradas}</ol>
      <span class="pp-mascota mascota-3d" data-mascota="contento" data-sin-globo style="left:${mx}%;top:${my}%" aria-hidden="true"></span>
    </div>
    ${siguiente ? `<div class="pp-ahora"><span class="paso-texto"><strong>${siguiente.titulo}</strong><small>${siguiente.texto}</small></span><a class="btn-primary paso-boton" href="${siguiente.enlace}">${siguiente.boton}</a></div>` : ''}
  </div>`
}

export async function montarPrimerosPasos(contenedor, session) {
  if (!contenedor || !session) return
  const acabar = () => contenedor.setAttribute('data-pasos', 'listo')
  try {
    let estado
    const d = await import('./hoy.js').then((m) => m.datosDeHoy(session.user.id)).catch(() => null)
    if (d?.pasos) {
      if (d.pasos.logro) return acabar()
      const hecho = { leer: !!d.pasos.leer, curso: !!d.pasos.curso, foro: !!d.pasos.foro }
      estado = { hecho, hechos: PASOS.filter((p) => hecho[p.clave]).length }
    } else {
      const { data: perfil } = await supabase
        .from('user_profiles')
        .select('achievements')
        .eq('id', session.user.id)
        .single()
      if ((perfil?.achievements || []).includes(LOGRO_PRIMEROS_PASOS)) return acabar()
      estado = await estadoPrimerosPasos(session.user.id)
    }
    if (estado.hechos >= PASOS.length) {
      await checkAchievements(session.user.id)
      return acabar()
    }
    contenedor.innerHTML = panelPrimerosPasosHtml(estado)
    contenedor.classList.remove('hidden')
    import('./mascota.js').then((m) => m.montarMascotas()).catch(() => {})
    acabar()
  } catch {
    acabar()
  }
}
