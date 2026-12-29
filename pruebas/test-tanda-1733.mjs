// 1733: buscar por el nombre y algo más («charizard full art», «slowpoke tomokazu», «pikachu japonés»).
// Con datos de verdad de la base (solo lectura): si un día cambia una rareza del catálogo, cambia aquí.
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url'; import { createRequire, registerHooks } from 'node:module'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', de = (f) => import(pathToFileURL(path.join(RAIZ, f)).href), lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8')
let mal = 0; const ok = (q, s, x = '') => { console.log(`${s ? '  ✅' : '  ❌'} ${q}${s ? '' : ' · ' + x}`); if (!s) mal++ }
const { createClient } = createRequire(path.join(RAIZ, 'app-movil/package.json'))('@supabase/supabase-js')
const s = lee('js/supabase.js'), sb = globalThis.__sb = createClient(s.match(/https:\/\/\w+\.supabase\.co/)[0], s.match(/eyJ[\w.-]*|sb_publishable[\w-]*/)[0], { auth: { persistSession: false } })
registerHooks({ load: (u, c, n) => (u.endsWith('/js/supabase.js') ? { format: 'module', shortCircuit: true, source: 'export const supabase = globalThis.__sb' } : n(u, c)) })
const P = await de('js/busqueda-pistas.js')
const l = (t) => { const r = P.leerPistas(t); return `${r.resto}|${r.pistas.map((p) => `${p.tipo}:${p.valor}`).join(',')}` }
for (const [t, r] of [['Charizard Full Art', 'charizard|familia:fullart'], ['charizard arte completo', 'charizard|familia:fullart'], ['Umbreon alt art', 'umbreon|familia:alternativa'], ['umbreon arte alternativo', 'umbreon|familia:alternativa'], ['pikachu SAR japonés', 'pikachu|idioma:JP,familia:especial'], ['gyarados 2023', 'gyarados|anio:2023'], ['Charizard PSA 10', 'charizard|'], ['slowpoke ilustrado por tomokazu', 'slowpoke tomokazu|'], ['Mewtwo dorada', 'mewtwo|familia:dorada'], ['charizard', 'charizard|'], ['Farigiraf', 'farigiraf|'], ['Altaria', 'altaria|']]) ok(`«${t}» → ${r}`, l(t) === r, l(t))
ok('quitar una pista se lleva lo que la unía', P.quitarPista('Slowpoke ilustrado por Tomokazu', 'tomokazu') === 'slowpoke' && P.quitarPista('charizard full art', 'full art') === 'charizard' && P.quitarPista('mitsuhiro eevee arita', 'mitsuhiro arita') === 'eevee')

// Entre lo tuyo.
const c = (x) => ({ market: 'WEST', name: 'Charizard ex', name_es: 'Charizard ex', name_en: 'Charizard ex', local_id: '199', set_id: 'sv03.5', rarity_en: 'Special Illustration Rare', illustrator: 'miki kudo', types: ['Fire'], tcg_sets: { name: '151', release_date: '2023-09-22', tcg_online_code: 'MEW' }, ...x })
ok('en tu colección: nombre, número, expansión, quién la dibuja y estilo', ['charizard', '199', 'charizard 199', 'charizard mew', 'miki kudo', 'charizard full art', 'charizard sar', 'charizard 2023', 'charizard fuego', 'ex charizard'].every((t) => P.casaConLoEscrito(c(), t)))
ok('y no casa lo que no es', !['charizard 198', 'pikachu', 'charizard arcoiris', 'charizard 2022', 'charizard japones', 'charizard v'].some((t) => P.casaConLoEscrito(c(), t)))
ok('sin nada escrito entran todas, y sin carta ninguna', P.casaConLoEscrito(c(), '  ') && !P.casaConLoEscrito(null, 'x'))

