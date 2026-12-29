// Los seis tableros con cartas de verdad (lectura anónima) y sus respuestas, para jugar en local sin tocar la base.
import { execFileSync } from 'child_process'; import fs from 'fs'
import * as M from '/home/user/pingu/netlify/lib/reto-mesa.mjs'
const K = execFileSync('bash', ['-c', "grep -o 'eyJ[A-Za-z0-9_.-]*\\|sb_publishable[A-Za-z0-9_-]*' /home/user/pingu/js/supabase.js | head -1"]).toString().trim()
const q = (r) => JSON.parse(execFileSync('curl', ['-s', `https://zqamujmfavwrsqlgbead.supabase.co/rest/v1/${r}`, '-H', `apikey: ${K}`], { maxBuffer: 1e8 }))
const COL = 'id,market,set_id,local_id,name,name_es,name_en,category,image_path,image_scrydex,image_tcggo,types,rarity,rarity_en,dex_ids,illustrator,variants,tcg_sets(id,name,name_en,tcg_online_code,serie_id,serie_name,release_date,logo_path,logo_scrydex,logo_tcggo,card_count_official)'
const cartas = (ids) => { const L = q(`tcg_cards?select=${COL}&market=eq.WEST&id=in.(${ids.join(',')})`); return ids.map((i) => { const c = L.find((x) => x.id === i); if (!c) console.log('FALTA', i); return c }).filter(Boolean) }
const foto = (spec) => `/.netlify/functions/reto-foto?f=${encodeURIComponent(Buffer.from(JSON.stringify(spec)).toString('base64'))}`
const dia = new Date().toISOString().slice(0, 10)
const intentos = cartas(['sv03.5-004', 'sm9-7', 'sm1-4', 'sm115-4', 'swsh3-3', 'xy8-1'])
const carta = intentos.find((c) => c.id === 'sm115-4')
const precio = (L, P) => L.map((c, i) => ({ ...c, precio: P[i] }))
const caro = precio(cartas(['sv03.5-199', 'swsh7-215', 'sv08-238', 'base1-4', 'sv04.5-234', 'swsh12.5gg-GG44']), [310, 1150, 420, 385, 180, 96])
const ordena = precio(cartas(['swsh11-186', 'sv03-223', 'xy12-108', 'sm9-170']), [210, 88, 24, 690])
const exp = cartas(['sm115-60', 'sv06.5-095', 'swsh7-111', 'xy7-98', 'sv03-125'])
const S = q('tcg_sets?select=id,name,name_en,release_date,logo_path,logo_scrydex,logo_tcggo,serie_id&market=eq.WEST&id=in.(sm115,sm9,sm10,sm12,sv06.5,sv06,sv07,sv05,swsh7,swsh8,swsh6,swsh9,xy7,xy8,xy6,xy9,sv03,sv04,sv02,sv01)')
const op = [['sm12', 'sm115', 'sm9', 'sm10'], ['sv06', 'sv07', 'sv06.5', 'sv05'], ['swsh8', 'swsh6', 'swsh9', 'swsh7'], ['xy7', 'xy6', 'xy9', 'xy8'], ['sv04', 'sv01', 'sv03', 'sv02']]
const real = JSON.parse(execFileSync('curl', ['-s', 'https://pokedoc.es/.netlify/functions/parejas']))
const R = {
  carta: { dia, numero: 151, carta, ayer: null }, caro: { dia, numero: 151, cartas: caro }, ordena: { dia, numero: 151, cartas: ordena },
  expansion: { dia, numero: 151, rondas: exp.map((c, i) => ({ carta: c, set_id: c.set_id, opciones: op[i].map((o) => S.find((s) => s.id === o)).filter(Boolean) })) },
  silueta: { dia, numero: 151, buena: 94, opciones: [93, 94, 302, 200] },
}
const m = { carta: M.partirCarta, caro: M.partirCaro, ordena: M.partirOrdena, expansion: M.partirExpansion, silueta: M.partirSilueta }
const mesas = {}, falsos = {}
for (const j in m) { const x = m[j](R[j], foto); mesas[j] = x.mesa; falsos[j] = { datos: x.datos, ...(j === 'carta' ? { respuesta: carta } : {}) } }
mesas.parejas = real; falsos.parejas = { datos: {}, mesa: [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] }
fs.writeFileSync('datos.json', JSON.stringify({ dia, mesas, falsos, cartas: intentos, retos: R }))
const urls = JSON.stringify({ mesas, falsos }).match(/reto-foto\?f=[^"]+/g)
fs.writeFileSync('fotos.txt', [...new Set(urls)].map((u) => decodeURIComponent(u.slice(12))).join('\n'))
console.log(caro.length, ordena.length, exp.length, R.expansion.rondas.map((r) => r.opciones.length).join(), new Set(urls).size, caro.map((c) => c.name).join(), ordena.map((c) => c.name).join(), exp.map((c) => c.name).join(), real.cartas.length)
