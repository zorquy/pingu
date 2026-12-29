// 1690: tocar un aviso en la app lleva a lo que dice. Cada enlace que escribe la base o la web, a su pantalla.
import fs from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => fs.readFileSync(`${R}/${f}`, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const d = fs.mkdtempSync('/tmp/av-')
fs.writeFileSync(d + '/e.mjs', `import { RETOS } from '${R}/js/retos-xp.js'\nimport { retaDeLaDireccion } from '${R}/js/reta-puro.js'\nconst WEB = 'https://pokedoc.es', WebBrowser = {}\n` + lee('app-movil/src/enlaces.js').replace(/^import .*$/gm, ''))
const { modoTienda, pantallaDe, pantallaDeAviso } = await import(d + '/e.mjs')
modoTienda(false, 'ash')
const A = (link, type = '') => pantallaDeAviso({ link, type, title: 'x', body: 'y' })
const casos = [
  ['/mi-coleccion?ver=cambios#oferta-o1', 'Trato', { id: 'o1' }], ['/torneo?slug=copa', 'Torneo', { slug: 'copa' }], ['https://pokedoc.es/torneo?slug=copa#torneoMisJornadas', 'Torneo', { slug: 'copa' }], ['/torneo/copa', 'Torneo', { slug: 'copa' }],
  ['/tema/7#mensaje-9', 'Tema', { id: '7', mensaje: '9' }], ['/usuario/kanto?carta=sv1-1', 'Tienda', { username: 'kanto', carta: 'sv1-1' }], ['/tiendas/kanto#novedad-3', 'Tienda', { username: 'kanto' }], ['/usuario/misty', 'Persona', { username: 'misty' }],
  ['/perfil?ver=logros', 'Logros'], ['/perfil.html', 'Persona', { username: 'ash' }], ['/mensajes.html?c=c1', 'Conversacion', { id: 'c1' }], ['/mensajes?c=c1', 'Conversacion', { id: 'c1' }], ['/eventos/feria#evCruces', 'Evento', { slug: 'feria' }],
  ['/tu-2026?ver=1', 'TuAnio'], ['/retos', 'Aprender'], ['/guia/x', 'Guia'], ['/noticias/x', 'Guia'], ['/lanzamientos.html', 'Inicio'], ['/curso?reto=hoy', 'Aprender'], ['/curso/x', 'Curso'], ['/carta/drampa-1', 'Carta'], ['/carta?id=sv1-1', 'Carta', { id: 'sv1-1' }],
  ['/mi-coleccion', 'Colección'], ['/usuarios.html', 'Comunidad'], ['/foro', 'Comunidad'], ['/torneos.html', 'Jugar'], ['/?aviso=a1', 'Avisos', { aviso: 'a1', texto: 'y' }],
]
for (const [l, p, x = {}] of casos) { const r = A(l); ok(`${l} → ${p}`, r?.[0] === p && Object.entries(x).every(([k, v]) => r[1]?.[k] === v), r) }
const c = A('/mi-coleccion?ver=cambios#cruce-u1')
ok('un cruce abre Cruces con esa persona', c[0] === 'Colección' && c[1].parte.id === 'cambios' && c[1].parte.dentro === 'cruces' && c[1].parte.de === 'u1', c)
ok('una respuesta del foro va a su mensaje, y una reacción no se inventa', A('/tema/7', 'forum_reply')[1].mensaje === 'ultimo' && !A('/tema/7')[1].mensaje)
ok('sin enlace, o a los propios avisos, se lee entero', A(null) === null && A('/avisos') === null)
ok('lo del equipo y las altas siguen en la web', ['/admin/', '/admin/?ver=tiendas', '/creadores/unete#cuenta', '/alta-tienda?i=1', '/editor-guia.html?id=1', '/perfil?sugerencias=1#guides'].every((l) => A(l) === null))
// Con una cuenta de tienda.
ok('la tienda abre sus ofertas, su plan, un torneo y el aviso del equipo', pantallaDe('/tienda?ver=ofertas#oferta-1', true)[0] === 'Pedidos' && pantallaDe('/tienda?ver=datos#plan', true)[0] === 'DatosDeTienda' && pantallaDe('/torneo?slug=a', true)[1].slug === 'a' && pantallaDe('/?aviso=a1', true)[0] === 'Avisos')
// Todo enlace que escribe la base en un aviso está arriba: si nace uno nuevo, esto lo dice.
const sql = lee('supabase-esquema-actual.sql'), nuevos = new Set()
for (const m of sql.matchAll(/insert into (?:public\.)?user_notifications[\s\S]{0,1600}?;/gi)) for (const l of m[0].matchAll(/'(\/[a-z0-9][^'\s]*)'/g)) { const p = pantallaDe(l[1] + 'x') || pantallaDe(l[1]) || pantallaDe(l[1] + 'x', true); if (!p && !/^\/creadores\/unete/.test(l[1]) && !/^\/admin/.test(l[1])) nuevos.add(l[1]) }
ok('cada enlace de aviso de la base tiene su pantalla', !nuevos.size, [...nuevos])
const cuenta = lee('app-movil/src/pantallas/Avisos.js'), movil = lee('app-movil/src/datos/avisos-movil.js'), app = lee('app-movil/src/App.js')
ok('la campana y el aviso del móvil abren por el mismo sitio', /abrirAviso\(navigation, x\)/.test(cuenta) && /irAlAviso/.test(app) && /AvisosDelMovil ir=\{irAlAviso\}/.test(app) && /created_at: x\.fecha/.test(movil))
fs.rmSync(d, { recursive: true })
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
