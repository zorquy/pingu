// «PARA TI» (tanda 1742): lo que comparten la web y las apps. Qué tarjetas hay lo elige la base
// (`para_ti_de`, dentro de `portada_hoy`), hasta seis y por orden; aquí se quitan las que has dicho
// que «Ahora no» y se quedan tres. Lo escondido vive en el aparato: es una preferencia, no un dato.
import { pokemonDe } from './arte-pokemon.js'

export const CUANTAS = 3
const MES = 30 * 24 * 60 * 60 * 1000
export const COLOR = { cambio: '#ec4899', cartas: '#e4a11b', aprender: '#34b67f', jugar: '#8b5cf6' }
// La letra pequeña de cada color: [tema claro, tema oscuro].
export const TINTA = { cambio: ['#b01e63', '#f79ac2'], cartas: ['#8a5c00', '#f0c65a'], aprender: ['#0b7a54', '#5fe0ab'], jugar: ['#6d3fd0', '#b79bff'] }

export function lasTuyas(lista, escondidas = {}, ahora = Date.now()) {
  return (Array.isArray(lista) ? lista : [])
    .filter((x) => x?.clave && x.titulo && x.link && COLOR[x.de] && !(ahora - escondidas?.[x.clave] < MES))
    .slice(0, CUANTAS)
    .map((x) => ({ ...x, cartas: (x.cartas || []).filter(Boolean), dex: x.dex || (x.arte ? pokemonDe(x.arte) : null) }))
}
// Apunta una y tira las que ya han cumplido el mes, que si no crece sin fin.
export function esconder(escondidas, clave, ahora = Date.now()) {
  return { ...Object.fromEntries(Object.entries(escondidas || {}).filter(([, d]) => ahora - d < MES)), [clave]: ahora }
}
