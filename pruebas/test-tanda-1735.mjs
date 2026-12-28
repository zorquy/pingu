// 1735: en la app, lo nuevo no se queda escondido encima de la lista, el número de Comunidad no cuenta los privados,
// tocar un aviso nunca saca de la app, y en un tema largo hay flecha para bajar y para subir.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8')
let mal = 0; const ok = (n, v, x = '') => { console.log(v ? '  bien ' : '  FALLA', n, v ? '' : JSON.stringify(x)); if (!v) mal++ }
const todos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? todos(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []))
const fuentes = todos(path.join(RAIZ, 'app-movil/src'))
const sueltas = fuentes.filter((f) => /from '@shopify\/flash-list'/.test(fs.readFileSync(f, 'utf8')) && !f.endsWith('piezas/Lista.js'))
ok('toda lista sale de piezas/Lista.js', !sueltas.length, sueltas)
ok('y se queda arriba cuando llega algo nuevo', /const QUIETA = \{ disabled: true \}/.test(lee('app-movil/src/piezas/Lista.js')))
ok('la conversación sigue abriéndose por abajo', /startRenderingFromBottom: true/.test(lee('app-movil/src/pantallas/Mensajes.js')))
ok('Comunidad no lleva los mensajes privados', !/name="Comunidad"[^>]*tabBarBadge/.test(lee('app-movil/src/App.js')))
const tema = lee('app-movil/src/pantallas/Tema.js')
ok('un tema lleva la flecha', /usarFlechas\(lista\)/.test(tema) && /\{flecha\}<\/View>/.test(tema))
// Se ejecuta de verdad `abrirAviso`, con una navegación de mentira.
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'p1735-'))
fs.writeFileSync(T + '/enlaces.mjs', lee('app-movil/src/enlaces.js').replace(/import \{ Platform \}.*\n/, "const Platform = { OS: 'ios' }\n").replace(/import \* as WebBrowser.*\n/, 'const WebBrowser = { openBrowserAsync: async (u) => { globalThis.__fuera.push(u) } }\n').replace(/import \{ WEB \}.*\n/, "const WEB = 'https://pokedoc.es'\n").replaceAll("'../../js/", `'${RAIZ}/js/`))
fs.writeFileSync(T + '/abrir.mjs', lee('app-movil/src/datos/abrir-aviso.js').replace(/import \{ cliente \}.*\n/, 'const cliente = { invalidateQueries() {} }\n').replace("'../enlaces'", "'./enlaces.mjs'"))
globalThis.__fuera = []
const { modoTienda } = await import(T + '/enlaces.mjs'), { abrirAviso } = await import(T + '/abrir.mjs')
const sql = lee('supabase-esquema-actual.sql'), enlaces = new Set(['/admin/?ver=analytics', '/alta-tienda?i=1', '/editor-guia.html?id=1', '/perfil?sugerencias=1#guides', '/avisos', 'https://www.instagram.com/p/x', null])
for (const m of sql.matchAll(/insert into (?:public\.)?user_notifications[\s\S]{0,1600}?;/gi)) for (const l of m[0].matchAll(/'(\/[a-z0-9][^'\s]*)'/g)) enlaces.add(l[1] + 'x')
for (const t of [false, true]) {
  modoTienda(t, 'yo'); let van = 0; const sin = []
  for (const link of enlaces) { const antes = van; abrirAviso({ navigate: (n) => { if (n) van++ } }, { type: 'x', title: 'Título', body: 'Texto', link }); if (van !== antes + 1) sin.push(link) }
  ok(`${enlaces.size} enlaces de aviso, con una cuenta de ${t ? 'tienda' : 'persona'}: todos abren algo en la app`, !sin.length, sin)
}
ok('y ninguno abre el navegador', !globalThis.__fuera.length, globalThis.__fuera)
let dio; abrirAviso({ navigate: (n, d) => { dio = [n, d] } }, { title: 'PokeDoc esta semana', body: 'Entero', link: '/admin/?ver=analytics' })
ok('el del panel se lee entero, y su botón lleva a la web', dio[0] === 'Avisos' && dio[1].texto === 'Entero' && dio[1].fuera === '/admin/?ver=analytics' && /x\?\.fuera \? <Boton/.test(lee('app-movil/src/piezas/AvisoEntero.js')), dio)
console.log(mal ? `HAY ${mal} FALLOS` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
