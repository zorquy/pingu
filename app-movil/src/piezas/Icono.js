// Los iconos de js/icons.js, dibujados por el móvil (react-native-svg), no por una página.
import { memo } from 'react'
import { SvgXml } from 'react-native-svg'
import { icons } from '../../../js/icons.js'
import { usarTema } from '../base/tema'

// Los que la web dibuja en otro sitio.
const S = (d) => (n) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const PROPIOS = {
  arrowLeft: S('<path d="M19 12H5M12 19l-7-7 7-7"/>'), book: S('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'), cruce: S('<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M9.5 6.5L13 3h8v8l-3.5 3.5"/>'),
  heartLleno: S('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z" fill="currentColor"/>'),
  play: S('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'), pausa: S('<path d="M8 5v14M16 5v14" stroke-width="4"/>'), minus: S('<path d="M5 12h14"/>'), chevronDown: S('<path d="M6 9l6 6 6-6"/>'), alertTriangle: S('<path d="M12 3.5L22 20.5H2zM12 10v4.5M12 17.5v.1"/>'),
  eyeOff: S('<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3 3.4M6.5 7.6A17 17 0 0 0 2 12s4 6 10 6a9.7 9.7 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'), externalLink: S('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  copy: S('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'), camera: S('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.8"/>'),
  caja: S('<path d="M12 2.5l8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3zM3.8 7.4L12 12l8.2-4.6M12 12v9"/>'), abrir: S('<path d="M12 5v14M6 11l6-6 6 6"/>'),
}
const cache = new Map()
const xmlDe = (n) => { if (!cache.has(n)) cache.set(n, (PROPIOS[n] || icons[n])?.(24) || null); return cache.get(n) }
export const Icono = memo(function Icono({ nombre, tamano = 24, color = 'texto' }) {
  const t = usarTema()
  const xml = xmlDe(nombre)
  return xml ? <SvgXml xml={xml} width={tamano} height={tamano} color={t[color] || color} /> : null
})
