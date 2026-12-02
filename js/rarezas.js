// Las marcas de rareza: el DIBUJO, que es lo que arrastra CSS.
//
// Los nombres viven en `js/rarezas-nombres.js`, sin una sola etiqueta,
// porque quien solo quiere traducir no debe arrastrar las clases que este
// fichero pinta (ver la cabecera de allí). Se reexportan aquí para que
// nada de lo que ya los importaba de este sitio se entere.
import { rarezaEs, rarezaConocida, OTRAS_FORMAS, RAREZAS_ES, RAREZAS_SCRYDEX, rarezaDeCarta, rarezaCrudaDeCarta, formasDeRareza } from './rarezas-nombres.js'

export { rarezaEs, rarezaConocida, rarezaDeCarta, rarezaCrudaDeCarta, formasDeRareza, RAREZAS_ES, RAREZAS_SCRYDEX }

// ── LAS MARCAS ──
//
// Cuatro formas, que es lo que hay de verdad impreso en una carta:
// círculo, diamante, una estrella y dos. Y cuatro acabados: negro (las
// tres de sobre), tornasol (holo y ultra), oro (ilustración e híper) y
// rosa-y-verde (ataque mega y brillante).
//
// El COLOR va en el CSS y no aquí (`currentColor` y un `data-acabado`):
// la marca vive dentro de un chip que en el tema oscuro tiene la letra
// clara, y un negro a fuego desaparecería contra su propio fondo —la
// lección de la 315—. Las dos estrellas de «ataque mega» son de dos
// colores distintos, así que llevan clase cada una: es la única de las
// cuatro que no se puede pintar con un solo color.
const ESTRELLA = 'M12 3.2 14.2 8.9 20.3 9.3 15.6 13.2 17.1 19.2 12 15.9 6.9 19.2 8.4 13.2 3.7 9.3 9.8 8.9Z'
const ESTRELLA_IZQ = 'M7 4.5 8.6 8.6 13 8.9 9.6 11.7 10.7 16 7 13.6 3.3 16 4.4 11.7 1 8.9 5.4 8.6Z'
const ESTRELLA_DER = 'M17 4.5 18.6 8.6 23 8.9 19.6 11.7 20.7 16 17 13.6 13.3 16 14.4 11.7 11 8.9 15.4 8.6Z'
const CIRCULO = '<circle cx="12" cy="12" r="5.6" />'
const DIAMANTE = '<path d="M12 5.2 18.8 12 12 18.8 5.2 12Z" />'
const UNA = `<path d="${ESTRELLA}" />`
const DOS = `<path class="uno" d="${ESTRELLA_IZQ}" /><path class="dos" d="${ESTRELLA_DER}" />`
// La Híper Mega (1512, PINGU con su captura de Dex: «esa estrella dorada con
// negro»): una estrella de cuatro puntas dorada con el corazón negro.
const CUATRO = '<path class="uno" d="M12 1.5 14.6 9.4 22.5 12 14.6 14.6 12 22.5 9.4 14.6 1.5 12 9.4 9.4Z" /><path class="dos" d="M12 6.8 13.4 10.6 17.2 12 13.4 13.4 12 17.2 10.6 13.4 6.8 12 10.6 10.6Z" />'

// LAS DE JAPÓN LLEVAN SUS LETRAS (1521, PINGU: «Art Rare no tiene icono,
// Special Art Rare no tiene icono… sería una AR negra»): en la carta japonesa
// la rareza va impresa en letras, y así se pinta, en su recuadro; las de oro
// (SAR, CSR, SSR) en el acabado de oro. `vista` es el ancho del dibujo.
const letras = (t) => {
  const ancho = 10 + t.length * 9
  return { forma: `<rect x="1" y="3" width="${ancho - 2}" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><text x="${ancho / 2}" y="16.2" text-anchor="middle" font-family="Outfit, Inter, sans-serif" font-weight="800" font-size="12" fill="currentColor">${t}</text>`, vista: `0 0 ${ancho} 24`, letras: t.length }
}
// La Estrella dorada (Gold Star, época ex): la estrella dentro de su círculo.
const ESTRELLA_DORADA = `<circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 5.2 13.9 9.6 18.6 10 15 13.1 16.1 17.7 12 15.3 7.9 17.7 9 13.1 5.4 10 10.1 9.6Z"/>`

