
import { urlDeImagen, urlDeFotoScrydex } from './carta-ruta.js'

const CDN = 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci'

export const PROMOS_SIN_GUION = {
  'PR-SV': 'SVP',
  'PR-SW': 'SP',
  'PR-SM': 'SMP',
  'PR-XY': 'XYP',
  'PR-BLW': 'BWP',
  'PR-ME': 'MEP',
}

export function imagenDeLimitless(set, numero, tamanio = 'SM') {
  const s = PROMOS_SIN_GUION[String(set || '').toUpperCase()] || String(set || '').toUpperCase()
  const n = String(numero ?? '').trim()
  if (!/^[A-Z0-9]{2,6}$/.test(s) || !/^[A-Za-z0-9]{1,8}$/.test(n)) return null
  const num = /^\d+$/.test(n) ? n.padStart(3, '0') : n.replace(/^([A-Za-z]+)0+(?=\d)/, '$1')
  return `${CDN}/${s}/${s}_${num}_R_EN_${tamanio}.png`
}

const POKEMONTCG = 'https://images.pokemontcg.io'

// pokemontcg.io no da error cuando no tiene una carta (1601): contesta 404 CON una
// imagen, el dorso de 640 × 892, y el navegador la pinta como si fuera la carta. Así
// salía el Drampa del McDonald's 2024 en /carta. Esa imagen se trata como un fallo.
export function esDorsoDePokemonTCG(img) {
  return Boolean(img && img.naturalWidth === 640 && img.naturalHeight === 892 && /images\.pokemontcg\.io/.test(img.currentSrc || img.src || ''))
}
export const AL_CARGAR_SIN_DORSO =
  "if(this.naturalWidth===640&&this.naturalHeight===892&&/images\\.pokemontcg\\.io/.test(this.currentSrc||this.src)&&this.onerror)this.onerror()"

const MCDONALDS = /^(\d{4})(swsh|sv|sm|xy|bw)$/i

export function setDePokemonTCG(setId) {
  const s = String(setId ?? '').trim()
  if (!s || /[/?#\s]/.test(s)) return null
  const m = s.match(MCDONALDS)
  return m ? `mcd${m[1].slice(2)}` : s
}

export function imagenDePokemonTCG(setId, numero, calidad = 'low') {
  const set = setDePokemonTCG(setId)
  const n = String(numero ?? '').trim()
  if (!set || !n || /[/?#\s]/.test(n)) return null
  return `${POKEMONTCG}/${set}/${n}${calidad === 'high' ? '_hires' : ''}.png`
}

export function codigoDeSetDe(carta, porDefecto = null) {
  return carta?.tcg_sets?.tcg_online_code || carta?.tcg_online_code || porDefecto || null
}

export function rutaDeAssetDeTCGdex(carta, serieDeSet = null) {
  const serie = serieDeSet || carta?.tcg_sets?.serie_id || carta?.serie_id || null
  const set = carta?.set_id || carta?.tcg_sets?.id || null
  const numero = carta?.local_id
  if (!serie || !set || !numero) return null
  const limpio = (v) => String(v).trim()
  if ([serie, set, numero].some((v) => /[/?#\s]/.test(limpio(v)))) return null
  return `${limpio(serie)}/${limpio(set)}/${limpio(numero)}`
}

// LA FOTO LIGERA DE LAS JAPONESAS (1729): casi todas vienen de TCGGO y su foto es la
// original, de 0,7 a 2,3 MB por carta. TCGdex tiene la misma en 27 KB, pero su lista en
// japonés no la anuncia y `image_path` llega vacío. Estas son las expansiones en las que
// se ha comprobado que está y que es la misma carta; si falta una suelta, sigue la cadena.
const LIGERAS_JP = new Map('M4 S10D S10P S10a S10b S11 S11a S12 S12a S1W S1a S2 S2a S3 S3a S4 S4a S5I S5R S5a S6K S6a S7D S7R S8 S8a S8b S9 S9a SM10 SM10b SM11 SM11a SM11b SM12 SM12a SM1M SM1S SM2L SM3H SM3N SM4A SM4S SM5M SM5S SM6 SM6a SM6b SM7 SM7a SM7b SM8 SM8a SM8b SM9 SM9a SM9b SV10 SV1S SV1V SV1a SV2D SV2P SV2a SV3 SV3a SV4K SV4M SV4a SV5K SV5M SV5a SV6 SV6a SV7 SV7a SV8 SV8a SV9 SV9a SVG'
  .split(' ').map((c) => [`${c.toLowerCase().replace(/^s(?=\d)/, 'swsh')}_ja`, `${/^(SV|SM|S|M)/.exec(c)[0]}/${c}`]))
export function rutaLigeraJaponesa(carta) {
  const set = LIGERAS_JP.get(String(carta?.set_id || '')), n = String(carta?.local_id ?? '').trim()
  return set && carta?.market === 'JP' && /^\d{1,3}$/.test(n) ? `${set}/${n.padStart(3, '0')}` : null
}

export function cadenaDeEscaneo(carta, codigoDeSet = null, calidad = 'low', urlDelEspejo = null) {
  const cadena = []
  const comoEspejo = (ruta) =>
    urlDelEspejo ? urlDelEspejo(ruta, calidad) : urlDeImagen(ruta, calidad, carta?.market)
  const espejo = carta?.image_path ? comoEspejo(carta.image_path) : null
  if (espejo) cadena.push(espejo)
  const aMano = carta?.image_path ? null : rutaDeAssetDeTCGdex(carta)
  const ligera = carta?.image_path ? null : rutaLigeraJaponesa(carta)
  if (ligera) cadena.push(comoEspejo(ligera))
  const deTcggo = typeof carta?.image_tcggo === 'string' && /^https?:\/\//.test(carta.image_tcggo) ? carta.image_tcggo : null
  if (deTcggo && /^tcggo-/.test(String(carta?.id || ''))) cadena.push(deTcggo)
  if (aMano) cadena.push(comoEspejo(aMano))
  if (deTcggo) cadena.push(deTcggo)
  // Y la de Scrydex (660), detrás de las dos fuentes vivas.
  const deScrydex = urlDeFotoScrydex(carta?.image_scrydex, calidad)
  if (deScrydex) cadena.push(deScrydex)
  const occidental = !carta?.market || carta.market === 'WEST'
  const limitless = occidental ? imagenDeLimitless(codigoDeSetDe(carta, codigoDeSet), carta?.local_id) : null
  if (limitless) cadena.push(limitless)
  const otro = occidental ? imagenDePokemonTCG(carta?.set_id, carta?.local_id, calidad) : null
  if (otro) cadena.push(otro)
  return [...new Set(cadena)]
}

export function atributosDeEscaneo(cadena, alAgotarse = 'this.remove()') {
  const [primera, ...resto] = cadena
  if (!primera) return null
  const salto =
    "var r=(this.dataset.respaldos||'').split(' ').filter(Boolean);" +
    "if(r.length){this.src=r.shift();this.dataset.respaldos=r.join(' ')}" +
    `else{${alAgotarse}}`
  const dorso = cadena.some((u) => u.startsWith(POKEMONTCG)) ? ` onload="${AL_CARGAR_SIN_DORSO}"` : ''
  return `src="${primera}"${resto.length ? ` data-respaldos="${resto.join(' ')}"` : ''} onerror="${salto}"${dorso}`
}
