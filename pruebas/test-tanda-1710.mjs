// Tanda 1710 — App: versiones separadas, nombre bajo la carta, botones de la expansión e iniciales de cada región.
import { existsSync, readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => readFileSync(`${R}/app-movil/src/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 400) : ''}`) }
// La cuenta de verdad, con las reglas de la web y sin la red.
const d = mkdtempSync('/tmp/sep-')
writeFileSync(`${d}/v.mjs`, lee('datos/versiones.js').replace(/import \{[^}]*useQuery \}[^\n]*\n/, 'const useQuery = () => null\n').replace(/import \{ cliente \}[^\n]*\n/, 'const cliente = null\n').replace(/import \{ cartasPorIds[^\n]*\n/, "const cartasPorIds = null, versionesDeCartas = null, claveDeCarta = (id, m) => `${id}|${m || 'WEST'}`, versionesDeSets = () => []\n").replace(/import \{ reglasDeVersiones \}[^\n]*\n/, 'const reglasDeVersiones = null\n').replaceAll('../../../js', `${R}/js`))
const { separarVersiones } = await import(`${d}/v.mjs`)
const c = (id, x = {}) => ({ id, market: 'WEST', set_id: 'sv08', local_id: id.split('-')[1], name: id, rarity: 'Common', variants: { normal: true, reverse: true }, ...x })
const cartas = [c('sv08-1'), c('sv08-2'), c('sv08-3', { rarity: 'Double rare', variants: { holo: true } })]
const S = separarVersiones(cartas, [], [{ card_id: 'sv08-1', market: 'WEST', variante: 'reverse', cantidad: 2 }, { card_id: 'sv08-3', market: 'WEST', variante: 'normal', cantidad: 1 }, { card_id: 'sv08-2', market: 'JP', variante: 'normal', cantidad: 1 }])
const T = [...S.casillas.values()].flat(), que = T.map((x) => `${x.id}:${x.__variante}:${S.tengo(x)}`).join(' ')
check('una casilla por versión, y cada una dice las que tienes DE ESA', que === 'sv08-1:normal:0 sv08-1:reverse:2 sv08-2:normal:0 sv08-2:reverse:0 sv08-3:holo:1', que)
check('no escribe en las cartas guardadas', cartas.every((x) => x.versiones === undefined && x.__variante === undefined))
const E = lee('pantallas/Expansion.js'), F = lee('piezas/FiltrosDeCartas.js')
check('Apilar | Separar a la vista, y se recuerda', /'Apilar', 'cards'/.test(E) && /'Separar', 'separar'/.test(E) && /guardarPreferencia\('separar'/.test(E))
check('Todas, Tengo y Faltan con su cuenta; Favorita y Más, en la cabecera', /'faltan', 'Faltan', nada\[0\] - nada\[1\]/.test(E) && /headerRight[^\n]*Favorita[^\n]*moreHorizontal/.test(E))
check('Ordenar sale de los filtros y no se repite dentro', /export function OrdenDeCartas/.test(F) && /sinOrden/.test(E))
check('«Quitar todos» no toca el orden ni el trío', /poner\(\{ orden: f\.orden, ver: f\.ver \}\)/.test(F))
check('debajo de la carta: su nombre, su número y su rareza o su versión', /nombreDeCarta\(carta\)/.test(lee('piezas/PieDeCarta.js')) && /<PieDeCarta/.test(E))
check('añadir desde la reverse añade la reverse', /carta\.__variante \|\|/.test(lee('pantallas/Carta.js')) && /j === i \? carta : c/.test(lee('piezas/abrir.js')))
const { GENERACIONES, inicialesDe } = await import(`${R}/js/mi-coleccion/pokedex.js`).catch(() => ({}))
const regiones = (GENERACIONES || []).map((g) => g.region.toLowerCase())
check('las nueve regiones tienen su dibujo, en la web y dentro de la app', regiones.length === 9 && regiones.every((r) => existsSync(`${R}${inicialesDe(r)}`) && existsSync(`${R}/app-movil/recursos/iniciales/${r}.webp`) && lee('piezas/Pokemon.js').includes(`iniciales/${r}.webp`)), regiones)
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
