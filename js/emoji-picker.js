import { icons } from './icons.js'
import { contentIconHtml, iconNameFor } from './content-icon.js'

const OPCIONES = [
  // Buscar, examinar, detectar
  'search', 'scan', 'eye', 'shield', 'triangleAlert', 'checkCircle',
  // Cartas y colección
  'cards', 'layers', 'package', 'bookmark', 'gem', 'star',
  // Rareza y logro
  'sparkles', 'crown', 'trophy', 'target', 'flame', 'zap',
  // Dinero y mercado
  'coins', 'trendingUp', 'receipt', 'lock',
  // Aprender
  'bookOpen', 'graduationCap', 'lightbulb', 'listOrdered', 'hash', 'ruler',
  // Juego y tipos
  'gamepad', 'droplet', 'leaf', 'sprout', 'snowflake', 'palette',
  // Otros
  'clock', 'folder', 'pin', 'refreshCw',
]

const POR_DEFECTO = 'bookOpen'

const NOMBRES = {
  search: 'Lupa', scan: 'Escáner', eye: 'Ojo', shield: 'Escudo', triangleAlert: 'Aviso', checkCircle: 'Visto',
  cards: 'Cartas', layers: 'Capas', package: 'Paquete', bookmark: 'Marcador', gem: 'Gema', star: 'Estrella',
  sparkles: 'Destellos', crown: 'Corona', trophy: 'Trofeo', target: 'Diana', flame: 'Llama', zap: 'Rayo',
  coins: 'Monedas', trendingUp: 'Subida', receipt: 'Recibo', lock: 'Candado',
  bookOpen: 'Libro', graduationCap: 'Birrete', lightbulb: 'Bombilla', listOrdered: 'Lista', hash: 'Número', ruler: 'Regla',
  gamepad: 'Mando', droplet: 'Gota', leaf: 'Hoja', sprout: 'Brote', snowflake: 'Copo', palette: 'Paleta',
  clock: 'Reloj', folder: 'Carpeta', pin: 'Chincheta', refreshCw: 'Ciclo',
}
export const nombreDeIcono = (n) => NOMBRES[n] || n

export function attachEmojiPicker(input, { abierto = false } = {}) {
  if (!input || input.dataset.emojiPickerAttached) return
  input.dataset.emojiPickerAttached = '1'

  const wrap = document.createElement('div')
  wrap.className = abierto ? 'emoji-picker-wrap emoji-picker-abierto' : 'emoji-picker-wrap'
  input.parentNode.insertBefore(wrap, input)
  wrap.appendChild(input)

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'emoji-picker-btn'
  btn.setAttribute('aria-label', 'Elegir un icono de la lista')
  btn.setAttribute('title', 'Elegir un icono de la lista')
  wrap.appendChild(btn)

  const pintarBoton = () => {
    btn.innerHTML = contentIconHtml(input.value.trim(), 20, POR_DEFECTO)
  }
  pintarBoton()

  const panel = document.createElement('div')
  panel.className = abierto ? 'emoji-picker-panel emoji-picker-fijo' : 'emoji-picker-panel hidden'
  panel.setAttribute('role', 'listbox')
  panel.innerHTML = OPCIONES.map(
    (n) => `<button type="button" class="emoji-picker-option" data-icon="${n}" title="${nombreDeIcono(n)}" aria-label="${nombreDeIcono(n)}">${icons[n](20)}</button>`
  ).join('')
  wrap.appendChild(panel)

  const close = () => { if (!abierto) panel.classList.add('hidden') }

  // Lo elegido, con su nombre (solo abierto): «Libro · elegido».
  const etiqueta = abierto ? document.createElement('p') : null
  if (etiqueta) {
    etiqueta.className = 'emoji-picker-etiqueta subtext'
    wrap.appendChild(etiqueta)
  }
  const pintarEtiqueta = () => {
    if (!etiqueta) return
    const actual = iconNameFor(input.value.trim())
    etiqueta.textContent = `${actual ? `${nombreDeIcono(actual)} · elegido` : 'Elige un icono'}. Si subes una imagen de portada, el icono no se usa.`
  }

  const marcarElegido = () => {
    const actual = iconNameFor(input.value.trim())
    panel.querySelectorAll('.emoji-picker-option').forEach((o) => {
      o.classList.toggle('selected', o.dataset.icon === actual)
    })
    pintarEtiqueta()
  }
  if (abierto) {
    btn.classList.add('hidden')
    input.classList.add('emoji-picker-campo-oculto')
    input.setAttribute('aria-hidden', 'true')
    input.tabIndex = -1
    marcarElegido()
  }

  btn.addEventListener('click', () => {
    pintarBoton()
    marcarElegido()
    panel.classList.toggle('hidden')
  })

  panel.querySelectorAll('.emoji-picker-option').forEach((opt) =>
    opt.addEventListener('click', () => {
      input.value = opt.dataset.icon
      pintarBoton()
      marcarElegido()
      input.dispatchEvent(new Event('input', { bubbles: true }))
      close()
    })
  )

  input.addEventListener('input', () => { pintarBoton(); if (abierto) marcarElegido() })

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close()
  })
}
