// 1736: el foro enseña lo último que se ha dicho. 1737: los logros que la app no daba nunca.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = `${R}/app-movil/src`
let mal = 0
const ok = (q, si, x = '') => { if (!si) mal++; console.log(si ? '✅' : '❌', q, si ? '' : x) }

// ── Una base de mentira: lo que devuelve cada tabla y lo que se le escribe ──
const B = globalThis.__B = { tablas: {}, rpc: {}, escrito: [], xp: 0, fiestas: [], pref: new Map(), cache: new Map() }
const cadena = (tabla) => { let upd = null; const p = new Proxy(function () {}, { get(_, k) {
  if (k === 'then') return (f, g) => Promise.resolve(upd ? { error: null } : { data: B.tablas[tabla] || [], count: (B.tablas[tabla] || []).length, error: null }).then(f, g)
  if (k === 'update') return (c) => { upd = c; B.escrito.push([tabla, c]); if (tabla === 'user_profiles') Object.assign(B.tablas.user_profiles[0], c); return p }
  if (k === 'single' || k === 'maybeSingle') return () => Promise.resolve({ data: (B.tablas[tabla] || [])[0] || null, error: null })
  return () => p } }); return p }
B.db = { from: cadena, rpc: async (f, x) => (f === 'xp_sumar' ? (B.xp += x.p_cuanto, B.tablas.user_profiles[0].total_xp += x.p_cuanto, { data: B.tablas.user_profiles[0].total_xp, error: null }) : { data: B.rpc[f] ?? null, error: null }), auth: { getSession: async () => ({ data: { session: { user: { id: 'yo' } } } }) } }
globalThis.window = globalThis
delete globalThis.navigator; globalThis.navigator = { product: 'ReactNative', userAgent: '' }
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
const nombres = (f) => [...new Set([...fs.readFileSync(f, 'utf8').matchAll(/^export (?:async )?(?:function\*?|const|let|class) (\w+)/gm)].map((m) => m[1]))]
const DOBLES = {
  [`${R}/js/supabase.js`]: 'export const supabase = globalThis.__B.db',
  [`${A}/base/supabase`]: 'export const supabase = globalThis.__B.db',
  [`${A}/base/datos`]: 'export const cliente = { getQueryData: (k) => globalThis.__B.cache.get(k[0]) }; export const lanzar = (r) => r.data',
  [`${A}/base/escena`]: 'export const celebrar = (f) => globalThis.__B.fiestas.push(f.titulo)',
  [`${A}/base/preferencias`]: 'export const leerPreferencia = (k) => globalThis.__B.pref.get(k) ?? null; export const guardarPreferencia = (k, v) => globalThis.__B.pref.set(k, String(v))',
}
const PUENTE = { 'app.js': 'puentes/app.js', 'celebrar-momento.js': 'puentes/celebrar.js' }
registerHooks({
  resolve(e, ctx, sigue) {
    if (e.startsWith('.') && ctx.parentURL?.startsWith('file:')) {
      let f = path.resolve(path.dirname(new URL(ctx.parentURL).pathname), e)
      const w = path.relative(`${R}/js`, f); if (PUENTE[w]) f = `${A}/${PUENTE[w]}`
      if (['toast.js', 'hoja.js', 'error-log.js'].includes(w)) return { url: `${pathToFileURL(f).href}?nada`, shortCircuit: true }
      if (DOBLES[f]) return { url: `${pathToFileURL(f).href}?doble`, shortCircuit: true }
      if (!path.extname(f) && fs.existsSync(`${f}.js`)) f += '.js'
      return { url: pathToFileURL(f).href, shortCircuit: true }
    }
    return sigue(e, ctx)
  },
  load(u, ctx, sigue) {
    if (u.endsWith('?doble')) return { format: 'module', shortCircuit: true, source: DOBLES[new URL(u).pathname] }
    if (u.endsWith('?nada')) return { format: 'module', shortCircuit: true, source: nombres(new URL(u).pathname).map((n) => `export const ${n} = () => {}`).join('\n') }
    return sigue(u, ctx)
  },
})
const trae = (f) => import(pathToFileURL(`${R}/${f}`).href)

// ── 1736 ──
const { queDice, dichoDe, cuantasRespuestas, temasConLoUltimo } = await trae('js/foro-vivo.js')
ok('no repite lo que cita', queDice('<blockquote><p>lo de otro</p></blockquote><p>Hola &amp; adiós</p>').dice === 'Hola & adiós')
ok('de un desplegable, su título', queDice('<details><summary>Mi lista</summary><p>cien cartas</p></details>').dice === 'Mi lista')
ok('solo una foto: lo dice y la da', JSON.stringify(queDice('<img alt="" src="https://x.es/a.png?a=1&amp;b=2">')) === '{"dice":"Ha puesto una foto","foto":"https://x.es/a.png?a=1&b=2"}')
ok('una dirección rara no es una foto', queDice('<img src="javascript:alert(1)">').foto === null)
ok('corta por palabra', queDice(`<p>${'palabra '.repeat(60)}</p>`).dice.endsWith('palabra…'))
const hilo = { author_id: 'a', post_count: 3, last_post_at: '2026-12-01', last_post_author_id: 'b', ultimos: [{ author_id: 'b', body_html: '<p>dos</p>' }, { author_id: 'c', body_html: '<p>uno</p>' }] }
ok('lo de alguien bloqueado no sale', dichoDe(hilo, new Set(['b'])).dice === 'uno' && dichoDe(hilo).dice === 'dos')
ok('respuestas en letra', cuantasRespuestas(hilo) === '2 respuestas' && cuantasRespuestas({ post_count: 2 }) === '1 respuesta' && cuantasRespuestas({ post_count: 1 }) === 'Sin respuestas')
B.tablas.forum_threads = [{ ...hilo, id: 't' }]
ok('cada tema llega con lo suyo', (await temasConLoUltimo(B.db, { limite: 3 }))[0].dicho.dice === 'dos')
const lee = (f) => fs.readFileSync(`${R}/${f}`, 'utf8')
ok('Inicio de la app no enseña temas cerrados', /pedirTemas\(yo, \{ limite: 3 \}\)/.test(lee('app-movil/src/piezas/TemaVivo.js')))
ok('en el móvil, lo último va antes que las categorías', /\.foro-en-indice \.foro-lateral \{ display: flex; order: -1; \}/.test(lee('css/foro.css')))

