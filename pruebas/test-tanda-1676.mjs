// 1676: el escáner nuevo. Lo que va dentro del paquete (modelos, huellas y su ficha) casa entre sí, Android y iPhone
// hacen lo mismo, y quien decide acierta, duda y cambia de carta cuando toca. Lo que acierta con fotos se mide aparte:
// herramientas/escaner (tuberia.py y decide.mjs).
import fs from 'node:fs'
import { register } from 'node:module'
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ try { return await n(s,c) } catch (e) { return n(s+'.js',c) } }`))
const R = process.env.PD_RAIZ || '/home/user/pingu', M = `${R}/app-movil/modules/lector`, H = `${M}/ios/recursos/huellas`
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : String(extra).slice(0, 300)); if (!si) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')

const I = fs.readFileSync(`${H}/indice.bin`), T = fs.readFileSync(`${H}/cartas.tsv`)
const n = I.readInt32LE(4), dim = I.readInt32LE(8), F = T.toString('utf8').split('\n')
ok('el índice está entero', I.toString('latin1', 0, 4) === 'PDH1' && I.length === 32 + n * dim && dim === 128 && n > 45000, [n, dim, I.length])
ok('hay una ficha por huella, y cada línea acaba en salto', F.length === n + 1 && F.at(-1) === '')
ok('todas las fichas con sus diez datos', F.slice(0, -1).every((x) => x.split('\t').length === 10))
ok('hay occidentales y japonesas, y ninguna repetida', new Set(F.slice(0, -1).map((x) => x.split('\t').slice(0, 2).join())).size === n && ['WEST', 'JP'].every((m) => F.filter((x) => x.split('\t')[1] === m).length > 20000))
let peor = 9; for (let i = 0; i < n; i += 97) { let s = 0; for (let j = 0; j < dim; j++) s += (I.readInt8(32 + i * dim + j) / 300) ** 2; peor = Math.min(peor, Math.abs(Math.sqrt(s) - 1) < 0.03 ? peor : -1) }
ok('las huellas miden uno (si no, el parecido no vale)', peor === 9)
for (const f of ['esquinas', 'huella']) { const b = fs.readFileSync(`${H}/${f}.tflite`); ok(`${f}.tflite lleva sus pesos dentro`, b.toString('latin1', 4, 8) === 'TFL3' && b.length > 1e6, b.length) }

const k = lee(`${M}/android/src/main/java/es/pokedoc/lector/Huellas.kt`), s = lee(`${M}/ios/Huellas.swift`)
ok('Android y iPhone, con las mismas medidas', ['144', '192', '128', '176', '0.716', '1.3'].every((x) => k.includes(x) && s.includes(x)))
ok('Android coge las huellas de donde las tiene el iPhone', /\.\.\/ios\/recursos/.test(lee(`${M}/android/build.gradle`)) && /recursos\/huellas/.test(lee(`${M}/ios/Lector.podspec`)))
const mk = lee(`${M}/android/src/main/java/es/pokedoc/lector/LectorModule.kt`), ms = lee(`${M}/ios/LectorModule.swift`)
ok('los dos ofrecen lo mismo', ['leerFoto', 'versionDeHuellas', 'ponerHuellas', 'onVisto', 'onLeido'].every((x) => mk.includes(`"${x}"`) && ms.includes(`"${x}"`)))

const { mirador, cartaDeFila } = await import(`${R}/app-movil/src/base/escaner-decidir.js`)
const busca = (id, m = 'WEST') => F.find((x) => x.startsWith(`${id}\t${m}\t`)), P = (...L) => L.map(([id, parecido, m]) => ({ fila: busca(id, m), parecido })), lin = (...L) => L.map(([texto, y]) => ({ texto, y, h: 0.03 }))
const c = cartaDeFila(busca('base1-4')); ok('la ficha tiene la forma de una carta del catálogo', c.set_id === 'base1' && c.local_id === '4' && c.name_en === 'Charizard' && c.tcg_sets.card_count_official === 102, JSON.stringify(c))
let m = mirador({}); m.visto({ serie: 1, hay: true, vistas: 1, parecidas: P(['sv06-214', 0.85], ['sv06-1', 0.5]) })
let j = m.juzgar(); ok('un dibujo que solo es una: segura', j.segura && j.carta.id === 'sv06-214')
m = mirador({}); m.visto({ serie: 1, hay: true, vistas: 1, parecidas: P(['base4-4', 0.84], ['base1-4', 0.83]) }); j = m.juzgar()
ok('el mismo dibujo en dos expansiones: duda y enseña las dos', !j.segura && j.otras.some((x) => x.id === 'base1-4'))
m.leido({ serie: 1, toda: false, lineas: lin(['Charizard', 0.05], ['4/102', 0.95]) }); m.leido({ serie: 1, toda: false, lineas: lin(['4/102', 0.95]) }); j = m.juzgar()
ok('  …y al leer 4/102, es la de Base Set', j.segura && j.carta.id === 'base1-4', JSON.stringify([j.carta?.id, j.separa]))
ok('lo leído de la carta de antes no cuenta', m.visto({ serie: 2, hay: true, vistas: 1, parecidas: P(['sv06-214', 0.8]) }) === true && m.leido({ serie: 1, toda: false, lineas: lin(['4/102', 0.95]) }) === false && m.juzgar().carta.id === 'sv06-214')
const { idiomaDeTexto } = await import(`${R}/app-movil/src/base/idioma-de-texto.js`)
const gana = (t) => Object.entries(idiomaDeTexto(t.split('|').map((x) => ({ texto: x, y: 0.6, h: 0.02 })))).sort((a, b) => b[1] - a[1])[0]?.[0]
for (const [l, t] of [['es', 'Descarta 2 Energías unidas a este Pokémon.|Debilidad|Retirada'], ['en', 'Discard 2 Energy attached to this Pokémon.|weakness|retreat'], ['fr', 'Défaussez 2 Énergies attachées à ce Pokémon.|faiblesse|retraite'], ['de', 'Lege 2 an dieses Pokémon angelegte Energien auf deinen Ablagestapel.|Schwäche|Rückzug'], ['it', 'Scarta 2 Energie assegnate a questo Pokémon.|debolezza|ritirata'], ['ja', 'このポケモンについているエネルギーを2個トラッシュする。']]) ok(`el texto en ${l} se reconoce`, gana(t) === l, gana(t))

const A = `${R}/app-movil/src/`, esc = lee(A + 'pantallas/Escaner.js'), cam = lee(A + 'piezas/Camara.js'), no = lee(A + 'pantallas/NoEraEsta.js')
ok('desde el escáner se puede buscar sin cámara', /search/.test(esc) && /Buscar|buscar/.test(esc))
ok('la foto solo se manda al pulsar, y con nombre al azar', /onPress=\{mandar\}/.test(no) && /randomUUID\(\)\}\.jpg/.test(no) && !/storage/.test(cam + esc))
ok('/privacidad lo cuenta', /No era esta/.test(lee(`${R}/privacidad.html`)))
console.log(mal ? `FALLAN ${mal}` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
