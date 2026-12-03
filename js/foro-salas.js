import { normalizeSearch } from './texto.js'

const SALAS = [
  [/presenta|bienvenid|conoce/, 'smile'],
  [/compet|torneo|meta\b|mazo|estrateg/, 'trophy'],
  [/coleccion|muestra|cartas? del mes|graded|gradeo|pull|apertura|sobre/, 'cards'],
  [/cambio|intercamb|compraventa|venta|mercado|trueque/, 'arrowLeftRight'],
  [/evento|quedada|agenda/, 'calendar'],
  [/ayuda|duda|pregunta|novato|principiante/, 'helpCircle'],
  [/noticia|novedad|lanzamiento|anuncio/, 'newspaper'],
  [/sugerencia|feedback|idea|mejora/, 'lightbulb'],
  [/online|live|partida|juego|jugar/, 'gamepad'],
  [/guia|aprend|curso|regla/, 'bookOpen'],
  [/arte|ilustra|dibujo|fan/, 'palette'],
  [/off|charla|general|cafe|libre/, 'messageSquare'],
]

export function iconoDeSala(sala) {
  const texto = normalizeSearch(`${sala?.slug || ''} ${sala?.name || ''}`.replace(/-/g, ' '))
  for (const [re, icono] of SALAS) if (re.test(texto)) return icono
  return 'messageSquare'
}
