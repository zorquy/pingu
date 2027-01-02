// En la copia que se compila para mirar (nunca en la de verdad): la falsa base, una sesión ya abierta y sin la bienvenida.
import fs from 'node:fs'
import { SESION } from './datos.mjs'
const A = process.argv[2]
const ed = (f, L) => { let s = fs.readFileSync(`${A}/${f}`, 'utf8'); for (const [a, b] of L) { if (!s.includes(a)) throw new Error(`${f}: no está ${a}`); s = s.replace(a, () => b) } fs.writeFileSync(`${A}/${f}`, s) }
const ses = JSON.stringify(JSON.stringify(SESION))
ed('src/base/supabase.js', [
  ["BASE = 'https://zqamujmfavwrsqlgbead.supabase.co', CLAVE = 'sb_publishable_ohfCPNNVCoqcVBainTbDlg_04mJliQZ'\n", "BASE = 'http://127.0.0.1:8899', CLAVE = 'x'\n"],
  ['export const supabase =', `// El almacén de verdad se prueba aparte. En una app de verdad los console.log no llegan al registro del iPhone: se le
// cuentan a la falsa base, y los fallos de JavaScript también.
const anota = (t) => fetch('http://127.0.0.1:8899/anota?t=' + encodeURIComponent(String(t).slice(0, 600))).catch(() => {})
const antes = console.error; console.error = (...x) => { anota('ERROR ' + x.map((y) => y?.stack || y).join(' ')); antes(...x) }
const manda = globalThis.ErrorUtils?.getGlobalHandler?.(); globalThis.ErrorUtils?.setGlobalHandler?.((e, f) => { anota('FALLO ' + (e?.stack || e)); manda?.(e, f) })
seguro.setItem('prueba', 'x'.repeat(4000)).then(() => seguro.getItem('prueba')).then((v) => anota('LLAVERO ' + (v?.length === 4000 ? 'bien' : 'MAL')), (e) => anota('LLAVERO MAL ' + e?.message))
let guardada = ${ses}
const memoria = { getItem: async (k) => (/auth-token$/.test(k) ? guardada : null), setItem: async (k, v) => { if (/auth-token$/.test(k)) guardada = v }, removeItem: async (k) => { if (/auth-token$/.test(k)) guardada = null } }
export const supabase =`],
  ["Platform.OS === 'web' ? globalThis.localStorage : seguro", 'memoria'],
])
// Abrir por enlace (`simctl openurl`) saca «¿Abrir en PokeDoc?» encima de todo y nadie lo pulsa (tanda 1675): la ruta la
// pide la app a la falsa base y entra por el mismo `ir` que un enlace de verdad.
ed('src/App.js', [['{!tienda && <Bienvenida />}', '{null}'], ["import { Bienvenida } from './piezas/Bienvenida'\n", `import { Bienvenida } from './piezas/Bienvenida'
import { cartaDeUri } from './piezas/Camara'
import { versionDeHuellas } from '../modules/lector'
import { File as Fichero, Paths as Sitios } from 'expo-file-system'
// Una pantalla que recibe una foto: la baja y la abre con ella.
async function conFoto(pantalla, n) { const d = new Fichero(Sitios.cache, 'p-' + n); if (d.exists) d.delete(); const f = await Fichero.downloadFileAsync('http://127.0.0.1:8899/cartas/' + n, d); nav.navigate(pantalla, { foto: f.uri }) }
// El escáner con una foto (el simulador no tiene cámara): baja la foto y cuenta qué carta dice, y en cuánto.
async function pruebaDeEscaner(n) {
  const cuenta = (t) => fetch('http://127.0.0.1:8899/anota?t=' + encodeURIComponent('ESCANER ' + n + ' ' + t))
  try { const d = new Fichero(Sitios.cache, 'p-' + n); if (d.exists) d.delete(); const f = await Fichero.downloadFileAsync('http://127.0.0.1:8899/cartas/' + n, d); const a = Date.now(); const x = await cartaDeUri(f.uri, {}); cuenta(JSON.stringify([x.carta?.id, x.segura, x.idioma, Math.round((x.fuerza || 0) * 100), (x.otras || []).map((y) => y.id), Date.now() - a + ' ms', versionDeHuellas()])) } catch (e) { cuenta('MAL ' + e?.message) }
}
`], ["const s = Linking.addEventListener('url', (e) => ir(e.url))", `const s = Linking.addEventListener('url', (e) => ir(e.url))
    setInterval(() => fetch('http://127.0.0.1:8899/ruta').then((x) => x.text()).then((u) => u && (u.startsWith('escaner:') ? pruebaDeEscaner(u.slice(8)) : u.startsWith('foto:') ? conFoto(...u.slice(5).split('|')) : u.startsWith('nav:') ? nav.navigate(u.slice(4).split('|')[0], u.includes('|') ? JSON.parse(u.slice(u.indexOf('|') + 1)) : undefined) : ir('es.pokedoc.app://' + u))).catch(() => {}), 700)`]])

