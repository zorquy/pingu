// El aro del tema (1591, «Cursos por temas»): si tu logro destacado es el de
// completar un tema (`cursos_tema`), tu foto del perfil lleva un aro de su
// color. Sin columna nueva: lo dice el logro que eliges destacar.
import { colorDelTema } from './temas-pokemon.js'

export function aroDeLogro(logro) {
  if (logro?.condition?.type !== 'cursos_tema') return null
  const tema = String(logro.title || '').replace(/^[^:]*:\s*/, '').trim()
  return { color: colorDelTema({ name: tema, slug: logro.condition.tema }), tema }
}

export function ponerAroDeTema(caja, logro) {
  if (!caja) return
  const aro = aroDeLogro(logro)
  caja.classList.toggle('con-aro-tema', Boolean(aro))
  if (aro) {
    caja.style.setProperty('--aro-tema', aro.color)
    caja.title = `Completó todos los cursos de «${aro.tema}»`
  } else {
    caja.style.removeProperty('--aro-tema')
    caja.removeAttribute('title')
  }
}
