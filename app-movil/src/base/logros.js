// Los logros se miran con la misma cuenta que la web (js/gamification.js), un rato después de
// hacer algo y una sola vez aunque se hagan diez cosas seguidas.
import { checkAchievements } from '../../../js/gamification.js'

let turno = null, junto = {}
export function mirarLogros(yo, extra = null, luego = null) {
  if (!yo) return
  if (extra) junto = { ...junto, ...extra }
  clearTimeout(turno)
  turno = setTimeout(() => { const e = junto; junto = {}; checkAchievements(yo, Object.keys(e).length ? e : null).then((L) => { if (L?.length) luego?.() }).catch(() => {}) }, 2500)
}
