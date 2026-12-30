// Tanda 1750 — Valorar a las tiendas y a las personas, contra PostgreSQL. La tienda: solo quien compró y ya la tiene (o a los 14
// días sin llegarle), con nombre, al momento. Las personas: nada se ve hasta que valoran las dos o pasan 14 días, y sin nombre.
// Lo de antes sigue contando sin sus notas; la app vieja sigue valorando; reportar a una persona ya entra.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 400) : ''}`)
}
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q']
const BD = 'prueba1750'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
function sentencias(texto) {
  const sin = texto.replace(/^\s*--[^\n]*$/gm, '')
  const out = []
  let actual = '', dolar = null, comilla = false
  for (let i = 0; i < sin.length; i++) {
    const c = sin[i]
    if (!comilla && c === '$') {
      const m = sin.slice(i).match(/^\$[A-Za-z_]*\$/)
      if (m) { if (dolar === null) dolar = m[0]; else if (dolar === m[0]) dolar = null; actual += m[0]; i += m[0].length - 1; continue }
    }
    if (dolar === null && c === "'") comilla = !comilla
    actual += c
    if (c === ';' && dolar === null && !comilla) { if (actual.trim() !== ';') out.push(actual.trim()); actual = '' }
  }
  if (actual.trim()) out.push(actual.trim())
  return out
}