// La foto de un álbum (1766), paso a paso y con lo que tarda cada uno; y la manera de antes, a la vez, para compararlas.
ed('src/base/encoger.js', [
  ["import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'\n", `import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
const cuenta = (t) => fetch('http://127.0.0.1:8899/anota?t=' + encodeURIComponent('FOTO ' + t)).catch(() => {})
async function comoAntes(uri) { const a = Date.now(); cuenta('antes: empieza'); const c = ImageManipulator.manipulate(uri); c.resize({ width: 2000 }); const i = await c.renderAsync(); cuenta('antes: dibujada ' + (Date.now() - a)); const x = await i.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 }); cuenta('antes: guardada ' + (Date.now() - a) + ' ' + x.width + 'x' + x.height) }
`],
  ['  const c = ImageManipulator.manipulate(uri, { maxWidth: lado, maxHeight: lado }), i = await c.renderAsync()\n', "  const a = Date.now(); cuenta('empieza ' + uri.slice(-20)); const mide = (n, p) => p.then((x) => cuenta(n + ' bien ' + (Date.now() - a) + ' ' + JSON.stringify(x ?? '').slice(0, 90)), (e) => cuenta(n + ' MAL ' + (Date.now() - a) + ' ' + e.message)); mide('entera', (async () => { const k = ImageManipulator.manipulate(uri); const i = await k.renderAsync(); return [i.width, i.height] })()); mide('puntito', (async () => { const i = await ImageManipulator.manipulate('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==').renderAsync(); return [i.width, i.height] })()); mide('tamano', require('react-native').Image.getSize(uri)); setTimeout(() => cuenta('a los 8 s'), 8000); const c = ImageManipulator.manipulate(uri, { maxWidth: lado, maxHeight: lado }), i = await c.renderAsync(); cuenta('dibujada ' + (Date.now() - a))\n"],
  ['  c.release?.(); i.release?.()\n', "  cuenta('guardada ' + (Date.now() - a) + ' ' + x.width + 'x' + x.height); setTimeout(() => comoAntes(uri).catch((e) => cuenta('antes: falla ' + e.message)), 300); c.release?.(); i.release?.()\n"],
])
ed('src/base/sistema.js', [["  try { return await f(...a) } finally { poner(", "  const di = (t) => fetch('http://127.0.0.1:8899/anota?t=' + encodeURIComponent('VENTANA ' + que + ' ' + t)).catch(() => {}); di('sale'); try { return await f(...a) } finally { di('acaba ' + (Date.now() - yo.en)); poner("], ["export const yaEstaAqui = () => { if (fuera.length", "export const yaEstaAqui = () => { if (fuera.length) fetch('http://127.0.0.1:8899/anota?t=TOQUE%20EN%20LA%20APP').catch(() => {}); if (fuera.length"]])
