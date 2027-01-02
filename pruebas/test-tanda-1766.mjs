// Tanda 1766: la galería, la cámara, «Compartir» y el navegador se piden SIEMPRE por base/sistema.js, que aparta las hojas
// en el iPhone mientras están. Si alguien vuelve a pedirlos a su librería, la hoja los tapa otra vez.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', A = `${RAIZ}/app-movil/src`
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? '  ok ' : '  FALLA'}   ${n}${ok ? '' : ` — ${d}`}`); if (!ok) fails++ }
const F = []; const ver = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? ver(`${d}/${f.name}`) : /\.js$/.test(f.name) && F.push(`${d}/${f.name}`) }; ver(A)
const L = F.map((f) => [path.relative(A, f), fs.readFileSync(f, 'utf8')]).filter(([f]) => f !== 'base/sistema.js')
console.log('── Nadie se salta la puerta ──')
const mal = L.filter(([, s]) => /from 'expo-(image-picker|sharing|web-browser)'|File\.pickFileAsync|import \{[^}]*\bShare\b[^}]*\} from 'react-native'/.test(s)).map(([f]) => f)
check('galería, compartir, navegador y ficheros, solo desde base/sistema.js', mal.length === 0, mal.join(', '))
const usa = L.filter(([, s]) => /\b(Share\.share|Fotos\.launch|Compartir\.shareAsync|WebBrowser\.open|launchImageLibraryAsync\(|pickFileAsync\()/.test(s))
const sin = usa.filter(([, s]) => !/from '(\.\.?\/)+(base\/)?sistema'/.test(s)).map(([f]) => f)
check(`los ${usa.length} sitios que las abren la importan`, usa.length > 20 && sin.length === 0, sin.join(', '))
const capas = L.filter(([f, s]) => /FullWindowOverlay/.test(s) && !['piezas/Capa.js', 'piezas/Escena.js'].includes(f)).map(([f]) => f)
check('nada más va por encima de todo', capas.length === 0, capas.join(', '))

console.log('── Apartarse y volver ──')
// El fichero de verdad, con las librerías de mentira: sin React ni móvil.
let os = 'ios', suelta = null, rompe = null, ahora = 1000
const src = fs.readFileSync(`${A}/base/sistema.js`, 'utf8').replace(/^import .*$/gm, '').replace(/^export (const|function)/gm, '$1')
const abrir = () => new Promise((ok, no) => { suelta = ok; rompe = no })
const M = new Function('useSyncExternalStore', 'Platform', 'Compartidor', 'Galeria', 'Hoja', 'Navegador', 'File', 'Date', `${src}\nreturn { usarFuera, yaEstaAqui, Share, Fotos, Compartir, WebBrowser, pickFileAsync }`)(
  (_o, ver) => ver(), { get OS() { return os } }, { share: abrir }, { launchImageLibraryAsync: abrir, launchCameraAsync: abrir, requestCameraPermissionsAsync: async () => 1 }, { shareAsync: abrir, getSharedPayloads: () => 7 }, { openBrowserAsync: abrir, openAuthSessionAsync: abrir }, { pickFileAsync: abrir }, { now: () => ahora })
check('sin nada abierto, las hojas están', M.usarFuera() === '')
let p = M.Fotos.launchImageLibraryAsync({}); check('con la galería, apartadas', M.usarFuera() === 'foto')
suelta({ assets: [1] }); const r = await p; check('al elegir vuelven, y la foto llega', M.usarFuera() === '' && r.assets[0] === 1)
p = M.Share.share({}).catch(() => 'mal'); rompe(new Error('x')); check('si falla, también vuelven', (await p) === 'mal' && M.usarFuera() === '')
const a = M.Compartir.shareAsync('x'), sa = suelta; const b = M.Fotos.launchCameraAsync({}), sb = suelta; sa(); await a; check('con dos a la vez, hasta la última', M.usarFuera() === 'foto'); sb(); await b; check('  y luego vuelven', M.usarFuera() === '')
M.WebBrowser.openBrowserAsync('x'); M.yaEstaAqui(); check('un toque nada más abrir no cuenta', M.usarFuera() === 'otra'); ahora += 2000; M.yaEstaAqui(); check('una que se va sin decirlo no deja las hojas perdidas', M.usarFuera() === '')
check('lo demás de la librería sigue', M.Compartir.getSharedPayloads() === 7)
os = 'android'; M.Fotos.launchImageLibraryAsync({}); check('en Android no se aparta nada: allí la galería ya va delante', M.usarFuera() === '')
const capa = fs.readFileSync(`${A}/piezas/Capa.js`, 'utf8')
check('apartada no se ve, no coge toques y sigue montada', /pointerEvents=\{aparte \? 'none'/.test(capa) && /APARTADA = \{ flex: 1, opacity: 0 \}/.test(capa) && !/aparte[^\n]*return null/.test(capa))
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
