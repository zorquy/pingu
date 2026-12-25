// ¿Es cosa de la red o del servidor (y no de lo que has hecho)? Con eso se dice bien y se decide si repetir.
export const esDeRed = (e) => /network request failed|failed to fetch|load failed|networkerror|aborted|timed? ?out|upstream|fetch failed|connection|sin conexión/i.test(`${e?.message || e || ''}`) || (e?.status >= 500 && e?.status < 600) || ['500', '502', '503', '504', '57014', 'PGRST000', 'PGRST001', 'PGRST002', 'PGRST003'].includes(String(e?.code || ''))
// Lo que se le dice a la persona: nunca en inglés ni con códigos.
export const dicho = (texto) => (esDeRed(texto) ? 'No ha llegado: mira tu conexión y prueba otra vez' : /^(JWT|PGRST|TypeError|SyntaxError|Cannot |undefined|null)|row-level security|violates|invalid input|duplicate key/i.test(String(texto)) ? 'No se ha podido. Prueba otra vez.' : texto)

// ── Si la base contesta ──
// Muchas funciones que la app comparte con la web devuelven una lista vacía cuando algo falla («Aún no hay mensajes»), y
// ese vacío pisaba lo guardado. Aquí se cuentan las respuestas que no llegaron, para que base/datos.js lo distinga.
let fallos = 0, caido = false
const oyentes = new Set()
export const cuantosFallos = () => fallos
export const estaCaido = () => caido
export const alCambiarCaido = (f) => { oyentes.add(f); return () => oyentes.delete(f) }
export function apuntarRespuesta(bien) {
  if (!bien) fallos++
  if (caido === !bien) return
  caido = !bien; for (const f of oyentes) f()
}
export async function vigilado(url, opciones) {
  const deLaBase = /\/rest\/v1\//.test(String(url?.url || url))
  try { const r = await fetch(url, opciones); if (deLaBase) apuntarRespuesta(r.status < 500); return r } catch (e) { if (deLaBase) apuntarRespuesta(false); throw e }
}
export const vacio = (r) => r == null || r === false || r === 0 || (Array.isArray(r) ? r.length === 0 || r.every(vacio) : r instanceof Map || r instanceof Set ? r.size === 0 : typeof r === 'object' ? Object.values(r).every(vacio) : false)
// Lo que da una consulta, o un error si viene vacío PORQUE algo no llegó.
export async function deVerdad(pedir, esVacio = vacio) {
  const antes = fallos, r = await pedir()
  if (fallos !== antes && esVacio(r)) throw new Error('Sin conexión con PokeDoc')
  return r
}
