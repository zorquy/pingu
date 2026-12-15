// LOS TORNEOS «EN LA PUERTA» (tanda 1581). En persona con «Solo tú los apuntas»
// (`inscripcion = 'organizador'`) nadie se apunta por la web: la lista la hace quien
// organiza el mismo día, en la puerta. Antes, la web contaba «0/32 · quedan 32» (como si
// no fuera nadie) y ofrecía «Apuntarme». PINGU: hasta el día, el TAMAÑO («Hasta 32» o
// «Sin límite»); el día, la gente de verdad («18/32 ya en la sala»).
const diaEnEspana = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(ms))

export const esEnLaPuerta = (t) => Boolean(t) && t.modalidad === 'presencial' && t.inscripcion === 'organizador' && t.format !== 'league'

// ¿Ya es el día? Desde las 00:00 (hora de España) del día que empieza, o si ya empezó.
export function yaEsElDia(t, ahora = Date.now()) {
  if (!t) return false
  if (['in_progress', 'finished', 'cancelled'].includes(t.status)) return true
  const ms = Date.parse(t.start_at || '')
  if (!Number.isFinite(ms)) return false
  return diaEnEspana(ms) <= diaEnEspana(Number(ahora) || Date.now())
}

// Antes del día, en vez de un contador, el tamaño.
export const antesDelDia = (t, ahora = Date.now()) => esEnLaPuerta(t) && !yaEsElDia(t, ahora)

export function tamanoDe(t) {
  return t?.max_players
    ? { grande: `Hasta ${t.max_players}`, corto: String(t.max_players), rotulo: 'plazas', frase: `Hasta ${t.max_players} jugadores` }
    : { grande: 'Sin límite', corto: 'Sin límite', rotulo: 'de plazas', frase: 'Sin límite de jugadores' }
}
