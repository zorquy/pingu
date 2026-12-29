// Los logros se miran con la misma cuenta que la web (js/gamification.js), un rato después de
// hacer algo y una sola vez aunque se hagan diez cosas seguidas.
import { checkAchievements, getAllAchievements } from '../../../js/gamification.js'
import { celebrarLogro } from '../puentes/celebrar'
import { guardarPreferencia, leerPreferencia } from './preferencias'

let turno = null, junto = {}
export function mirarLogros(yo, extra = null, luego = null) {
  if (!yo) return
  if (extra) junto = { ...junto, ...extra, coleccion: extra.coleccion ? { ...junto.coleccion, ...extra.coleccion } : junto.coleccion || null }
  clearTimeout(turno)
  turno = setTimeout(() => { const e = junto; junto = {}; checkAchievements(yo, Object.keys(e).length ? e : null).then((L) => { if (L?.length) luego?.() }).catch(() => {}) }, 2500)
}
// Los que da el servidor (ganar un torneo, el Adviento, uno del equipo) llegan en tu perfil sin que
// nadie los celebre: se comparan con los que este móvil ya conocía (1737). La primera vez, callado.
const DEL_SERVIDOR = new Set(['manual', 'adviento'])
export async function logrosDelServidor(yo, tuyos) {
  if (!yo || !Array.isArray(tuyos)) return
  const clave = `logros-${yo}`, antes = leerPreferencia(clave)
  if (antes === JSON.stringify(tuyos)) return
  guardarPreferencia(clave, JSON.stringify(tuyos))
  if (!antes) return
  const sabia = new Set(JSON.parse(antes)), nuevos = tuyos.filter((id) => !sabia.has(id))
  if (!nuevos.length) return
  const T = await getAllAchievements().catch(() => [])
  T.filter((a) => nuevos.includes(a.id) && DEL_SERVIDOR.has(a.condition?.type)).slice(0, 3).forEach(celebrarLogro)
}
