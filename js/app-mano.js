// PROBAR UNA MANO, EN LA APP (tanda 1652). La mano en abanico, abajo y grande; arriba, solo de
// quién es el turno; lo demás (contra quién, deshacer, otra partida, probabilidades, compartir)
// en los tres puntos. La mesa, sus reglas y sus botones siguen en js/constructor/laboratorio.js:
// aquí se MUDAN los de la barra, y los clics los sigue oyendo la mesa.
import { icons } from './icons.js'
import { vigilar } from './app-vistas.js'

// El sitio de cada carta: el giro y cuánto baja. Con más cartas se abren menos, para que las
// de los lados no se salgan, y el paso se encoge hasta que caben todas.
export function abanicoDe(n, ancho, carta = 112) {
  if (n < 1) return []
  const paso = n === 1 ? 0 : Math.min(62, (ancho - carta - 8) / (n - 1))
  const giro = n === 1 ? 0 : Math.min(7, 34 / (n - 1))
  const medio = (n - 1) / 2
  return Array.from({ length: n }, (_, i) => {
    const d = i - medio
    return { x: Math.round(ancho / 2 - carta / 2 + d * paso), giro: Number((d * giro).toFixed(2)), y: Math.round(Math.abs(d) ** 2 * (n > 7 ? 1.4 : 2.6)) }
  })
}

export function montarMano(win) {
  const doc = win.document
  const lab = doc.getElementById('laboratorio')
  if (!lab || lab.dataset.app) return
  lab.dataset.app = '1'
  const barra = lab.querySelector('.lab-barra')
  const menu = doc.createElement('div')
  menu.className = 'app-mano-menu'
  menu.id = 'appManoMenu'
  menu.hidden = true
  menu.append(...[barra.querySelector('.lab-modos'), barra.querySelector('.lab-barra-botones')].filter(Boolean))
  const puntos = doc.createElement('button')
  puntos.type = 'button'
  puntos.className = 'app-redondo app-mano-puntos'
  puntos.setAttribute('aria-label', 'Más opciones')
  puntos.setAttribute('aria-controls', menu.id)
  puntos.innerHTML = icons.moreHorizontal(23)
  const abrir = (si) => { menu.hidden = !si; puntos.setAttribute('aria-expanded', String(si)) }
  abrir(false)
  barra.append(puntos, menu)
  puntos.addEventListener('click', (e) => { e.stopPropagation(); abrir(menu.hidden) })
  lab.addEventListener('click', (e) => { if (!menu.hidden && !puntos.contains(e.target)) win.setTimeout(() => abrir(false)) })

  // El cuerpo se pinta entero en cada partida: se busca la mano cada vez.
  const colocar = () => {
    const mano = doc.getElementById('labMano')
    if (!mano) return
    const cartas = [...mano.querySelectorAll('.lab-mano-carta')]
    const sitios = abanicoDe(cartas.length, mano.clientWidth || win.innerWidth)
    cartas.forEach((c, i) => {
      const s = sitios[i]
      const v = `--x:${s.x}px;--g:${s.giro}deg;--y:${s.y}px;--i:${i}`
      if (c.getAttribute('style') === v) return
      const nueva = !c.dataset.repartida
      c.setAttribute('style', v)
      c.dataset.repartida = '1'
      if (nueva) c.classList.add('app-reparte')
    })
  }
  vigilar(win, lab.querySelector('.lab-cuerpo'), colocar)
  win.addEventListener('resize', colocar)
}
