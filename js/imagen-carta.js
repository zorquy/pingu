import { letraDeEnergia } from './constructor/nucleo.js'
export { imagenDeLimitless } from './escaneo-carta.js'
import { imagenDeLimitless, AL_CARGAR_SIN_DORSO } from './escaneo-carta.js'

// Las ocho letras de las básicas, que son las de los ficheros.
export const LETRAS_DE_ENERGIA = ['G', 'R', 'W', 'L', 'P', 'F', 'D', 'M']

export function letraDeEnergiaBasica(nombre) {
  const n = String(nombre || '')
  if (!/energ/i.test(n)) return null
  const limpio = n
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
  const basica =
    /^(basic )?(\{[grwlpfdm]\}|grass|fire|water|lightning|psychic|fighting|darkness|metal) energy$/.test(limpio) ||
    /^energia (\{[grwlpfdm]\}|planta|fuego|agua|rayo|psiquica|lucha|oscura|metalica)( basica)?$/.test(limpio) ||
    /^energia (\{[grwlpfdm]\} )?basica( (planta|fuego|agua|rayo|psiquica|lucha|oscura|metalica))?$/.test(limpio)
  if (!basica) return null
  const letra = letraDeEnergia(n)
  return LETRAS_DE_ENERGIA.includes(letra) ? letra : null
}

export function imagenDeEnergiaLocal(letra) {
  return LETRAS_DE_ENERGIA.includes(letra) ? `/assets/energias/${letra}.svg` : null
}

export function cartaDeEnergia(letra) {
  const i = LETRAS_DE_ENERGIA.indexOf(letra)
  return i < 0 ? null : { set: 'MEE', numero: String(9 + i) }
}

export function cadenaDeEnergia(letra) {
  const i = LETRAS_DE_ENERGIA.indexOf(letra)
  if (i < 0) return []
  return [
    imagenDeLimitless('MEE', String(9 + i)),
    `https://images.pokemontcg.io/sve/${i + 1}.png`,
    imagenDeLimitless('MEE', String(1 + i)),
    imagenDeEnergiaLocal(letra),
  ]
}

export function cadenaDeImagenes(linea, carta, urlDelEspejo) {
  const letra = letraDeEnergiaBasica(linea?.name)
  if (letra) return cadenaDeEnergia(letra)
  const cadena = []
  const espejo = carta?.image_path ? urlDelEspejo(carta.image_path) : null
  if (espejo && carta.exacta) cadena.push(espejo)
  const limitless = imagenDeLimitless(linea?.set, linea?.number)
  if (limitless) cadena.push(limitless)
  if (espejo && !carta.exacta) cadena.push(espejo)
  return [...new Set(cadena)]
}

const SALTO =
  "var r=(this.dataset.respaldos||'').split(' ').filter(Boolean);" +
  "if(r.length){this.src=r.shift();this.dataset.respaldos=r.join(' ')}" +
  "else{this.remove()}"

export function atributosDeImagen(cadena) {
  const [primera, ...resto] = cadena
  if (!primera) return null
  const dorso = cadena.some((u) => /images\.pokemontcg\.io/.test(u)) ? ` onload="${AL_CARGAR_SIN_DORSO}"` : ''
  return `src="${primera}"${resto.length ? ` data-respaldos="${resto.join(' ')}"` : ''} onerror="${SALTO}"${dorso}`
}
