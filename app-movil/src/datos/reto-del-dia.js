// El tablero de un reto y su día (tanda 1692). El reto cambia a las 00:00 UTC, como en la web y en la base: con la hora de
// España, entre las 00:00 y la 01:00 (las 02:00 en verano) la app guardaba como «de hoy» el tablero de ayer y preguntaba
// por el de hoy. Salía un Pokémon con las cuatro opciones de otro.
export const diaDeHoy = (ahora = new Date()) => ahora.toISOString().slice(0, 10)

// Quien manda es el día que dice el tablero, no el reloj del móvil. Si la copia de internet es aún la de ayer, se pide otra.
export async function pedirTablero(funcion, { libre = null, hoy = diaDeHoy(), pedir = fetch } = {}) {
  const una = async (mas = '') => { const x = await pedir(`/.netlify/functions/${funcion}?${libre ? `libre=${libre}` : 'v=3'}${mas}`); if (!x.ok) throw new Error(x.status); return x.json() }
  const t = await una()
  return libre || !t.dia || t.dia === hoy ? t : una(`&dia=${hoy}`)
}
// Guardado para todo el día solo si es el de hoy: si no, la próxima vez se vuelve a mirar.
export const vigencia = (libre, hoy) => (q) => (libre || q.state.data?.dia === hoy ? Infinity : 0)
