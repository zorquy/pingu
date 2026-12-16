// El curso de la semana (tanda 1590, «Cursos por temas», los motivos para hacer
// cursos): uno cada lunes con el doble de XP al terminarlo. Lo elige el equipo
// en /admin → Cursos (`site_settings`, clave `curso_semana`: { semana, guide_id,
// slug, title }); si esa semana nadie lo eligió, va por turnos entre los cursos
// publicados ANTES de ese lunes, para que uno nuevo no lo cambie a mitad de
// semana. Lo puro se prueba en Node; `leerElegido` lee la base.
export const CLAVE = 'curso_semana'
export const MULTIPLICADOR = 2
const DIA = 864e5

// El lunes de la semana de `t` (en UTC, como el resto de fechas de los retos).
export function lunesDe(t = Date.now()) {
  const d = new Date(t)
  d.setUTCHours(0, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

// Por turnos: entre los cursos que ya estaban antes de ese lunes, ordenados por
// fecha, el que toca por el número de semana. `cursos`: [{ id, published_at }].
export function porTurnos(cursos, lunes) {
  const antes = (cursos || [])
    .filter((c) => c?.id && Date.parse(c.published_at || '') < Date.parse(lunes))
    .sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || String(a.id).localeCompare(String(b.id)))
  if (!antes.length) return null
  const semana = Math.round(Date.parse(lunes) / (7 * DIA))
  return antes[((semana % antes.length) + antes.length) % antes.length].id
}

// El elegido a mano vale solo su semana.
export const elegidoDeLaSemana = (valor, lunes) => (valor && valor.semana === lunes && valor.guide_id ? valor.guide_id : null)

// El de esta semana: el elegido o, si no, por turnos.
export const cursoDeLaSemana = (valor, cursos, ahora = Date.now()) => {
  const lunes = lunesDe(ahora)
  const elegido = elegidoDeLaSemana(valor, lunes)
  return elegido && (cursos || []).some((c) => c.id === elegido) ? elegido : porTurnos(cursos, lunes)
}

// Cuántos días le quedan (el domingo es el último: «queda 1 día»).
export const diasQueQuedan = (ahora = Date.now()) => Math.max(1, 7 - Math.floor((ahora - Date.parse(lunesDe(ahora))) / DIA))

export async function leerElegido(supabase) {
  try {
    const { data } = await supabase.from('site_settings').select('value').eq('key', CLAVE).maybeSingle()
    return data?.value || null
  } catch {
    return null
  }
}

// Los cursos publicados ({ id, published_at }), para el turno. Solo cuentan
// las guías con preguntas (`esPracticaDe` es esPractica de guia-contenido.js).
export async function cursosPublicados(supabase, esPracticaDe) {
  try {
    const { data } = await supabase.from('guides').select('id, published_at, blocks').eq('kind', 'guide').not('published_at', 'is', null)
    return (data || []).filter((g) => Array.isArray(g.blocks) && g.blocks.some(esPracticaDe)).map((g) => ({ id: g.id, published_at: g.published_at }))
  } catch {
    return []
  }
}
