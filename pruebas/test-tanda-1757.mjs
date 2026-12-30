// Tanda 1757 — El valor de cada colección se guarda solo: mismas cifras que antes, más deprisa, y apunta sus fallos.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BD = 'prueba1757'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 500) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1']
const corre = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-At'], { encoding: 'utf8', input: sql }); return { ok: !r.status, out: r.stdout.trim(), err: r.stderr.trim() } }
if (!corre('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
corre(`drop database if exists ${BD}`, 'postgres'); corre(`create database ${BD}`, 'postgres')
for (const r of ['anon', 'authenticated', 'service_role']) corre(`create role ${r}`)
corre(`create extension if not exists unaccent; create extension if not exists pg_trgm; create extension if not exists pgcrypto;
create schema auth; create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $f$ select null::uuid $f$;
create schema storage; create table storage.buckets (id text primary key); create table storage.objects (id uuid, bucket_id text, name text);
create schema cron; create table cron.job (jobname text primary key, schedule text, command text, active boolean default true);
create function cron.schedule(a text, b text, c text) returns bigint language sql as $f$ insert into cron.job values (a, b, c) on conflict (jobname) do update set schedule = b, command = c; select 1::bigint $f$;`)
spawnSync('psql', ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
// Las claves ajenas y los disparadores no entran en la cuenta.
const N = Number(process.env.COPIAS || 100000)
const s = corre(`set session_replication_role = replica;
alter table user_collection_value drop constraint if exists user_collection_value_user_id_fkey;
insert into tcg_card_prices (card_id, cm_low, cm_low_es, cm_trend, cm_low_holo, tp_normal_market, cm_gradeadas, ebay_gradeadas)
 select 'c' || i, case when i % 7 > 0 then (i % 90) + 0.5 end, case when i % 3 = 0 then (i % 40) + 0.2 end, (i % 80) + 1, 3, case when i % 5 = 0 then 9 end,
  case when i % 4 = 0 then '{"psa":{"psa10":120,"psa9":40}}'::jsonb end, case when i % 6 = 0 then '{"psa":{"10":{"median_price":200}}}'::jsonb end from generate_series(1, 20000) i;
insert into user_collection (user_id, card_id, idioma, variante, cantidad, gradeo, valor_manual)
 select ('00000000-0000-0000-0000-' || lpad((i % 400)::text, 12, '0'))::uuid, 'c' || (i % 21000), (array['es','en','fr','pt'])[1 + i % 4], (array['normal','reverse','holo'])[1 + i % 3], 1 + i % 3,
  case when i % 50 = 0 then 'PSA 10' when i % 51 = 0 then 'CGC 9.5' when i % 53 = 0 then 'PSA 9' end, case when i % 97 = 0 then 12 end from generate_series(1, ${N}) i;`)
check('datos de prueba dentro', s.ok, s.err)
const foto = () => corre('select md5(string_agg(user_id::text || valor || copias || distintas || sin_precio, $$,$$ order by user_id)), count(*) from user_collection_value where dia = current_date').out
const tarda = (f) => { const t = Date.now(); const r = corre(f); return { ...r, ms: Date.now() - t } }
const antes = tarda('select coleccion_foto_diaria()'), a = foto()
corre('delete from user_collection_value')
const texto = readFileSync(`${RAIZ}/supabase-migration-1757-valor-cada-noche.sql`, 'utf8')
const m = corre(texto), m2 = corre(texto)
check('la migración entra dos veces y da tres true', m.ok && m2.ok && m2.out.endsWith('t|t|t'), m.err + m2.out + m2.err)
check('mismas cifras que con la de antes, en las 400', foto() === a && a.endsWith('|400'), `${a} / ${foto()}`)
const ahora = tarda('select valor_coleccion_guardar()')
check('y más deprisa', ahora.out === '400' && ahora.ms < antes.ms, `${antes.ms} → ${ahora.ms}`)
console.log(`     ${N} copias: ${antes.ms} ms antes, ${ahora.ms} ms ahora`)
check('una sola tarea, cada noche', corre('select string_agg(schedule || command, $$;$$) from cron.job').out === '21 4 * * *select public.valor_coleccion_guardar()')
const corta = corre('set statement_timeout = 60; select valor_coleccion_guardar();')
check('si la base la corta, queda apuntado', /ultimoError/.test(corre("select valor from scrydex_estado where clave = 'valor_coleccion'").out), corta.err)
check('y a la siguiente buena, se borra el fallo', corre("select valor_coleccion_guardar(); select valor ? 'ultimoError' from scrydex_estado where clave = 'valor_coleccion'").out.endsWith('f'))
check('nadie de fuera puede lanzarla', !corre('set role authenticated; select valor_coleccion_guardar()').ok && !corre('set role anon; select valor_coleccion_guardar()').ok)
corre(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
