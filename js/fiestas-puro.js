import { hoyEnEspana } from './adviento-puro.js'

export const FIESTAS_CON_DECORACION = ['halloween', 'navidad', 'inocentes', 'nochevieja', 'reyes']

// Del 22 de diciembre al 6 de enero: la misma regla que la cabecera.
export function esNavidad(fecha = new Date()) {
  const k = (fecha.getMonth() + 1) * 100 + fecha.getDate()
  return k >= 1222 || k <= 106
}

export function regaloToca(fecha = new Date()) {
  const h = hoyEnEspana(fecha)
  return (h.mes === 12 && h.dia >= 25) || (h.mes === 1 && h.dia <= 4)
}

export function claveDeRegalo(fecha = new Date()) {
  const h = hoyEnEspana(fecha)
  return `pd-navidad-regalo-${h.mes === 1 ? h.anio - 1 : h.anio}`
}

export const REGALOS = [
  ['Delibird', 225],
  ['Snorunt', 361],
  ['Glaceon', 471],
  ['Lapras', 131],
  ['Articuno', 144],
  ['Cetitan', 975],
  ['Froslass', 478],
  ['Stantler', 234],
  ['Snom', 872],
  ['Frosmoth', 873],
  ['Eiscue', 875],
  ['Cubchoo', 613],
  ['Spheal', 363],
  ['Vanillite', 582],
  ['Regice', 378],
  ['Mamoswine', 473],
  ['Chingling', 433],
  ['Alolan Vulpix', 37],
]

export const elegir = (lista, azar = Math.random()) => lista[Math.floor(azar * lista.length) % lista.length]

// Una carta para regalar: de las que tienen foto, la que diga el azar.
export function cartaDeRegalo(filas, azar = Math.random()) {
  const con = (filas || []).filter((c) => c?.image_path || c?.image_tcggo)
  return con.length ? elegir(con, azar) : null
}

const LIMITLESS = 'https://r2.limitlesstcg.net/pokemon/gen9'
const POKEAPI = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon'
export const DITTO = {
  sprite: `${LIMITLESS}/ditto.png`,
  pixel: `${POKEAPI}/132.png`,
  arte: `${POKEAPI}/other/official-artwork/132.png`,
}
const ES_POKEMON = /r2\.limitlesstcg\.net\/pokemon\/|PokeAPI\/sprites|^\/sprite\/|\/\/[^/]+\/sprite\//i

export const esPokemon = (src) => ES_POKEMON.test(String(src || ''))

export function dittoDe(src) {
  if (!esPokemon(src) || Object.values(DITTO).includes(src)) return null
  if (/official-artwork|other\/home/.test(src)) return DITTO.arte
  if (/PokeAPI\/sprites/i.test(src)) return DITTO.pixel
  return DITTO.sprite
}

export function masBaratas(lista, n = 3) {
  const mejor = new Map()
  for (const d of lista || []) {
    const v = Number(d?.valor)
    if (!d?.card_id || !(v > 0)) continue
    const ya = mejor.get(d.card_id)
    if (!ya || v < ya.valor) mejor.set(d.card_id, { ...d, valor: v })
  }
  return [...mejor.values()].sort((a, b) => a.valor - b.valor).slice(0, n)
}

// La llave del pop-up de Reyes: una vez por persona y año.
export const claveDeReyes = (fecha = new Date()) => `pd-reyes-${hoyEnEspana(fecha).anio}`
