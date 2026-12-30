// 1751 — Las valoraciones en las apps: están en todos sus sitios, con la misma lógica que la web, y sin su SQL no pintan nada.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => fs.readFileSync(`${R}/app-movil/src/${f}`, 'utf8')
let mal = 0; const ok = (x, t) => { if (!x) mal++; console.log(x ? '  ok' : '  MAL', t) }
const V = lee('piezas/Valoraciones.js'), sql = fs.readFileSync(`${R}/supabase-migration-1750-valoraciones.sql`, 'utf8')
for (const f of [...new Set([...V.matchAll(/rpc\('(\w+)'/g)].map((m) => m[1]).concat('tienda_oferta_no_llega'))]) ok(new RegExp(`function public\\.${f}\\(`, 'i').test(sql) || new RegExp(`function ${f}\\(`, 'i').test(sql), `la base tiene ${f}`)
ok(/valoraciones-puro\.js/.test(V) && !/Envío rápido/.test(V), 'los motivos y los textos son los de la web, no una copia')
ok(/if \(!e \|\| \(!e\.mia && !e\.puede\)\) return null/.test(V) && (V.match(/if \(!n\) return null/g) || []).length === 2, 'sin estado o sin nota no se pinta nada')
ok(/<Valorar que="oferta"/.test(lee('piezas/ComprarEnTienda.js')) && /puedeNoLlega\(o\)/.test(lee('piezas/ComprarEnTienda.js')), 'en la compra: valorar y «No me ha llegado»')
ok(/<Valorar id=\{o\.confirmacion\}/.test(lee('pantallas/Trato.js')), 'en el trato entre personas')
ok(/<HojaDeValorar/.test(lee('pantallas/Persona.js')) && /<Opiniones/.test(lee('pantallas/Persona.js')), 'en el perfil: valorar y las opiniones')
ok(/<FilaDeNota/.test(lee('pantallas/Tienda.js')) && /<Pastilla/.test(lee('pantallas/Tiendas.js')) && /<HojaDeOpiniones propia/.test(lee('tienda/TuTienda.js')), 'la nota en la tienda, en la lista y en «Tu tienda»')
ok((lee('enlaces.js').match(/opiniones: true/g) || []).length === 2, 'el aviso abre las opiniones de la tienda y de la persona')
ok(!/valorarCambio/.test(lee('pantallas/Persona.js') + lee('pantallas/Trato.js')), 'nadie usa ya la valoración de antes')
const P = await import(`${R}/js/valoraciones-puro.js`)
for (const n of V.match(/import \{ ([^}]+) \} from '\.\.\/\.\.\/\.\.\/js\/valoraciones-puro\.js'/)[1].split(', ')) ok(n in P, `valoraciones-puro exporta ${n}`)
const I = fs.readFileSync(`${R}/js/icons.js`, 'utf8'); for (const [k, [i]] of [...Object.entries(P.MOTIVOS), ...Object.entries(P.TIPO_DE_TRATO)]) if (!new RegExp(`\\b${i}:`).test(I)) ok(false, `icono ${i} de ${k}`)
console.log(mal ? `${mal} MAL` : 'Todo bien'); process.exit(mal ? 1 : 0)
