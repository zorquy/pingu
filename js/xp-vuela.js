// La XP que vuela (1539, «Menos texto, más dibujo»; PINGU: «me gustan
// todas»). Al ganar XP, un «+N XP» sale de donde has tocado y vuela a tu
// avatar de arriba, que late. Lo pide `addXP` (gamification.js) con import(),
// así que no pesa en la portada. Con «reducir movimiento», no vuela.
import { hojaInyectada } from './hoja.js'

export function xpVuela(n, desde = null) {
  if (!(n > 0) || typeof document === 'undefined') return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const meta = document.getElementById('navUserBtn')
  const r = meta?.getBoundingClientRect()
  if (!r || !r.width) return
  hojaInyectada('css/xp-vuela.css')
  const [x0, y0] = desde || [innerWidth / 2, innerHeight * 0.6]
  const x1 = r.left + r.width / 2
  const y1 = r.top + r.height / 2
  const v = document.createElement('span')
  v.className = 'xp-vuela'
  v.textContent = `+${n} XP`
  v.setAttribute('aria-hidden', 'true')
  document.body.appendChild(v)
  const en = (x, y, e) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${e})`
  v.animate([
    { transform: en(x0, y0, 0.6), opacity: 0 },
    { transform: en(x0, y0 - 48, 1.15), opacity: 1, offset: 0.3 },
    { transform: en(x1, y1, 0.45), opacity: 0.9 },
  ], { duration: 1000, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }).finished.then(() => {
    v.remove()
    meta.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' })
  }).catch(() => v.remove())
}
