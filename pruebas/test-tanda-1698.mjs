// Tanda 1698 — Lo que pagaste y tus notas, solo para ti, contra PostgreSQL con el esquema de hoy.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1698'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: r.stderr } }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (!q('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
// El esquema de ANTES: sin lo de esta tanda, aunque el fichero generado ya lo traiga.
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage to anon, authenticated; drop table if exists public.user_collection_privado cascade; drop trigger if exists user_collection_z_privado on public.user_collection;')
const ANE = '00000000-0000-0000-0000-0000000000a1', BEA = '00000000-0000-0000-0000-0000000000b2', L = (n) => `00000000-0000-4000-8000-00000000000${n}`
f(`insert into auth.users (id, email) values ('${ANE}', 'a@x.es'), ('${BEA}', 'b@x.es') on conflict do nothing;
insert into user_profiles (id, username) values ('${ANE}', 'ane'), ('${BEA}', 'bea') on conflict do nothing;
update user_profiles set coleccion_publica = true;`)
const m = f(`insert into user_collection (id, user_id, card_id, precio_compra, notas, valor_manual, updated_at) values ('${L(1)}', '${ANE}', 'sv08-1', 12.5, 'De la feria', 20, '2026-01-01'), ('${L(2)}', '${ANE}', 'sv08-2', null, null, null, '2026-01-01');`)
check('hay dos cartas de antes', m.status === 0, m.stderr)
const texto = readFileSync(`${RAIZ}/supabase-migration-1698-lo-que-pagaste.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
const como = (u, sql) => { const r = f(`set role ${u ? 'authenticated' : 'anon'};${u ? ` set prueba.uid = '${u}';` : ''} \\pset format unaligned\n\\pset tuples_only on\n${sql}`); return r.status ? `ERROR ${r.stderr}` : r.stdout.split('\n').filter((x) => x && !/^(Output|Tuples)/.test(x)).join('|') }
const TODO = `select c.id, c.precio_compra, c.notas, p.precio_compra, p.notas from user_collection c left join user_collection_privado p on p.linea_id = c.id where c.id = '${L(1)}'`
check('lo que había se ha mudado y la línea no parece tocada', q(`select count(*) from user_collection where precio_compra is not null or notas is not null`).out === '0' && q(`select updated_at::date from user_collection where id = '${L(1)}'`).out === '2026-01-01')
check('Ane lo ve', como(ANE, TODO).endsWith('||12.50|De la feria'), como(ANE, TODO))
check('Bea ve la carta, no lo que costó', como(BEA, TODO) === `${L(1)}||||`, como(BEA, TODO))
check('sin cuenta, igual (y sin error)', como(null, TODO) === `${L(1)}||||`, como(null, TODO))
console.log('── Una app de antes ──')
como(ANE, `update user_collection set estado = 'EX', precio_compra = null, notas = null where id = '${L(1)}'`)
check('guarda otra cosa con el precio vacío y no lo borra', como(ANE, TODO).endsWith('||12.50|De la feria'))
como(ANE, `update user_collection set precio_compra = 15 where id = '${L(1)}'`)
check('pone otro precio y va a su sitio, con su nota', como(ANE, TODO).endsWith('||15.00|De la feria'), como(ANE, TODO))
const n = como(ANE, `insert into user_collection (id, user_id, card_id, precio_compra) values ('${L(3)}', '${ANE}', 'sv08-3', 7) returning precio_compra is null`)
check('añade una con precio', n === 't' && como(ANE, `select precio_compra from user_collection_privado where linea_id = '${L(3)}'`) === '7.00', n)
console.log('── Lo nuevo y lo que no se puede ──')
como(ANE, `update user_collection_privado set notas = null where linea_id = '${L(1)}'`)
check('vaciar una nota, en su tabla', como(ANE, TODO).endsWith('||15.00|'))
como(BEA, `update user_collection_privado set precio_compra = 1 where linea_id = '${L(1)}'`)
como(BEA, `insert into user_collection (id, user_id, card_id, precio_compra) values ('${L(1)}', '${BEA}', 'sv08-1', 1) on conflict (id) do nothing`)
como(BEA, `insert into user_collection (id, user_id, card_id, precio_compra) values ('${L(2)}', '${BEA}', 'sv08-2', 1) on conflict (id) do nothing`)
check('Bea no toca lo de Ane, ni colándose con su id', como(ANE, TODO).endsWith('||15.00|') && q(`select count(*) from user_collection_privado where user_id = '${BEA}'`).out === '0')
check('ni inserta en la tabla a mano', /permission denied/.test(como(ANE, `insert into user_collection_privado (linea_id, user_id) values ('${L(2)}', '${ANE}')`)))
como(ANE, `delete from user_collection where id = '${L(1)}'`)
check('al borrar la carta se va', q(`select count(*) from user_collection_privado where linea_id = '${L(1)}'`).out === '0')

console.log('── Los clientes ──')
const lee = (p) => readFileSync(`${RAIZ}/${p}`, 'utf8'), D = lee('js/mi-coleccion/datos.js')
check('nadie pide las columnas viejas de la línea', !/COLUMNAS_BASE = '[^']*valor_manual,precio_compra/.test(D) && /privado:user_collection_privado\(precio_compra,notas\)/.test(D))
check('la app añade por la misma puerta', /D\.crearLinea\(/.test(lee('app-movil/src/datos/coleccion.js')))
// La web de hoy con la base de ayer: el primer intento se rechaza entero y se repite como antes, una vez.
const prueba = new Function(`${D.slice(D.indexOf('const COLUMNAS_BASE'), D.indexOf('export let COLUMNAS_LINEA')).replace('let hayCambio', 'var hayCambio')} let COLUMNAS_LINEA = COLUMNAS_BASE; ${D.slice(D.indexOf("const PRIVADAS ="), D.indexOf('function conLoPrivado'))}; return conLineas`)()
const pedidas = []; const pide = async (c) => { pedidas.push(c); return /privado:/.test(c) ? { error: { code: 'PGRST200', message: "Could not find a relationship between 'user_collection' and 'user_collection_privado'" } } : { data: 'ok' } }
check('sin la SQL, lee como antes, también dos a la vez', (await Promise.all([prueba(pide), prueba(pide)])).every((r) => r.data === 'ok') && (await prueba(pide)).data === 'ok' && pedidas.length === 5 && /updated_at,precio_compra,notas$/.test(pedidas[4]), pedidas.join(' || '))
check('otro fallo no se repite', (await prueba(async () => ({ error: { code: '42501', message: 'x' } }))).error.code === '42501')
const junta = new Function(`${D.slice(D.indexOf("const PRIVADAS ="), D.indexOf('export async function crearLinea'))}; return { conLoPrivado, reciente }`)()
const j = (o) => JSON.stringify(o)
check('lo privado vuelve a su sitio en la línea', j(junta.conLoPrivado({ id: 1, privado: { precio_compra: 5, notas: 'x' } })) === '{"id":1,"precio_compra":5,"notas":"x"}')
check('de otra persona, vacío; y una línea sin pedirlo, como estaba', j(junta.conLoPrivado({ id: 1, privado: null })) === '{"id":1,"precio_compra":null,"notas":null}' && j(junta.conLoPrivado({ id: 1 })) === '{"id":1}')
check('tras guardar manda lo enviado, también si se ha vaciado', j(junta.reciente({ id: 1, privado: { precio_compra: 5, notas: 'x' } }, { precio_compra: 8, notas: null })) === '{"id":1,"precio_compra":8,"notas":null}')
const AJ = JSON.parse(lee('app-movil/app.json')).expo
check('la copia de Android no se lleva tus mensajes guardados', AJ.android.allowBackup === false)
check('sin cámara también se puede instalar', /hardware\.camera" android:required="false"/.test(lee('app-movil/modules/casa/android/src/main/AndroidManifest.xml')))
const C = lee('app-movil/src/pantallas/Cuenta.js')
check('al entrar se aceptan las normas, y se dice que no es oficial', /Al entrar aceptas las/.test(C) && /No es una app oficial/.test(C) && !/beta/i.test(lee('terminos.html')))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
