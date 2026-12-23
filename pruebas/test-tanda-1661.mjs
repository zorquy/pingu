// 1661: la app nativa (app-movil/). Sin página web dentro, sin rutas ni iconos que no existan.
import fs from 'fs'
import path from 'path'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const F = []
const ver = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? ver(d + '/' + f.name) : /\.js$/.test(f.name) && F.push(d + '/' + f.name) }
ver(A + '/src')
const T = Object.fromEntries(F.map((f) => [f.slice(A.length + 5), fs.readFileSync(f, 'utf8')])), todo = Object.values(T).join('\n')
const pk = JSON.parse(fs.readFileSync(A + '/package.json', 'utf8'))
ok('no hay ningún WebView: ni en el código ni en las dependencias', !/react-native-webview|<WebView/.test(todo) && !Object.keys(pk.dependencies).some((d) => /webview|capacitor|cordova/.test(d)))
const app = T['App.js'], pant = new Set([...app.matchAll(/Screen name="([^"]+)"/g)].map((m) => m[1]).concat([...app.matchAll(/\{\[([^\]]+)\]\.map\(\(n\) => <Pila\.Screen/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().slice(1, -1)))))
const van = new Set([...todo.matchAll(/(?:navigat(?:e|ion\.replace))\('([^']+)'/g)].map((m) => m[1]))
ok('toda pantalla a la que se va existe', [...van].every((x) => pant.has(x)), [...van].filter((x) => !pant.has(x)).join())
ok('cada pantalla registrada se usa desde algún sitio', [...pant].filter((x) => !['Secciones'].includes(x)).every((x) => van.has(x) || todo.includes(`'${x}'`) || new RegExp(`\\['${x}'`).test(T['enlaces.js'])), [...pant].filter((x) => !van.has(x)).join())
const { icons } = await import(R + '/js/icons.js')
const propios = new Set([...T['piezas/Icono.js'].matchAll(/(\w+): S\(/g)].map((m) => m[1]))
const usados = new Set([...todo.matchAll(/icono(?:=|: )['"](\w+)['"]/g), ...todo.matchAll(/<Icono nombre="(\w+)"/g)].map((m) => m[1]))
ok('todos los iconos existen', [...usados].every((i) => icons[i] || propios.has(i)), [...usados].filter((i) => !icons[i] && !propios.has(i)).join())
ok('no hay claves secretas', !/service_role|sb_secret|BEGIN (RSA|PRIVATE)/i.test(todo))
// Los enlaces de la web abren su pantalla.
const tmp = fs.mkdtempSync('/tmp/enl-')
fs.writeFileSync(tmp + '/e.mjs', T['enlaces.js'].replace(/^import .*$/gm, '').replace(/^/, `import { RETOS } from '${process.env.PD_RAIZ || '/home/user/pingu'}/js/retos-xp.js'\nimport { retaDeLaDireccion } from '${process.env.PD_RAIZ || '/home/user/pingu'}/js/reta-puro.js'\nconst WebBrowser = {}, WEB = 'https://pokedoc.es'\n`))
const { pantallaDe, destino } = await import(tmp + '/e.mjs')
ok('un enlace a una sección la abre desde cualquier pantalla', destino(['Comunidad', { a: 1 }])[0] === 'Secciones' && destino(['Comunidad', { a: 1 }])[1].screen === 'Comunidad' && destino(['Guia', {}])[0] === 'Guia')
ok('el dibujo de lo animado no compite con el de las pantallas', pk.reanimated?.staticFeatureFlags?.ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS === true)
const casos = [['/guia/a-b', 'Guia'], ['https://pokedoc.es/noticias/x', 'Guia'], ['/noticias', 'Inicio'], ['/tema?id=abc', 'Tema'], ['/foro/ayuda', 'Sala'], ['/foro', 'Comunidad'], ['/usuario/ash', 'Persona'], ['/carta/drampa-2024sv-15', 'Carta'], ['/cartas?set=sv3', 'Expansion'], ['/eventos/tradeitto', 'Evento'], ['/torneo/copa', 'Torneo'], ['/avisos', 'Avisos'], ['/mensajes', 'Mensajes'], ['/retos', 'Aprender']]
for (const [u, p] of casos) ok(`${u} → ${p}`, pantallaDe(u)?.[0] === p, JSON.stringify(pantallaDe(u)))
ok('una web de fuera no se abre dentro', pantallaDe('https://ejemplo.com/guia/x') === null && pantallaDe('https://pokedoc.es.malo.com/foro') === null)
// El texto de las guías y el foro, a bloques.
fs.writeFileSync(tmp + '/h.mjs', T['base/html.js'])
const H = await import(tmp + '/h.mjs')
const B = H.bloquesDe(H.leerHtml('<h2>Uno</h2><p>Hola <b>tú</b> &amp; yo<br>dos</p><ul><li>a</li><li>b</li></ul><script>alert(1)</script><p onclick="x()">fin</p>'))
ok('las guías se parten en bloques', B[0].t === 'h2' && B[1].t === 'p' && B[2].t === 'ul', JSON.stringify(B).slice(0, 200))
ok('un <script> no llega a la pantalla', !JSON.stringify(B).includes('alert(1)') , JSON.stringify(B).slice(0, 400))
ok('textoPlano quita etiquetas y entidades', H.textoPlano('<p>a &amp; <b>b</b></p>') === 'a & b', H.textoPlano('<p>a &amp; <b>b</b></p>'))
// Lo que los módulos de la web piden a lo que aquí es un puente, el puente lo da.
const P = { 'supabase.js': 'base/supabase.js', 'app.js': 'puentes/app.js', ...Object.fromEntries(['toast.js', 'hoja.js', 'error-log.js', 'notifications.js'].map((x) => [x, 'puentes/nada.js'])) }
const da = (f) => new Set([...T[f].matchAll(/export (?:async )?(?:const|function) (\w+)/g)].map((m) => m[1]).concat([...T[f].matchAll(/export \{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' as ').pop()))))
const vistos = new Set(), faltan = new Set()
const RE = /(?:import|export)\s*(?:\w+\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"](\.[^'"]+)['"]/g
const ir = (f) => { if (vistos.has(f) || !fs.existsSync(f)) return; if (fs.statSync(f).isDirectory()) f += '/index.js'; vistos.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(RE)) { const t = path.resolve(path.dirname(f), m[2]), rel = path.relative(R + '/js', t); if (P[rel]) { for (const n of (m[1] || '').split(',').map((x) => x.replace(/\/\/.*/g, '').trim().split(' as ')[0].trim()).filter(Boolean)) if (!da(P[rel]).has(n)) faltan.add(`${rel}:${n}`) } else ir(t) } }
F.forEach(ir)
ok(`los puentes dan todo lo que se les pide (${[...vistos].filter((x) => x.includes('/pingu/js/')).length} módulos de la web)`, !faltan.size, [...faltan].join())
ok('internos.js no sirve app-movil', /app-movil/.test(fs.readFileSync(R + '/netlify/edge-functions/internos.js', 'utf8')))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
