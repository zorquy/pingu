// Tanda 1714 — App: al añadir una carta que existe en varias versiones, se pregunta cuál.
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => readFileSync(`${R}/app-movil/src/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 400) : ''}`) }
// La cuenta de verdad, con una base de mentira.
const FILAS = { 'base2-1': ['Unlimited', '1st Edition', 'Prerelease'].map((etiqueta, i) => ({ card_id: 'base2-1', tcggo_id: i, etiqueta, clase: 'impresion', origen: 'edicion' })) }
globalThis.__F = FILAS; globalThis.__fresca = 0
const d = mkdtempSync('/tmp/ver-')
writeFileSync(`${d}/v.mjs`, lee('datos/versiones.js')
  .replace(/import \{[^}]*useQuery \}[^\n]*/, 'const keepPreviousData = null, useQuery = () => ({})')
  .replace(/import \{ cliente \}[^\n]*/, 'const cliente = { fetchQuery: (o) => o.queryFn() }')
  .replace(/import \{ cartasPorIds[^\n]*/, "const claveDeCarta = (id) => id, versionesDeSets = () => [], versionesDeCartas = async ([id]) => (id === 'roto' ? Promise.reject(new Error('red')) : globalThis.__F[id] || []), cartasPorIds = async ([id]) => { globalThis.__fresca++; return new Map([[id, { id, set_id: 'sv08', rarity: 'Common', variants: { normal: true, reverse: true } }]]) }")
  .replace(/import \{ reglasDeVersiones \}[^\n]*/, "const reglasDeVersiones = async (s) => ({ set: new Map(s === 'sv08' ? [['pt', new Set(['reverse'])]] : []), cartas: new Map() })")
  .replace(/'\.\.\/\.\.\/\.\.\/js\//g, `'${R}/js/`))
const { mirarVersiones, versionesEn, versionCorriente } = await import(`${d}/v.mjs`)
const ids = (V, i, c) => versionesEn(V, i, c).map((x) => x.id).join()
const clef = { id: 'base2-1', market: 'WEST', set_id: 'base2', name: 'Clefable', rarity: 'Rare', variants: { holo: true, firstEdition: true } }
const A = await mirarVersiones(clef)
check('una antigua trae sus ediciones de la base', ids(A, 'es', clef).startsWith('primera,unlimited'), ids(A, 'es', clef))
check('sin decir nada no se pone la 1.ª edición, sino la corriente', versionCorriente(versionesEn(A, 'es', clef)) === 'unlimited')
check('no escribe en la carta de la lista', clef.versiones === undefined)
const pelada = { id: 'sv08-1', market: 'WEST', name: 'X' }, B = await mirarVersiones(pelada)
check('una del buscador, que no trae sus versiones, se pide entera', globalThis.__fresca === 1 && ids(B, 'es', pelada) === 'normal,reverse', ids(B, 'es', pelada))
check('en un idioma sin reverse, no se ofrece', ids(B, 'pt', pelada) === 'normal', ids(B, 'pt', pelada))
check('se puede guardar en el móvil: sin mapas dentro', JSON.stringify(JSON.parse(JSON.stringify(B))) === JSON.stringify(B) && B.por.es.length === 2)
check('sin red, se sigue con lo que ya se sabe', (await mirarVersiones({ id: 'roto', variants: {}, rarity: '' })) === null && ids(null, 'es', { variants: { normal: true, reverse: true } }) === 'normal,reverse')
check('la corriente: normal, unlimited, holo', versionCorriente([{ id: 'reverse' }, { id: 'normal' }]) === 'normal' && versionCorriente([{ id: 'primera' }, { id: 'holo' }]) === 'holo' && versionCorriente([]) === 'normal')
const C = lee('pantallas/Carta.js'), M = lee('pantallas/MenuDeCarta.js'), E = lee('pantallas/Escaner.js'), H = lee('pantallas/HojaDeAlbum.js')
check('en la ficha no se añade hasta elegir', /desactivado=\{versiones\.mirando \|\| !cual\}/.test(C) && /<CualVersion/.test(C))
check('la versión tocada no se pierde al llegar la carta entera', /\{ \.\.\.pide\.data, __variante: cual, __nombre:/.test(C) && /dicha\[`\$\{id\}\|\$\{market\}`\] \|\| __variante/.test(C) && /__variante, __nombre, __imagen, \.\.\.llana/.test(C))
check('«La doy» sin tenerla también pregunta', /setAnadir\('darla'\)/.test(C))
check('al mantener pulsada, la lista de versiones', /<ElegirVersion/.test(M) && !/variantesDeCarta/.test(M))
check('el escáner y la hoja preguntan al añadir, no al leer', /faltaVersion\(quedan\)/.test(E) && /faltaVersion\(C\)/.test(H) && [E, H].every((x) => /<PreguntarVersiones/.test(x)))
check('una foto compartida y el modo evento, también', ['FotoCompartida', 'Vistas'].every((f) => /<PreguntarVersiones/.test(lee(`pantallas/${f}.js`))))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
