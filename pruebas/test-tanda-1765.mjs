// Tanda 1765 — «¿De qué expansión es?»: ni Prize Packs (la carta no dice cuál es) ni dos mitades del mismo kit, y el nombre que se lee.
import { readFileSync } from 'node:fs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const X = await import(`${REPO}/js/que-expansion.js`)
const { nombreCortoDeSet } = await import(`${REPO}/js/catalogo-series.js`)
const { elegirExpansion } = await import(`${REPO}/netlify/functions/que-expansion.mjs`)
const s = (id, name, serie_id, release_date) => ({ id, name, serie_id, release_date, market: 'WEST', oculto: false })
const N = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine']
const PP = N.map((x, i) => s(`tg-${735 + i}`, `Play! Pokémon Prize Pack Series ${x}`, 'prize-pack', `202${2 + (i >> 1)}-0${1 + (i % 2) * 6}-01`))
const SV = ['Scarlet & Violet', 'Paldea Evolved', 'Obsidian Flames', '151', 'Paradox Rift', 'Temporal Forces'].map((x, i) => s(`sv0${i}`, x, 'sv', `2023-0${i + 1}-10`))
const TK = ['DP trainer Kit (Manaphy)', 'DP trainer Kit (Lucario)', 'XY trainer Kit (Latios)', 'XY trainer Kit (Latias)', 'XY trainer Kit (Suicune)', 'SM trainer Kit (Lycanroc)', 'EX trainer Kit 2 (Plusle)'].map((x, i) => s(`tk${i}`, x, 'tk', `2015-0${i + 1}-10`))
const TODOS = [...PP, ...SV, ...TK]
const dias = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10))

console.log('── Las opciones ──')
const raiz = (x) => x.name.replace(/\s*\(.*\)$/, '')
let pp = 0, mitades = 0, cuatro = 0, n = 0
for (const d of dias) for (const b of [...SV, ...TK]) { const o = X.opcionesDeExpansion(b, TODOS, d, 1, 77); n++; if (o.some((x) => x.serie_id === 'prize-pack')) pp++; if (new Set(o.map(raiz)).size !== o.length) mitades++; if (o.length === 4 && o.includes(b)) cuatro++ }
check('ninguna opción es de Prize Pack', pp === 0, pp); check('nunca dos mitades del mismo kit', mitades === 0, mitades); check('siempre cuatro, con la buena dentro', cuatro === n, `${cuatro}/${n}`)

console.log('── El sorteo del día ──')
const CARTAS = Array.from({ length: 60 }, (_, i) => { const e = i % 2 ? PP[i % 9] : [...SV, ...TK][(i / 2) % 13]; return { id: `k${i}`, market: 'WEST', set_id: e.id, image_path: `b/k${i}`, tcg_sets: { name: e.name } } })
const pedir = async (r, o = {}) => { if (r.startsWith('tcg_sets')) return { datos: TODOS }; if (r.startsWith('retos_reto')) return { datos: [] }; if (o.cabeceras?.prefer) return { datos: [], total: CARTAS.length }; const m = /offset=(\d+)/.exec(r); if (m) return { datos: [CARTAS[+m[1]]] }; return { datos: CARTAS.filter((c) => decodeURIComponent(r).includes(`"${c.id}"`)) } }
let malas = 0, cinco = 0
for (const dia of dias.slice(0, 30)) { const r = await elegirExpansion({ dia, pedir, guardar: async () => {}, probar: async () => true }); if (r.rondas?.length === 5) cinco++; if (r.rondas?.some((x) => /^tg-/.test(x.set_id))) malas++ }
check('con la mitad del catálogo de Prize Pack, ni una carta suya', malas === 0, malas); check('…y siguen saliendo cinco', cinco === 30, cinco)

console.log('── El nombre ──')
check('lo que las distingue, lo primero', nombreCortoDeSet(PP[6]) === 'Prize Pack Series Seven' && new Set(PP.map((x) => nombreCortoDeSet(x).slice(0, 21))).size === 9)
check('los demás, igual', SV.every((x) => nombreCortoDeSet(x) === x.name) && nombreCortoDeSet(null) === '')
const app = readFileSync(`${REPO}/app-movil/src/pantallas/Retos.js`, 'utf8')
check('en la app, dos líneas y el corto', /numberOfLines=\{2\}[^>]*>\{nombreCortoDeSet\(o\)\}/.test(app))
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
