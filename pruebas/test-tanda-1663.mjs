// 1663 (APK 3): mazos, crear torneo, editar el perfil y que ningún botón de la app esté de adorno.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const F = []; const ver = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? ver(d + f.name + '/') : F.push(d + f.name) }; ver(A)
const vacios = F.filter((f) => /onPress=\{\(\) => \{\}\}|onPress=\{null\}/.test(lee(f)))
ok('ningún botón sin nada detrás', !vacios.length, vacios.join())
const sin = []; for (const f of F) for (const m of lee(f).matchAll(/<Boton (?:[^<>]|=>)*?\/>/g)) if (!/onPress/.test(m[0])) sin.push(`${f.slice(A.length)}: ${m[0].slice(0, 60)}`)
ok('todo <Boton> hace algo', !sin.length, sin.join(' | '))
// El torneo que crea la app cumple lo que pide la base.
const c = lee(A + 'pantallas/CrearTorneo.js'), sql = lee(R + '/supabase-esquema-actual.sql'), tabla = /CREATE TABLE public\.tournaments \(([\s\S]*?)\n\);/.exec(sql)[1]
const fila = /const fila = \{([\s\S]*?)\n/.exec(c)[1], cols = [...new Set([...fila.matchAll(/(?:^|[{,]\s*)([a-z_]+):/g)].map((m) => m[1]).concat('slug'))].filter((x) => !['amp', 'lt', 'gt', 'length'].includes(x))
ok(`las ${cols.length} columnas del torneo existen`, cols.length > 15 && cols.every((x) => new RegExp(`^\\s+${x} `, 'm').test(tabla)), cols.filter((x) => !new RegExp(`^\\s+${x} `, 'm').test(tabla)).join())
const r = (n) => (!n ? 5 : Math.max(3, Math.ceil(Math.log2(n))))
ok('las rondas que propone', /Math\.max\(3, Math\.ceil\(Math\.log2\(n\)\)\)/.test(c) && r(8) === 3 && r(16) === 4 && r(33) === 6)
ok('los cortes y formatos son de los que deja la base', [...c.matchAll(/\[\[0, 'Sin final'\](.*?)\]\} v=\{f\.corte\}/g)].length === 1 && !/format: 'casual'/.test(c))
const e = lee(A + 'pantallas/EditarPerfil.js'), up = /CREATE TABLE public\.user_profiles \(([\s\S]*?)\n\);/.exec(sql)[1]
ok('lo que guarda el perfil existe', ['display_name', 'bio', 'banner_color', 'avatar_url', 'banner_url'].every((x) => e.includes(x) && up.includes(x)))
ok('las fotos van donde las guarda la web', /from\('avatars'\)/.test(lee(A + 'piezas/foto.js')))
const m = lee(A + 'pantallas/Mazo.js')
ok('un mazo vacío no se crea y al salir se guarda', /!E\.length && !id\.current/.test(m) && /beforeRemove/.test(m))
const usados = [...m.matchAll(/import \{([^}]*)\} from '[^']*constructor\/(\w+)\.js'/g)]
ok('las reglas del mazo son las de la web', usados.length === 2 && usados.every(([, n, f]) => { const s = lee(`${R}/js/constructor/${f}.js`); return n.split(',').every((x) => new RegExp(`export (async )?(function|const) ${x.trim()}\\b|export \\{[^}]*\\b${x.trim()}\\b`).test(s)) }))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