console.log('── La migración ──')
const hay = q('select 1', 'postgres')
check('hay un PostgreSQL en /var/tmp:5433', hay.ok, hay.err)
if (!hay.ok) process.exit(1)
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role service_role; exception when duplicate_object then null; end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now(), email_confirmed_at timestamptz, last_sign_in_at timestamptz);
create table if not exists auth.identities (user_id uuid); create table if not exists auth.sessions (user_id uuid); create table if not exists auth.mfa_factors (user_id uuid, status text, factor_type text);
create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create or replace function auth.role() returns text language sql stable as $f$ select 'authenticated' $f$;
create or replace function auth.jwt() returns jsonb language sql stable as $f$ select '{}'::jsonb $f$;
create or replace function auth.email() returns text language sql stable as $f$ select null::text $f$;
grant usage on schema auth to anon, authenticated;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table if not exists storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create or replace function storage.foldername(name text) returns text[] language sql as $f$ select string_to_array(name, '/') $f$;`)
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage to anon, authenticated;')
const [T, O, ANE, BEA, CAI, ADM] = ['b1', 'b2', 'c1', 'c2', 'c3', 'c4'].map((x) => `00000000-0000-0000-0000-0000000000${x}`)
const OF = (n) => `00000000-0000-0000-0000-0000000d00${String(n).padStart(2, '0')}`
const TR = (n) => `00000000-0000-0000-0000-0000000e00${String(n).padStart(2, '0')}`
const d = f(`insert into auth.users (id) values ('${T}'), ('${O}'), ('${ANE}'), ('${BEA}'), ('${CAI}'), ('${ADM}') on conflict do nothing;
insert into user_profiles (id, username, display_name) values ('${T}', 'kanto', 'Kanto Cards'), ('${O}', 'isla', 'Isla Canela'), ('${ANE}', 'ane', 'Ane'), ('${BEA}', 'bea', 'Bea'), ('${CAI}', 'cai', 'Cai'), ('${ADM}', 'adm', 'Adm') on conflict (id) do update set username = excluded.username, display_name = excluded.display_name;
set session_replication_role = replica;
update user_profiles set tipo = 'tienda' where id in ('${T}', '${O}'); update user_profiles set is_admin = true where id = '${ADM}';
insert into tiendas (user_id, precio_visible) values ('${T}', true), ('${O}', true) on conflict (user_id) do nothing; update tiendas set de_pruebas = true where user_id = '${O}';
insert into trade_confirmations (id, user_a, user_b, hecho_a_at, hecho_b_at, valoracion_a, nota_a, valoracion_b, created_at) values
 ('${TR(1)}', '${ANE}', '${BEA}', now() - interval '60 days', now() - interval '60 days', 'problema', 'esto era solo para el equipo', 'bien', now() - interval '60 days'),
 ('${TR(2)}', '${ANE}', '${CAI}', now() - interval '50 days', now() - interval '50 days', 'bien', null, null, now() - interval '50 days');`)
check('los datos de antes entran', d.status === 0, d.stderr)
const texto = readFileSync(`${RAIZ}/supabase-migration-1750-valoraciones.sql`, 'utf8')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(texto)) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('entra sentencia a sentencia, y otra vez encima', !mal, mal)
check('sin tablas temporales', !/create\s+temp/i.test(texto))


const como = (u) => `set prueba.uid = '${u}'; set role authenticated;`
const anon = `set prueba.uid = ''; set role anon;`
const js = (u, sql) => { const x = q(`${u} select ${sql}`); if (!x.ok) return { error: x.err }; try { return JSON.parse(x.out || 'null') } catch { return { error: x.out } } }
const n = (sql) => Number(q(sql).out)
const avisos = (u, tipo) => q(`select title || '|' || coalesce(body, '') || '|' || link from user_notifications where recipient_id = '${u}' and type = '${tipo}' order by created_at desc, id limit 1`).out
const cuantos = (u, tipo) => n(`select count(*) from user_notifications where recipient_id = '${u}' and type = '${tipo}'`)
const compra = (i, { quien = ANE, tienda = T, recibida = 'now()', mandada = "now() - interval '1 day'", estado = 'hecha', envio = 'correo' } = {}) => f(`insert into tienda_ofertas (id, tienda_id, comprador_id, precio, estado, envio, pago, recibida_at, pasos, updated_at) values ('${OF(i)}', '${tienda}', '${quien}', 6, '${estado}', '${envio}', 'bizum', ${recibida}, jsonb_build_array(jsonb_build_object('quien','tienda','que','enviada','at', ${mandada})), now())`)
const trato = (i, a, b, hace = '1 hour') => f(`insert into trade_confirmations (id, user_a, user_b, hecho_a_at, hecho_b_at, created_at) values ('${TR(i)}', '${a}', '${b}', now() - interval '${hace}', now() - interval '${hace}', now() - interval '${hace}')`)
const val = (u, que, id, valor, motivos = [], texto = null) => js(como(u), `valorar(${que === 'tienda' ? 'p_oferta' : 'p_trato'} => '${id}', p_valor => '${valor}', p_motivos => array[${motivos.map((m) => `'${m}'`)}]::text[], p_texto => ${texto === null ? 'null' : `'${texto}'`})`)
const est = (u, id) => js(como(u), `valoraciones_estado(array['${id}']::uuid[])`)?.[id]
const de = (u, quien = anon) => js(quien, `valoraciones_de('${u}')`)

console.log('── Lo de antes ──')
check('entran las tres que había, una vez', n('select count(*) from valoraciones') === 3)
check('la nota de antes no se copia', n("select count(*) from valoraciones where texto is not null or texto_privado is not null") === 0)
check('la reputación de Bea sigue diciendo un problema', q(`select problemas from reputacion_de('${BEA}')`).out === '1')
check('y sale en su lista sin texto y sin nombre', de(BEA)?.lista?.length === 1 && de(BEA).lista[0].texto === null && de(BEA).lista[0].quien === null)
check('no reciben recordatorio', q('select valoraciones_al_dia()').ok && cuantos(CAI, 'valorar') === 0)
const pones = val(CAI, 'trato', TR(2), 'bien', ['trato'])
check('quien no había valorado puede hacerlo ahora, y se ve ya', pones?.mia?.visible === true, JSON.stringify(pones))

console.log('── A una tienda ──')
compra(1, { recibida: 'null' })
check('sin recibirla no se puede', /confirmes que te ha llegado/.test(val(ANE, 'tienda', OF(1), 'bien').error || ''))
check('y el estado lo dice', est(ANE, OF(1))?.puede === false)
f(`update tienda_ofertas set recibida_at = now() where id = '${OF(1)}'`)
check('recibida, se puede', est(ANE, OF(1))?.puede === true && est(ANE, OF(1)).a_quien === 'tienda')
check('otra persona no', /no es tuya/.test(val(BEA, 'tienda', OF(1), 'bien').error || ''))
check('la tienda a sí misma, tampoco', /no es tuya/.test(val(T, 'tienda', OF(1), 'bien').error || ''))
check('sin cuenta, tampoco', Boolean(js(anon, `valorar(p_oferta => '${OF(1)}', p_valor => 'bien')`).error))
const v1 = val(ANE, 'tienda', OF(1), 'bien', ['rapido', 'protegida', 'rapido', 'tardo', 'inventado'], '  Llegó en dos días.  ')
check('solo valen los motivos que pegan, sin repetir', JSON.stringify([...(v1?.mia?.motivos || [])].sort()) === '["protegida","rapido"]', JSON.stringify(v1))
const p1 = de(T)
check('se ve al momento, con nombre, sin cuenta', p1?.tienda === true && p1.total === 1 && p1.bien === 1 && p1.lista[0].quien.nombre === 'Ane' && p1.lista[0].texto === 'Llegó en dos días.', JSON.stringify(p1))
check('con los motivos contados', p1?.motivos?.rapido === 1 && p1.motivos.protegida === 1)
check('a la tienda le llega un aviso que abre su página', /^Ane ha valorado su compra: todo bien\|Llegó en dos días\.\|\/tiendas\/kanto\?opiniones=1$/.test(avisos(T, 'valoracion')), avisos(T, 'valoracion'))
val(ANE, 'tienda', OF(1), 'problema', ['tardo'], 'Al final tardó.')
check('se puede cambiar, y no avisa dos veces', de(T)?.bien === 0 && de(T).total === 1 && cuantos(T, 'valoracion') === 1)
f(`update valoraciones set created_at = now() - interval '31 days' where oferta_id = '${OF(1)}'`)
check('a los 30 días ya no', /ya no se puede cambiar/.test(val(ANE, 'tienda', OF(1), 'bien').error || '') && est(ANE, OF(1))?.puede === false)
const notas = q(`${anon} select total || ',' || bien from valoraciones_notas(array['${T}', '${O}']::uuid[])`).out
check('la lista de tiendas coge solo las cifras', notas === '1,0', notas)
compra(2, { quien: BEA, tienda: O })
val(BEA, 'tienda', OF(2), 'bien')
check('una tienda de pruebas no enseña las suyas', de(O) === null && q(`${anon} select count(*) from valoraciones_notas(array['${O}']::uuid[])`).out === '0')

console.log('── Contestar, reportar y quitar ──')
const idv = q(`select id from valoraciones where oferta_id = '${OF(1)}'`).out
check('otra persona no contesta', Boolean(q(`${como(BEA)} select valoracion_responder('${idv}', 'hola')`).err))
check('la tienda contesta', q(`${como(T)} select valoracion_responder('${idv}', 'Perdona, fue Correos.')`).ok && de(T).lista[0].respuesta === 'Perdona, fue Correos.')
check('una vez', /Ya le habías contestado/.test(q(`${como(T)} select valoracion_responder('${idv}', 'otra')`).err))
check('y se le dice a quien opinó', /^Kanto Cards ha contestado a tu opinión\|Perdona, fue Correos\.\|\/tiendas\/kanto/.test(avisos(ANE, 'valoracion')))
f('alter table user_profiles disable trigger user; grant insert on content_reports to authenticated;')
const rep = q(`${como(T)} insert into content_reports (reporter_id, content_type, content_id, reason) values ('${T}', 'valoracion', '${idv}', 'Es falsa')`)
check('la tienda la reporta', rep.ok, rep.err)
const rp = q(`${como(ANE)} insert into content_reports (reporter_id, content_type, content_id, reason) values ('${ANE}', 'user', '${BEA}', 'Insulta')`)
check('y reportar a una persona ya entra', rp.ok, rp.err)
check('quien no es del equipo no la quita', /Solo el equipo/.test(q(`${como(T)} select valoracion_ocultar('${idv}')`).err))
f("create or replace function public.is_admin() returns boolean language sql stable security definer set search_path to 'public' as $f$ select coalesce((select is_admin from user_profiles where id = auth.uid()), false) $f$;")
check('el equipo la quita', q(`${como(ADM)} select valoracion_ocultar('${idv}')`).ok && de(T).total === 0)
check('el reporte queda revisado', q(`select status from content_reports where content_id = '${idv}'`).out === 'reviewed')
check('y se le dice a quien la escribió', /^Hemos quitado tu opinión sobre Kanto Cards/.test(avisos(ANE, 'valoracion')), avisos(ANE, 'valoracion'))
check('no la puede volver a escribir', /ya no se puede cambiar/.test(val(ANE, 'tienda', OF(1), 'bien').error || ''))
q(`${como(ADM)} select valoracion_ocultar('${idv}', false)`)
check('y se puede devolver', de(T).total === 1)

console.log('── No me ha llegado ──')
compra(3, { recibida: 'null', mandada: "now() - interval '13 days'" })
check('antes de 14 días, no', /Espera a que pasen 14 días/.test(js(como(ANE), `tienda_oferta_no_llega('${OF(3)}')`).error || ''))
f(`update tienda_ofertas set pasos = jsonb_build_array(jsonb_build_object('que', 'enviada', 'at', now() - interval '15 days')) where id = '${OF(3)}'`)
const nl = js(como(ANE), `tienda_oferta_no_llega('${OF(3)}')`)
check('a los 14, se le dice a la tienda', Boolean(nl?.no_llega_at) && /^Una compra no ha llegado/.test(avisos(T, 'tienda_oferta')), JSON.stringify(nl))
js(como(ANE), `tienda_oferta_no_llega('${OF(3)}')`)
check('dos toques, un aviso', cuantos(T, 'tienda_oferta') === 1)
check('y ya se puede valorar', val(ANE, 'tienda', OF(3), 'problema', ['no_llego'])?.mia?.motivos?.[0] === 'no_llego')
check('si luego llega, se confirma igual', Boolean(js(como(ANE), `tienda_oferta_recibida('${OF(3)}', false)`)?.recibida_at))

console.log('── Entre personas ──')
trato(3, ANE, BEA)
const a3 = val(ANE, 'trato', TR(3), 'problema', ['tardo'], 'Tardó un mes.')
check('la primera se guarda pero no se ve', a3?.mia?.visible === false && a3.puede === true && de(BEA).total === 1, JSON.stringify(a3))
check('Bea no puede saber qué ha dicho', !JSON.stringify([est(BEA, TR(3)), q(`${como(BEA)} select * from trade_confirmations where id = '${TR(3)}'`).out, q(`${como(BEA)} select * from valoraciones`).out, js(como(BEA), `(select to_jsonb(r) from reputacion_de('${BEA}') r)`)]).includes('Tardó') && q(`select problemas from reputacion_de('${BEA}')`).out === '1')
check('solo que ya ha valorado', est(BEA, TR(3))?.el_otro_ya === true && est(BEA, TR(3)).puede === true)
check('y no se le avisa todavía', cuantos(BEA, 'valoracion') === 0)
val(ANE, 'trato', TR(3), 'bien', ['trato'], 'Mejor así.')
check('mientras no se ve, se puede cambiar', q(`select valor from valoraciones where confirmacion_id = '${TR(3)}'`).out === 'bien')
val(BEA, 'trato', TR(3), 'bien', ['rapido', 'como_decia'], 'Muy maja.')
check('con las dos, se ven las dos', de(BEA).total === 2 && de(ANE).lista.some((x) => x.texto === 'Muy maja.' && x.quien === null && x.tipo === 'cambio'), JSON.stringify(de(ANE)))
check('a quien esperaba se le avisa', /^Bea también ha valorado vuestro trato\|.*\|\/usuario\/ane\?opiniones=1$/.test(avisos(ANE, 'valoracion')), avisos(ANE, 'valoracion'))
check('ya no se cambian', /ya se ve|ya no se puede/.test(val(ANE, 'trato', TR(3), 'problema').error || ''))
check('y la app vieja ve que está valorado', q(`select valoracion_a || valoracion_b from trade_confirmations where id = '${TR(3)}'`).out === 'bienbien')
trato(4, ANE, CAI, '10 days')
val(ANE, 'trato', TR(4), 'bien')
f(`update valoraciones set visible_at = now() - interval '1 minute' where confirmacion_id = '${TR(4)}'`)
check('a los 14 días se ve sola', de(CAI).total === 2)
check('y ya no se le puede contestar con una mala', /ya se ve/.test(val(CAI, 'trato', TR(4), 'problema').error || '') && est(CAI, TR(4))?.puede === false)

console.log('── La app vieja (cambio_valorar) ──')
trato(5, BEA, CAI)
check('sigue valorando', q(`${como(BEA)} select cambio_valorar('${TR(5)}', 'problema', 'solo para el equipo')`).ok && est(BEA, TR(5))?.mia?.valor === 'problema')
q(`${como(CAI)} select cambio_valorar('${TR(5)}', 'bien')`)
check('y su nota no se publica', !JSON.stringify(de(CAI)).includes('equipo') && de(CAI).total === 3)
check('otra vez, no da error', q(`${como(BEA)} select cambio_valorar('${TR(5)}', 'bien')`).ok && est(BEA, TR(5))?.mia?.valor === 'problema')

console.log('── La pasada ──')
f("create or replace function public.valoraciones_hora() returns int language sql as $f$ select 1 $f$;")
const def = q("select pg_get_functiondef('public.valoraciones_al_dia()'::regprocedure)").out.replace(/if extract\(hour[^;]*;\s*end if;/, '')
f(def + ';')
compra(6, { quien: BEA, recibida: "now() - interval '4 days'" }); trato(6, ANE, BEA, '4 days'); trato(7, ANE, CAI, '2 days')
val(ANE, 'trato', TR(6), 'bien')
const x1 = q('select valoraciones_al_dia()')
check('recuerda la compra', q(`select count(*) from user_notifications where recipient_id = '${BEA}' and type = 'valorar' and title = '¿Qué tal tu compra en Kanto Cards?' and link like '/mensajes.html?c=%'`).out === '1', x1.err)
check('y el trato, solo a quien falta y diciendo que la otra ya está', q(`select count(*) from user_notifications where recipient_id = '${BEA}' and type = 'valorar' and body like 'Ya ha valorado.%'`).out === '1' && q(`select count(*) from user_notifications where recipient_id = '${ANE}' and type = 'valorar'`).out === '0')
check('no antes de tres días', cuantos(CAI, 'valorar') === 0)
check('avisa de la que se destapó sola', /^Tienes una valoración nueva/.test(avisos(CAI, 'valoracion')))
check('una sola vez', q('select valoraciones_al_dia()').out === '0')
check('y nadie más que el servidor la llama', Boolean(q(`${como(ANE)} select valoraciones_al_dia()`).err))
check('de madrugada no avisa', /not between 10 and 21/.test(texto))

console.log('── Deshacer y borrar la cuenta ──')
f(`delete from trade_confirmations where id = '${TR(3)}'`)
check('un trato deshecho se lleva sus valoraciones', n(`select count(*) from valoraciones where confirmacion_id = '${TR(3)}'`) === 0)
f('alter table user_profiles enable trigger user')
f(`set session_replication_role = origin; update user_profiles set borrado_at = now(), display_name = 'Usuario borrado' where id = '${ANE}'`)
check('quien borra su cuenta se lleva lo que escribió, y la carita se queda', n(`select count(*) from valoraciones where de = '${ANE}' and texto is not null`) === 0 && de(T).total === 2 && de(T).lista.every((x) => x.quien.nombre === 'Usuario borrado'), JSON.stringify(de(T)))
check('y su lista ya no sale', de(ANE) === null)
q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n${fails} FALLOS` : '\nTodo bien')
process.exit(fails ? 1 : 0)
