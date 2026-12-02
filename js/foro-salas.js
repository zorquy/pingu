// EL DIBUJO DE CADA SALA DEL FORO (tanda 1514, PINGU eligió lo recomendado de
// «Navegar más fácil»: «fijo por su nombre»). Las salas llevaban todas el mismo
// bocadillo y solo cambiaba el color; con su dibujo se encuentran sin leer.
// Va por palabras del slug y del nombre (sin columna en la base: si PINGU
// quiere elegirlo en /admin, eso pide una migración). Lo que no casa con nada
// lleva el bocadillo de siempre. Puro: lo usan el índice, la cabecera de la
// sala y las migas.
import { normalizeSearch } from './texto.js'

// El orden importa: «Competitivo y torneos» es de competir antes que de
// eventos, y «Muestra tu colección» de colección antes que de general.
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
