// LOS DATOS, CON SU ICONITO (tanda 1514, «Navegar más fácil», C). En una guía,
// «Empezar · Principiante · 8 min · Con curso» era una frase gris; cada dato
// con su dibujo se lee solo: el tema con la brújula, el nivel con TRES BARRAS
// (una, dos o tres llenas: lo eligió PINGU frente a estrellas, que en la web
// ya son rareza), los minutos con el reloj y el curso con el birrete. Puro:
// lo pintan la fila y la tarjeta de una guía, y lo que venga.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'

const NIVEL = { beginner: 1, intermediate: 2, advanced: 3 }

// Las tres barras del nivel; el nombre lo lleva el texto de al lado.
export function barrasDeNivel(level) {
  const n = NIVEL[level] || 0
  if (!n) return ''
  return `<span class="dato-nivel" data-nivel="${n}" aria-hidden="true"><i></i><i></i><i></i></span>`
}

// Un dato: su dibujo (de js/icons.js, o lo que se pase ya pintado) y su texto.
export function datoHtml(icono, texto, { dibujo = '' } = {}) {
  if (!texto) return ''
  const ico = dibujo || (icons[icono] ? `<span class="dato-ico" aria-hidden="true">${icons[icono](13)}</span>` : '')
  return `<span class="dato">${ico}${escapeHtml(texto)}</span>`
}
