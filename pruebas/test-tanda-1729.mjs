// 1729: la foto ligera de las japonesas, y las cartas chinas en el escáner (la gemela asiática, no la occidental).
import path from 'node:path'; import { pathToFileURL } from 'node:url'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', de = (f) => import(pathToFileURL(path.join(RAIZ, f)).href)
let mal = 0; const ok = (q, s) => { console.log(`${s ? '  ✅' : '  ❌'} ${q}`); if (!s) mal++ }
const { cadenaDeEscaneo, rutaLigeraJaponesa } = await de('js/escaneo-carta.js')
const jp = (set_id, local_id, x = {}) => ({ id: 'tcggo-1', market: 'JP', set_id, local_id, image_tcggo: 'https://images.tcggo.com/x.png', ...x })
ok('SV9a 89 va primero a TCGdex', cadenaDeEscaneo(jp('sv9a_ja', '89'))[0] === 'https://assets.tcgdex.net/ja/SV/SV9a/089/low.webp')
ok('y detrás sigue TCGGO', cadenaDeEscaneo(jp('sv9a_ja', '89'))[1] === 'https://images.tcggo.com/x.png')
ok('swsh12a_ja es S/S12a', rutaLigeraJaponesa(jp('swsh12a_ja', '210')) === 'S/S12a/210')
ok('sm4a_ja es SM/SM4A', rutaLigeraJaponesa(jp('sm4a_ja', '5')) === 'SM/SM4A/005')
ok('m4_ja es M/M4', rutaLigeraJaponesa(jp('m4_ja', '5')) === 'M/M4/005')
for (const s of ['m1s_ja', 'swsh6h_ja', 'swsh1h_ja', 'mc_ja', 'xy1_ja']) ok(`${s} no se toca`, cadenaDeEscaneo(jp(s, '5'))[0] === 'https://images.tcggo.com/x.png')
ok('un número con letras, tampoco', rutaLigeraJaponesa(jp('sv9a_ja', 'MET')) === null)
ok('ni una occidental', rutaLigeraJaponesa({ market: 'WEST', set_id: 'sv9a_ja', local_id: '1' }) === null)
ok('ni si ya tiene la suya', cadenaDeEscaneo(jp('sv9a_ja', '89', { image_path: 'SV/SV9a/001' }))[0].endsWith('/SV9a/001/low.webp'))

const { mirador } = await de('app-movil/src/base/escaner-decidir.js'), { idiomaDeTexto } = await de('app-movil/src/base/idioma-de-texto.js')
const L = (...t) => t.map((texto, i) => ({ texto, x: 0.1, y: 0.05 + i * 0.1, w: 0.5, h: 0.04 }))
const CHINO = L('支援者', '阿響的冒險', '從自己的牌庫選擇阿響的寶可夢與基本能量卡合計最多3張', '在給對手看過後加入手牌並且重洗牌庫'), JAPONES = L('サポート', 'ヒビキの冒険', '自分の山札からヒビキのポケモンと基本エネルギーを合計3枚まで選び'), INGLES = L('Supporter', "Ethan's Adventure", 'Search your deck for up to 3 in any combination of Pokemon and Energy cards'), COREANO = L('서포트', '심향의 모험', '자신의 덱에서 포켓몬을 선택해')
const W = { id: 'sv10-236', market: 'WEST', set_id: 'sv10', local_id: '236', name: "Ethan's Adventure", name_es: 'Aventura de Eco', name_en: "Ethan's Adventure", tcg_sets: { card_count_official: 182 } }, J = { id: 'tcggo-55793', market: 'JP', set_id: 'sv9a_ja', local_id: '89', name: 'ヒビキの冒険', name_en: 'Ethans Adventure', tcg_sets: { card_count_official: 63 } }
const ver = (lineas, idioma, w = 0.9, j = 0.86) => { const m = mirador({ codigos: [], promos: [], idioma }); m.visto({ serie: 1, hay: true, vistas: 4, parecidas: [{ carta: W, parecido: w }, { carta: J, parecido: j }] }); if (lineas) for (let i = 0; i < 3; i++) m.leido({ serie: 1, lineas, toda: true }); return m.juzgar() }
ok('el chino no es japonés', !idiomaDeTexto(CHINO).ja && idiomaDeTexto(CHINO).zh > 3)
ok('ni el japonés, chino', idiomaDeTexto(JAPONES).ja > 3 && !idiomaDeTexto(JAPONES).zh)
let r = ver(CHINO); ok('china: sale la japonesa, con idioma chino', r.carta.id === J.id && r.idioma === 'zh' && r.idiomaSeguro && r.segura)
r = ver(COREANO); ok('coreana: la japonesa, en coreano', r.carta.id === J.id && r.idioma === 'ko')
r = ver(JAPONES); ok('japonesa: en japonés', r.carta.id === J.id && r.idioma === 'ja')
r = ver(INGLES); ok('inglesa: la occidental, en inglés', r.carta.id === W.id && r.idioma === 'en')
r = ver(null); ok('sin leer nada, con la gemela igual de parecida, no se da por segura', !r.segura)
r = ver(null, '', 0.95, 0.6); ok('sin gemela cerca, sí', r.segura)
r = ver(null, 'zh'); ok('con «Chino» puesto a mano, solo asiáticas', r.carta.id === J.id && !r.otras.length)
r = ver(null, 'es'); ok('con «Español», solo occidentales', r.carta.id === W.id)
console.log(mal ? `❌ ${mal} mal` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
