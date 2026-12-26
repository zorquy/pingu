// Tanda 1704 — Los avisos salen al guardarse (sin esperar al minuto), nadie los recibe dos veces y la revisión dice qué falla.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1704'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: r.stderr } }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (!q('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('drop trigger if exists iphone_cola_timbre on iphone_cola; drop trigger if exists user_notifications_timbre on user_notifications; drop function if exists timbre_revision(); drop function if exists timbre_ya_push(); drop function if exists timbre_ya(text);')
const migrar = () => { let mal = ''; for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-1704-timbre-al-momento.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` } return mal }
const revision = () => Object.fromEntries(q('select paso, va, detalle from timbre_revision()').out.split('\n').map((l) => { const [p, v, d] = l.split('|'); return [p[0], `${v} ${d}`] }))
const ANE = '00000000-0000-0000-0000-0000000000a1', BEA = '00000000-0000-0000-0000-0000000000b2', SALA = '00000000-0000-4000-8000-0000000000c1'
f(`create schema if not exists cron; create schema if not exists net; create schema if not exists vault;`)
f(`drop schema net cascade; drop schema vault cascade; drop schema cron cascade`)
check('sin pg_net, pg_cron ni Vault entra igual, dos veces', !migrar() && !migrar(), migrar())
f(`insert into auth.users (id, email) values ('${ANE}', 'a@x.es'), ('${BEA}', 'b@x.es') on conflict do nothing; insert into user_profiles (id, username) values ('${ANE}', 'ane'), ('${BEA}', 'bea') on conflict do nothing; delete from user_notifications;
alter table private_messages disable trigger user; alter table private_messages enable trigger private_message_iphone; insert into conversations (id) values ('${SALA}'); insert into conversation_participants (conversation_id, user_id) values ('${SALA}', '${ANE}'), ('${SALA}', '${BEA}');`)
const avisar = (n = 1) => f(`insert into user_notifications (recipient_id, type, title) select '${BEA}', 'x', 'Hola ' || g from generate_series(1, ${n}) g`)
const mensaje = () => f(`insert into private_messages (conversation_id, sender_id, body) values ('${SALA}', '${ANE}', 'hola')`)
check('y con todo roto el aviso y el mensaje se guardan', avisar().status === 0 && mensaje().status === 0 && q('select count(*) from user_notifications').out === '1')
let R = revision(); check('la revisión no se cae: dice que falta cada cosa', /^NO/.test(R[1]) && /^NO Falta pg_cron/.test(R[2]) && /^NO Falta pg_net/.test(R[3]) && /^NO 0 móviles/.test(R[4]), R)
f(`create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
create schema net; create table net.http_request_queue (id serial, url text, headers jsonb); create table net._http_response (id serial, status_code int, content text, error_msg text, created timestamptz default now());
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) returns bigint language sql as $f$ insert into net.http_request_queue (url, headers) values (url, headers) returning id::bigint $f$;
create schema cron; create table cron.job (jobid int, jobname text, active boolean); create table cron.job_run_details (jobid int, start_time timestamptz);`)
const cola = () => q('select count(*) from net.http_request_queue').out, vaciar = () => f('delete from net.http_request_queue')
avisar(); check('sin la clave no llama', cola() === '0'); check('y la revisión lo dice', /No hay ninguna/.test(revision()[1]))
f(`insert into vault.decrypted_secrets values ('timbre_secreto', E'clave\\n')`); check('una clave con un salto de línea se ve', /^NO Lleva un espacio/.test(revision()[1]), revision())
f(`update vault.decrypted_secrets set decrypted_secret = 'clave-de-prueba'`)
avisar(300); check('300 avisos de golpe son una llamada, con la clave', cola() === '1' && q(`select url || (headers->>'x-timbre') from net.http_request_queue`).out === 'https://pokedoc.es/.netlify/functions/timbre?que=pushclave-de-prueba')
avisar(); check('con una llamada sin salir no pide otra', cola() === '1'); vaciar()
mensaje(); check('un mensaje a quien no tiene iPhone no llama', cola() === '0', cola())
f(`insert into iphone_avisos (token, user_id) values ('${'a'.repeat(64)}', '${BEA}')`); mensaje(); check('un mensaje a un iPhone llama al momento', cola() === '1' && q('select count(*) from iphone_cola').out === '1')
f(`insert into cron.job values (1, 'pokedoc-timbre', true); insert into net._http_response (status_code, content) values (401, 'No')`)
R = revision(); check('una clave distinta se explica', /^NO La web no reconoce la clave/.test(R[3]) && /aún no ha corrido/.test(R[2]) && /^SI 1 móvil\./.test(R[4]), R)
f(`insert into cron.job_run_details values (1, now() - interval '20 seconds'); insert into net._http_response (status_code, content, created) values (200, '{"ok":true}', now() + interval '1 second'); insert into scrydex_estado (clave, valor, updated_at) values ('avisos_iphone', '{"enviados":1}', now())`)
R = revision(); check('y cuando va todo, cuatro SI', [1, 2, 3, 5].every((k) => /^SI/.test(R[k])), R)
check('la clave no sale en la revisión', !JSON.stringify(R).includes('clave-de-prueba'))
for (const rol of ['anon', 'authenticated']) check(`${rol} no puede tocar el timbre ni mirar la revisión`, ['timbre_ya($$push$$)', 'timbre_revision()'].every((x) => /permission denied/.test(q(`set role ${rol}; select ${x}`).err)))
q(`drop database if exists ${BD}`, 'postgres')

console.log('── Dos pasadas a la vez ──')
const env = { SUPABASE_SERVICE_ROLE_KEY: 'x', PUSH_VAPID_PRIVATE: 'y', APNS_KEY: 'k', APNS_KEY_ID: 'i', APNS_TEAM_ID: 't' }
const { procesar } = await import(`${RAIZ}/netlify/functions/enviar-push.mjs`)
const libres = { user_notifications: new Set(['n1', 'n2']), iphone_cola: new Set(['m1']) }, mandados = [], nav = []
const rest = async (ruta, _c, o = {}) => {
  await new Promise((r) => setTimeout(r, 5)); const t = ruta.split('?')[0]
  if (libres[t] && !o.method) return [...libres[t]].map((id) => (t === 'iphone_cola' ? { id, user_id: 'u1', conversation_id: 'S', titulo: 'Ane', texto: 'hola' } : { id, recipient_id: 'u1', type: 'x', title: id }) ).map((x) => ({ ...x, created_at: new Date().toISOString() }))
  if (libres[t]) { const ids = ruta.match(/in\.\(([^)]*)\)/)[1].split(','), mias = ids.filter((x) => libres[t].delete(x)); return mias.map((id) => ({ id })) }
  if (t === 'iphone_avisos') return [{ token: 'uno', user_id: 'u1' }]
  if (t === 'site_settings') return [{ value: { clave: 'p' } }]
  if (t === 'push_subscriptions') return [{ endpoint: 'e', user_id: 'u1', p256dh: 'a', auth: 'b' }]
  return []
}
const pasada = () => procesar({ env, rest, enviar: async (_s, x) => { nav.push(JSON.parse(x).title) }, abrirApple: () => ({ mandar: async (_t, a) => { mandados.push(a.titulo); return { estado: 200 } }, cerrar() {} }) })
const rr = await Promise.all([pasada(), pasada(), pasada()])
check('cada aviso y cada mensaje, una sola vez', mandados.sort().join() === 'Ane,n1,n2' && nav.sort().join() === 'Ane,n1,n2' && rr.every((x) => x.ok), { mandados, nav, rr })

console.log('── La clave ──')
const { default: timbre } = await import(`${RAIZ}/netlify/functions/timbre.mjs`), llama = async (dada, buena) => { if (buena == null) delete process.env.TIMBRE_SECRETO; else process.env.TIMBRE_SECRETO = buena; return (await timbre(new Request('https://x.es/t?que=nada', { method: 'POST', headers: dada ? { 'x-timbre': dada } : {} }))).status }
check('sin la variable lo dice; con otra clave, no; con un salto de línea colado, sí', await llama('abc', null) === 503 && await llama('abc', 'otra') === 401 && await llama(null, 'abc') === 401 && await llama('abc', ' abc\n') === 404)

console.log('── Sale hoy ──')
const L = await import(`${RAIZ}/netlify/functions/lanzamiento-push.mjs`), aApple = []
const r = await L.procesar({ env, enviar: async () => {}, ahora: new Date('2027-02-05T07:15:00Z'), abrirApple: () => ({ mandar: async (_t, a) => { aApple.push(a); return { estado: 200 } }, cerrar() {} }),
  rest: async (ruta) => ruta.startsWith('site_settings?key') ? [{ key: 'push_vapid_public', value: { clave: 'p' } }] : ruta.startsWith('tcg_sets') ? [{ name: 'Flowing Fists', release_date: '2027-02-05' }] : ruta.startsWith('iphone_avisos') ? [{ token: 'a' }, { token: 'b' }] : [] })
check('el set que sale hoy llega a todos los iPhone', r.iphone?.enviados === 2 && /Flowing Fists/.test(aApple[0]?.titulo) && /^[\x20-\x7e]+$/.test(aApple[0].junta), { r, aApple })
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
