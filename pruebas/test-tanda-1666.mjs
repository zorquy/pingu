// 1666 (APK 6): el tablero, cambiar en persona, historias, sin cobertura, widgets y la huella.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/', N = R + '/app-movil/modules/casa/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const saca = async (codigo) => { const f = fs.mkdtempSync('/tmp/t66-') + '/x.mjs'; fs.writeFileSync(f, codigo); return import(f) }
// El código que lee la cámara.
const per = lee(A + 'pantallas/EnPersona.js'), linea = (s, n) => s.split('\n').find((l) => l.startsWith(`export const ${n} =`))
const P = await saca([linea(per, 'enlaceEnPersona'), linea(per, 'usuarioDelCodigo')].join('\n'))
ok('el código que enseñas lo entiende quien lo lee, con acentos y todo', P.usuarioDelCodigo(P.enlaceEnPersona('Peña_01')) === 'Peña_01')
ok('vale también el QR de tu perfil', P.usuarioDelCodigo('https://pokedoc.es/usuario/ash') === 'ash')
ok('no se cuela otra web, ni una que lo parece, ni un texto suelto', ['https://pokedoc.es.malo.com/usuario/ash', 'https://malo.com/usuario/ash', 'hola', 'https://pokedoc.es/guia/ash'].every((x) => P.usuarioDelCodigo(x) === null))
// Los enlaces: el del código abre el cruce; el del perfil, el perfil.
const E = await saca(lee(A + 'enlaces.js').replace(/^import .*$/gm, '').replace(/^/, `import { RETOS } from '${process.env.PD_RAIZ || '/home/user/pingu'}/js/retos-xp.js'\nimport { retaDeLaDireccion } from '${process.env.PD_RAIZ || '/home/user/pingu'}/js/reta-puro.js'\nconst WEB = 'https://pokedoc.es', WebBrowser = {}\n`))
ok('el enlace del código abre «Cambiar aquí mismo»', E.pantallaDe(P.enlaceEnPersona('ash'))[0] === 'EnPersona' && E.pantallaDe('/usuario/ash')[0] === 'Persona')
ok('lo que tocan los widgets abre su pantalla', ['/mi-coleccion', '/retos', '/lanzamientos', '/escaner'].every((x) => E.pantallaDe(x)), ['/mi-coleccion', '/retos', '/lanzamientos', '/escaner'].filter((x) => !E.pantallaDe(x)).join())
// Los widgets: lo que se les deja.
const w = lee(A + 'datos/widgets.js'), kt = fs.readdirSync(N + 'android/src/main/java/es/pokedoc/casa').map((f) => lee(N + 'android/src/main/java/es/pokedoc/casa/' + f)).join('\n')
const cd = lee(A + 'datos/coleccion.js'), i = cd.indexOf('export const cambioDesde')
const W = await saca(`import { euros } from '${R}/js/cardmarket.js'\nconst RETOS = [1,2,3,4,5,6], nombreSet = (s) => s.name\n${cd.slice(i, cd.indexOf('\n}\n', i) + 3)}\n${w.slice(w.indexOf('export function paraWidgets'), w.indexOf('export function DejarWidgets'))}`)
const dia = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), base = { yo: 'a', total: 1200.5, puntos: [{ dia: dia(31), valor: 1000 }, { dia: dia(0), valor: 1200.5 }], hechos: { a: 1, b: 1 }, racha: 3, sets: [{ name: 'Viejo', release_date: '2020-01-01' }, { name: 'Nuevo', release_date: '2099-01-01' }], hoy: dia(0) }
const v = W.paraWidgets(base), tapado = W.paraWidgets({ ...base, tapado: true })
ok('el widget lleva lo que vale, cuánto ha subido, los retos y el próximo set', /1\.?200/.test(v.valor) && v.sube && v.cambio.includes('20') && v.retos === 2 && v.retosDe === 6 && v.set.nombre === 'Nuevo', JSON.stringify(v))
ok('con la colección cerrada o tapada, ni un euro sale fuera', !/\d/.test(tapado.valor) && !/€/.test(tapado.cambio), JSON.stringify(tapado))
ok('sin cuenta no se inventa nada', W.paraWidgets({ ...base, yo: null }).valor === 'Entra en PokeDoc')
const usa = [...kt.matchAll(/d\.opt\w+\("(\w+)"/g)].map((m) => m[1]); ok('Android solo pide lo que la app deja', usa.length > 6 && usa.every((x) => x in v), usa.filter((x) => !(x in v)).join())
const res = N + 'android/src/main/res/', man = lee(N + 'android/src/main/AndroidManifest.xml')
ok('cada widget tiene su clase, su dibujo, su medida y su nombre', ['Coleccion', 'Retos', 'Proximo', 'Escaner'].every((c) => { const k = c.toLowerCase(); return man.includes(`".${c}"`) && kt.includes(`class ${c} : Pieza`) && fs.existsSync(`${res}layout/casa_${k}.xml`) && fs.existsSync(`${res}xml/casa_${k}.xml`) && lee(res + 'values/casa.xml').includes(`casa_${k}`) }))
// Sin cobertura: la cola de la colección, con la librería de verdad.
const { QueryClient, onlineManager, dehydrate, hydrate } = await import(R + '/app-movil/node_modules/@tanstack/query-core/build/modern/index.js')
const a0 = cd.indexOf('const reales = new Map()'), a1 = cd.indexOf('let cuenta = 0')
const monta = async (hechos) => { const cliente = new QueryClient(); globalThis.__c = cliente; globalThis.__D = { anadir: async (yo, l) => { hechos.push(['anadir', yo, l.card_id]); return { id: 'de-verdad' } }, actualizar: async (id, c) => { hechos.push(['actualizar', id, c]) }, borrar: async (id) => { hechos.push(['borrar', id]) } }
  await saca(`const cliente = globalThis.__c, D = globalThis.__D, anadirDeseo = async () => ({ id: 'd' }), borrarDeseo = async () => {}\n${cd.slice(a0, a1)}\n//${Math.random()}`); return cliente }
const manda = (c, que, v) => c.getMutationCache().build(c, { mutationKey: ['coleccion', que], ...c.getMutationDefaults(['coleccion', que]) }).execute(v).catch(() => {})
const h1 = [], c1 = await monta(h1); onlineManager.setOnline(false)
manda(c1, 'anadir', { carta: { market: 'WEST' }, card_id: 'x', cantidad: 1, _yo: 'yo', _id: 'nueva-1' }); manda(c1, 'cambiar', { id: 'nueva-1', cantidad: 3, _yo: 'yo', _id: 'nueva-2' })
await new Promise((r) => setTimeout(r, 30))
ok('sin cobertura no se manda nada', h1.length === 0)
const guardado = JSON.parse(JSON.stringify(dehydrate(c1))); ok('y queda apuntado en el móvil', guardado.mutations.length === 2, String(guardado.mutations.length))
const h2 = [], c2 = await monta(h2); hydrate(c2, guardado); onlineManager.setOnline(true); await c2.resumePausedMutations(); await new Promise((r) => setTimeout(r, 60))
ok('al volver, aunque se haya cerrado la app, sale en orden y sobre la fila de verdad', h2.map((x) => x.slice(0, 2).join()).join('|') === 'anadir,yo|actualizar,de-verdad', JSON.stringify(h2))
// La huella.
const cer = lee(A + 'base/cerrojo.js'), app = lee(A + 'App.js')
ok('quitar el cerrojo también pide la huella', cer.indexOf('await preguntar(puesto ?') < cer.indexOf("guardarPreferencia('cerrojo'"))
ok('se cierran todas las pantallas que enseñan lo que vale', /PanelCerrado/.test(lee(A + 'pantallas/Coleccion.js')) && ['MisCartas', 'Movimientos', 'Estadisticas', 'ImagenDeColeccion'].every((x) => app.includes(x)) && /component=\{CON_CERROJO\[n\]/.test(app) && /component=\{MisCartasCerrada\}/.test(app))
ok('la foto de la historia sale a 1080 × 1920 en cualquier pantalla', /width: 1080, height: 1920/.test(lee(A + 'pantallas/Historia.js')))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