const MARCAS = {
  'Art Rare': { ...letras('AR'), acabado: 'negro' },
  'Character Rare': { ...letras('CHR'), acabado: 'negro' },
  'Super Rare': { ...letras('SR'), acabado: 'negro' },
  'Triple Rare': { ...letras('RRR'), acabado: 'negro' },
  'Special Art Rare': { ...letras('SAR'), acabado: 'oro' },
  'Character Super Rare': { ...letras('CSR'), acabado: 'oro' },
  'Shiny Super Rare': { ...letras('SSR'), acabado: 'oro' },
  'Rara Estrella Dorada': { forma: ESTRELLA_DORADA, acabado: 'oro' },
  Común: { forma: CIRCULO, acabado: 'negro' },
  Infrecuente: { forma: DIAMANTE, acabado: 'negro' },
  Rara: { forma: UNA, acabado: 'negro' },
  'Rara Holo': { forma: UNA, acabado: 'holo' },
  'Rara Doble': { forma: DOS, acabado: 'negro' },
  'Rara Ultra': { forma: DOS, acabado: 'holo' },
  'Rara Ilustración': { forma: UNA, acabado: 'oro' },
  'Rara Ilustración Especial': { forma: DOS, acabado: 'oro' },
  'Rara Híper': { forma: DIAMANTE, acabado: 'oro' },
  // La arcoíris y la secreta llevan la MISMA marca impresa que la híper
  // —son secretas las tres—, así que comparten dibujo. Lo que cambia es
  // el nombre, que es justo lo que se estaba perdiendo.
  'Rara Arcoíris': { forma: DIAMANTE, acabado: 'oro' },
  'Rara Secreta': { forma: DIAMANTE, acabado: 'oro' },
  'Rara Híper Mega': { forma: CUATRO, acabado: 'megahiper' },
  'Rara Ataque Mega': { forma: DOS, acabado: 'mega' },
  'Rara Brillante': { forma: UNA, acabado: 'mega' },
  'Rara Brillante Ultra': { forma: DOS, acabado: 'mega' },
  'Rara Radiante': { forma: UNA, acabado: 'holo' },
  'Rara Asombrosa': { forma: UNA, acabado: 'holo' },
  'Rara ACE SPEC': { forma: UNA, acabado: 'oro' },
}

// La marca de una rareza, o cadena vacía si no le toca ninguna. El vacío
// es una RESPUESTA y no un olvido: una promo no lleva marca de rareza
// impresa, y dibujarle una estrella sería decir que es rara.
export function marcaDeRarezaHtml(valor, { clase = 'rareza-marca', familia = false } = {}) {
  const m = MARCAS[rarezaEs(valor)] || (familia ? marcaDeFamilia(rarezaEs(valor)) : null)
  if (!m) return ''
  return (
    `<span class="${clase}" data-acabado="${m.acabado}"${m.letras ? ` data-letras="${m.letras}"` : ''} aria-hidden="true">` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.vista || '0 0 24 24'}" fill="currentColor">${m.forma}</svg>` +
    '</span>'
  )
}

// Las de Scrydex con apellido («Rara Holo VSTAR», «Rara Ultra GX») llevan la
// marca de su familia (1512, `familia: true`): en los filtros de una
// expansión salían sin dibujo, entre chips que sí lo tenían. La familia es la
// clave más larga de la tabla por la que empieza el nombre. Es el ÚLTIMO
// recurso: en una carta manda antes la gruesa (la GX es «Ultra Rare», no una
// Holo cualquiera; la 525).
function marcaDeFamilia(nombre) {
  const n = String(nombre || '')
  const clave = Object.keys(MARCAS).filter((k) => n.startsWith(`${k} `)).sort((a, b) => b.length - a.length)[0]
  return clave ? MARCAS[clave] : null
}

// ── LA MARCA DE UNA CARTA, QUE NO ES LA DE UNA CADENA (tanda 525) ──
//
// La tabla de arriba es la de la web oficial en español, o sea la de las
// rarezas DE AHORA. El vocabulario de Scrydex trae además las de antes
// —«Rare Holo GX», «Rare Holo V», «Rare Holo EX», «Rare BREAK», «Rare
// Prime»—, y esas no están: así que al preferir `rarity_en` (la 523) una
// carta GX pasaba de tener su marca a NO tener ninguna. Son miles de
// cartas de Sol y Luna y de Espada y Escudo, y no da ningún error: el
// dibujo simplemente deja de salir.
//
// El respaldo es la rareza GRUESA, y aquí sí se puede caer sin perder lo
// que distingue (la norma de la 511): lo que se gana con Scrydex es el
// NOMBRE —«Rara Arcoíris» en vez de «Rara Híper»—, y el nombre se queda
// preciso. Lo único que baja un peldaño es el dibujo, que en estas dos
// rarezas es el mismo de todas formas.
export function marcaDeCartaHtml(carta, opciones) {
  return marcaDeRarezaHtml(carta?.rarity_en, opciones) || marcaDeRarezaHtml(carta?.rarity, opciones) ||
    marcaDeRarezaHtml(carta?.rarity_en, { ...opciones, familia: true }) || marcaDeRarezaHtml(carta?.rarity, { ...opciones, familia: true })
}

// Para pruebas y para quien quiera recorrerlas.
export { OTRAS_FORMAS, MARCAS }
