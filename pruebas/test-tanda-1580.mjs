// Tanda 1580 — Lo que decía el registro de errores (PINGU pasó el CSV del 15 de diciembre):
//   · las cartas japonesas traen el tipo en kanji (草, 無…) y en /carta salía «Tipo sin
//     traducir»: ahora se pasan a su nombre;
//   · la Pokédex: pintar una especie cuando el módulo ya se ha soltado (al cambiar de
//     catálogo) rompía con «reading 'gruposDeEspecieHtml'»: ahora no pinta;
//   · la CSP (en modo informe) no dejaba en paz al modo evento, que guarda fotos de TCGGO y
//     Scrydex, ni al script de Netlify: ya están en connect-src.
import { readFileSync } from 'node:fs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const n = await import(`${RAIZ}/js/carta-nucleo.js`)
check('los kanji de tipo, a su nombre', n.tipoNormal('草') === 'Grass' && n.tipoNormal('無') === 'Colorless' && n.tipoNormal('悪') === 'Darkness' && n.tipoNormal('闘') === 'Fighting' && n.tipoNormal('超') === 'Psychic' && n.tipoNormal('雷') === 'Lightning' && n.tipoNormal('水') === 'Water' && n.tipoNormal('炎') === 'Fire' && n.tipoNormal('Fire') === 'Fire')
const html = n.nucleoDeCarta({ id: 'x', name: 'X', category: 'Pokemon', types: ['草'], hp: 70, attacks: [{ name: 'A', cost: ['草', '無'], damage: '20' }], weaknesses: [{ type: '炎', value: '×2' }], retreat: 1, tcg_sets: {} }, {}, null, null)
check('en la ficha, ningún punto de energía «sin traducir»', !/data-tipo="\?"/.test(html) && /data-tipo="Grass"/.test(html) && /data-tipo="Colorless"/.test(html), (html.match(/data-tipo="[^"]*"/g) || []).join(' '))
const ui = readFileSync(`${RAIZ}/js/mi-coleccion/pokedex-ui.js`, 'utf8')
check('la Pokédex no pinta una especie sin su módulo', /function pintarEspecieFiltrada\(\) \{\n(?:\s*\/\/.*\n)*\s*if \(!ctx\.pokedex\) return/.test(ui))
const toml = readFileSync(`${RAIZ}/netlify.toml`, 'utf8')
const conecta = (toml.match(/connect-src[^;"]*/) || [''])[0]
check('connect-src deja las fotos de TCGGO y Scrydex (modo evento) y el script de Netlify', ['https://images.tcggo.com', 'https://images.scrydex.com', 'https://ingesteer.services-prod.nsvcs.net'].every((h) => conecta.includes(h)), conecta)
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
