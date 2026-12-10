// UN TORNEO QUE NO EMPIEZA (tanda 1554, PINGU eligió lo recomendado de
// «Torneos que no empiezan»: «Mega bob» era el miércoles a las 00:00, nadie lo
// empezó y al día siguiente seguía con «Pedir plaza»). Puro, para la web y
// para el barredor (que lo importa desde netlify/functions):
//   · pasada su hora sin empezar, ya no se piden plazas y la fila lo dice;
//   · a la hora de más, el organizador recibe un aviso;
//   · al acabar el día del torneo en España, se cancela solo.
// Una liga no entra: va por jornadas y su `start_at` es la primera.

const ESPERANDO = new Set(['registration_open', 'registration_closed'])
export const AVISO_TRAS_MS = 60 * 60 * 1000

// Abierto o cerrado, sin empezar, con la hora ya pasada.
export function sinEmpezar(t, ahora = new Date()) {
  if (!t || !ESPERANDO.has(t.status) || t.format === 'league') return false
  const inicio = new Date(t.start_at).getTime()
  return Number.isFinite(inicio) && inicio <= ahora.getTime()
}

// El día (en España) de una fecha, como «2026-12-09».
function diaEnEspana(fecha) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(fecha).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}

// Se cancela solo cuando en España ya es OTRO día que el de su hora.
export function tocaCancelarlo(t, ahora = new Date()) {
  if (!sinEmpezar(t, ahora)) return false
  return diaEnEspana(ahora) > diaEnEspana(new Date(t.start_at))
}

// Toca avisar a quien lo organiza: una hora pasada y aún sin cancelar.
export const tocaAvisarle = (t, ahora = new Date()) => sinEmpezar(t, ahora) && !tocaCancelarlo(t, ahora) && ahora.getTime() - new Date(t.start_at).getTime() >= AVISO_TRAS_MS

// «Sin empezar · debía ser a las 00:00» (con el día si no es hoy).
// En la hora de quien mira, como el resto de la ficha (`zona` para fijar otra).
export function textoSinEmpezar(t, ahora = new Date(), { zona } = {}) {
  const f = new Date(t.start_at)
  const hora = f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: zona })
  const diaDe = (d) => d.toLocaleDateString('en-CA', { timeZone: zona })
  const dia = diaDe(f) === diaDe(ahora) ? '' : `el ${f.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', timeZone: zona })} `
  return `Sin empezar · debía ser ${dia}a las ${hora}`
}