// Contra el catálogo.
const B = await de('js/buscar-cartas.js'), sets = (await sb.from('tcg_sets').select('*').eq('market', 'WEST')).data
const b = async (t, o = {}) => { const r = await B.buscarComoEnCartas(t, 400, { market: 'WEST', columnas: B.TODAS, sets: o.market === 'JP' ? [] : sets, ...o }); return { ...r, ids: r.lista.map((x) => x.id), p: (r.pistas || []).map((x) => x.rotulo).join('+') } }
const [fa, slo, alt, sar, cs, anio, ari, oro, shi, dark, pro, metal, jpSar, jpUlt, jap, japNo, mew, pika] = await Promise.all([b('charizard full art'), b('Slowpoke Tomokazu'), b('umbreon alt art'), b('charizard sar'), b('charizard 151 sar'), b('charizard 1999'), b('arita charizard'), b('gold berry'), b('shining charizard'), b('dark charizard'), b('charizard promo'), b('charizard metal'), b('pikachu sar', { market: 'JP' }), b('pikachu full art', { market: 'JP' }), b('pikachu japonés', { idioma: true }), b('pikachu japonés'), b('mew 151'), b('pikachu')])
ok('charizard full art: 27 y más, sin antiguas', fa.lista.length >= 27 && fa.p === 'Full art' && fa.lista.every((x) => x.tcg_sets.release_date >= '2010-12-01') && fa.ids.includes('sv03.5-199'), `${fa.lista.length} ${fa.p}`)
ok('slowpoke tomokazu: los tres suyos', slo.lista.length >= 3 && slo.p === 'Tomokazu Komiya' && slo.lista.every((x) => /Komiya/.test(x.illustrator)), `${slo.lista.length} ${slo.p}`)
ok('umbreon alt art: la 189 y la 215, no la 188', alt.ids.includes('swsh7-189') && alt.ids.includes('swsh7-215') && !alt.ids.includes('swsh7-188'), alt.ids.join())
ok('charizard sar', sar.lista.length >= 4 && sar.ids.includes('sv03-223'), sar.ids.join())
ok('con la expansión en medio', cs.ids.join() === 'sv03.5-199' && cs.p === '151+Ilustración especial', `${cs.ids} ${cs.p}`)
ok('con el año', anio.ids.includes('base1-4') && anio.lista.every((x) => x.tcg_sets.release_date.startsWith('1999')), anio.ids.join())
ok('el orden da igual', ari.lista.length >= 10 && ari.p === 'Mitsuhiro Arita', `${ari.lista.length} ${ari.p}`)
ok('un nombre que lleva una de esas palabras sigue siendo un nombre', oro.ids.join() === 'neo1-93' && !oro.p && shi.ids.join() === 'neo4-107' && !shi.p && dark.lista.length === 2 && !dark.p, [oro.ids, shi.ids, dark.ids].join(' / '))
ok('promo y metal, como antes', pro.p === 'Promo' && pro.lista.length > 20 && metal.version === 'metal', `${pro.p} ${metal.version}`)
ok('en japonés la rareza se encuentra', jpSar.lista.length >= 6 && jpUlt.lista.length >= 20 && jpSar.lista.every((x) => x.market === 'JP'), `${jpSar.lista.length} ${jpUlt.lista.length}`)
ok('«japonés» cambia de catálogo solo donde se puede enseñar', jap.lista.every((x) => x.market === 'JP') && jap.p === 'Japonés' && japNo.lista.every((x) => x.market === 'WEST') && !japNo.p, `${jap.p} / ${japNo.p}`)
ok('mew 151 y pikachu, sin pistas; y pikachu, enteras', !mew.p && !pika.p && pika.lista.length > 200, `${pika.lista.length}`)

const bus = lee('app-movil/src/pantallas/Buscar.js'), mc = lee('js/mi-coleccion.js')
ok('la app pide 1000 y lo dice si un filtro la deja vacía', /usarBusqueda\(b, market, 1000/.test(bus) && /Ninguna con esos filtros/.test(bus))
ok('el filtro de Rareza de la web mira las dos columnas', /g\.id === 'rarity' \? q\.or\(filtroDeRareza/.test(mc))
ok('«japonés» en la web no se queda puesto', /cambiarVista\(VISTAS_VISIBLES\.find\(\(v\) => v\.mercado === 'JP'\)\?\.id, \{ recordar: false \}\)/.test(mc))
for (const f of ['pantallas/Album.js', 'piezas/MandarAlgo.js', 'pantallas/Cuenta.js', 'pantallas/Trato.js', 'tienda/Mostrador.js']) ok(`lo tuyo se busca igual que el catálogo (${f})`, /casaConLoEscrito\(/.test(lee('app-movil/src/' + f).replace(/^import.*$/gm, '')))
console.log(mal ? `❌ ${mal} mal` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