// ── 1737 ──
const def = (id, type, count = 1, extra = {}) => ({ id, title: id, description: '', condition: { type, count, ...extra }, xp_reward: 10, rarity: 'bronze', emoji: 'medal' })
B.tablas.achievement_definitions = [def('joya', 'collection_top_card_eur', 100), def('set', 'collection_sets_complete'), def('trato', 'trades_done_count'), def('tema', 'cursos_tema', 1, { tema: 'conceptos' }), { ...def('torneo_jugado', 'manual') }, { ...def('torneo_campeon', 'manual') }, { ...def('torneo_top_cut', 'manual') }, def('adviento', 'adviento')]
B.tablas.user_profiles = [{ id: 'yo', achievements: [], total_xp: 0, quiz_correct_count: 0 }]
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

const { mirarLogrosDeTorneo } = await trae('app-movil/src/datos/logros-de-torneo.js')
B.tablas.tournament_registrations = [{ tournament_id: 'T', status: 'dropped', dropped_after_round_id: null }]
B.tablas.tournaments = [{ id: 'T', podium: ['yo', 'otro'] }]; B.tablas.rounds = []; B.tablas.tournament_matches = []
await mirarLogrosDeTorneo('yo')
ok('quien se borró antes de jugar no gana nada', B.tablas.user_profiles[0].achievements.length === 0)
B.tablas.tournament_registrations = [{ tournament_id: 'T', status: 'active' }]
let releido = 0
await mirarLogrosDeTorneo('yo', () => releido++)
ok('ganar un torneo da los suyos', ['torneo_jugado', 'torneo_campeon'].every((x) => B.tablas.user_profiles[0].achievements.includes(x)) && !B.tablas.user_profiles[0].achievements.includes('torneo_top_cut'), JSON.stringify(B.tablas.user_profiles[0]))
await espera(50)
ok('con su fiesta, su XP y el perfil releído', B.fiestas.includes('torneo_campeon') && B.xp === 20 && releido === 1, JSON.stringify([B.fiestas, B.xp, releido]))
const n = B.escrito.length; await mirarLogrosDeTorneo('yo')
ok('y una sola vez', B.escrito.length === n && B.fiestas.filter((x) => x === 'torneo_campeon').length === 1)

const { mirarLogros, logrosDelServidor } = await trae('app-movil/src/base/logros.js')
await logrosDelServidor('yo', ['a']); ok('la primera vez, callado', !B.fiestas.includes('adviento'))
await logrosDelServidor('yo', ['a', 'adviento', 'joya']); ok('los que da el servidor se celebran', B.fiestas.includes('adviento') && !B.fiestas.includes('joya'))

const { numerosDeTuColeccion } = await trae('app-movil/src/datos/logros-de-coleccion.js')
B.cache.set('lineas', [{ card_id: 's-1', market: 'WEST', cantidad: 2, valor_manual: 500, idioma: 'es', estado: 'NM' }])
B.tablas.tcg_cards = [{ id: 's-1', market: 'WEST', set_id: 's', name: 'Pikachu', illustrator: 'Alguien', dex_ids: [25] }]
B.tablas.tcg_sets = [{ id: 's', name: 'S', market: 'WEST', card_count_total: 1 }]
B.rpc.reputacion_de = [{ hechos: 2, bien: 2, problemas: 0 }]
const N = await numerosDeTuColeccion('yo')
ok('la colección se cuenta como en la web', N.cartas === 1 && N.cambios === 2 && N.maxIlustrador === 1 && N.setsCompletos === 1, JSON.stringify(N))
ok('y lo que vale UNA, no la pareja', N.cartaMasCara >= 100 && N.cartaMasCara <= 500, JSON.stringify(N))
mirarLogros('yo', { coleccion: N }); mirarLogros('yo', { coleccion: { cartas: 2 }, temasCompletos: ['conceptos'] })
await espera(3000)
ok('varios a la vez: todos con su fiesta, ninguno se pierde', ['joya', 'set', 'trato'].every((x) => B.fiestas.includes(x)) && B.tablas.user_profiles[0].achievements.includes('tema'), JSON.stringify([B.fiestas, B.tablas.user_profiles[0].achievements]))
ok('la app pasa el tema entero al acabar un curso', /temasCompletosTras\(supabase, yo/.test(lee('app-movil/src/pantallas/Curso.js')) && /temasCompletosTras\(supabase, session\.user\.id/.test(lee('js/curso.js')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
