// En lugar de js/celebrar-momento.js: subir de nivel y ganar un logro, con la fiesta de la app.
import { celebrar } from '../base/escena'
import { NIVELES } from '../../../js/niveles.js'

let ultimo = null
export function celebrarNivel(nivel) {
  if (ultimo === nivel) return
  ultimo = nivel
  const n = NIVELES.find((x) => x.level === nivel)
  celebrar({ titulo: `¡Ya eres ${nivel}!`, texto: 'Has subido de nivel.', icono: n?.icono || 'trophy', color: n?.color || '#e4b44a' }, 400)
}
export const celebrarRacha = (dias, { escudo = false } = {}) => celebrar({ titulo: `${dias} días seguidos`, texto: escudo ? 'Y te llevas un protector de racha.' : '¡Menuda racha!', icono: 'flame', color: '#f0894a' }, 1800)
const COLOR = { bronze: '#c98a4b', silver: '#a9b8c4', gold: '#e4b44a', platinum: '#7fd4e6' }
// Una vez cada uno: también se miran al releer el perfil (los de torneo los da el servidor).
const vistos = new Set()
export const celebrarLogro = (a) => { if (vistos.has(a.id)) return; vistos.add(a.id); celebrar({ titulo: a.title, texto: a.description || '', icono: /^[a-zA-Z]+$/.test(a.emoji || '') ? a.emoji : 'medal', color: COLOR[a.rarity] || COLOR.bronze, xp: a.xp_reward || 0, arriba: 'Logro nuevo' }, 400) }
