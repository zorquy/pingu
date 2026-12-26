// Tanda 1708 — Los avisos de Android por Firebase. La base contra PostgreSQL y el envío contra un Google de mentira que comprueba la firma.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 600) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1708'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (q('select 1', 'postgres') !== '1') { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public to anon, authenticated')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-1708-avisos-android.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
const ANE = '00000000-0000-0000-0000-0000000000a1', BEA = '00000000-0000-0000-0000-0000000000b2', SALA = '00000000-0000-4000-8000-0000000000c1', T1 = `fAk3_t0k-en:APA91b${'x'.repeat(130)}`
f(`insert into auth.users (id, email) values ('${ANE}', 'a@x'), ('${BEA}', 'b@x') on conflict do nothing; insert into user_profiles (id, username) values ('${ANE}', 'ane'), ('${BEA}', 'bea') on conflict (id) do update set username = excluded.username;
alter table private_messages disable trigger user; alter table private_messages enable trigger private_message_iphone; insert into conversations (id) values ('${SALA}'); insert into conversation_participants (conversation_id, user_id) values ('${SALA}', '${ANE}'), ('${SALA}', '${BEA}')`)
const como = (u, sql) => { const r = f(`set role ${u ? 'authenticated' : 'anon'};${u ? ` set prueba.uid = '${u}';` : ''} \\pset format unaligned\n\\pset tuples_only on\n${sql}`); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const msg = () => f(`insert into private_messages (conversation_id, sender_id, body) values ('${SALA}', '${ANE}', 'hola')`)
msg(); check('sin móvil, nada en la cola', q('select count(*) from iphone_cola') === '0')
check('Bea apunta su Android; una seña rara o sin cuenta, no', como(BEA, `select android_avisos_apuntar('${T1}')`) === 't' && /no es de un Android/.test(como(BEA, `select android_avisos_apuntar('hola')`)) && /ERROR/.test(como(null, `select android_avisos_apuntar('${T1}')`)))
msg(); check('y con él, el mensaje se apunta', q('select count(*) from iphone_cola') === '1'); check('la racha también cuenta con él', q(`select racha_reservar(array['${ANE}', '${BEA}']::uuid[])`) === BEA)
check('nadie lee la tabla', /permission denied/.test(como(BEA, 'select * from android_avisos')))
como(ANE, `select android_avisos_apuntar('${T1}')`); check('si en ese móvil entra Ane, es de Ane; Bea ya no lo quita y ella sí', como(BEA, `select android_avisos_quitar('${T1}')`) === 'f' && como(ANE, `select android_avisos_quitar('${T1}')`) === 't')
como(BEA, `select android_avisos_apuntar('${T1}')`); q(`select cuenta_borrar('${BEA}')`); check('al borrar la cuenta se va', q('select count(*) from android_avisos') === '0'); q(`drop database if exists ${BD}`, 'postgres')

console.log('── Google ──')
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
const cuenta = { type: 'service_account', project_id: 'pokedoc-x', client_email: 'a@pokedoc-x.iam', private_key_id: 'k1', private_key: pem }, env = { SUPABASE_SERVICE_ROLE_KEY: 'x', PUSH_VAPID_PRIVATE: 'y', FIREBASE_CUENTA: JSON.stringify(cuenta) }
const F = await import(`${RAIZ}/netlify/lib/fcm.mjs`), J = (x, status = 200) => new Response(JSON.stringify(x), { status })
let pases = 0, buena = null, mandados = []
const pedir = async (u, o) => {
  if (u.includes('oauth2')) { pases++; const [a, b, c] = new URLSearchParams(o.body).get('assertion').split('.'); buena = crypto.verify('sha256', Buffer.from(`${a}.${b}`), publicKey, Buffer.from(c, 'base64url')) && JSON.parse(Buffer.from(b, 'base64url')); return J({ access_token: 'PASE', expires_in: 3599 }) }
  const m = JSON.parse(o.body).message; mandados.push({ u, m, a: o.headers.authorization })
  if (m.token === 'muerto') return J({ error: { code: 404, message: 'Requested entity was not found.', details: [{ errorCode: 'UNREGISTERED' }] } }, 404)
  if (m.token === 'raro') return J({ error: { code: 400, message: 'Invalid value at message.data', status: 'INVALID_ARGUMENT' } }, 400)
  if (m.token === 'corta') throw new Error('se cortó')
  return J({ name: 'x' })
}
const borrados = [], M = [['uno', 'u1'], ['dos', 'u1'], ['muerto', 'u2'], ['raro', 'u3'], ['corta', 'u4']]
const rest = async (ruta, _c, o = {}) => { if (ruta.startsWith('android_avisos')) { if (o.method) { borrados.push(ruta); return null } return M.filter(([, u]) => !ruta.includes('user_id=in') || ruta.includes(u)).map(([token, user_id]) => ({ token, user_id })) } return [] }
let r = await F.aAndroids({ rest, clave: 'x', env, pedir, envios: ['u1', 'u2', 'u3', 'u4'].map((u) => ({ user_id: u, titulo: '🎉 Mesa 4', texto: 'Contra Bea', link: '/torneo/x', tipo: 'torneo_ronda', hilo: 'torneo_ronda', junta: `n-${u}`, fecha: 'z' })) })
check('llegan los dos de u1; solo se borra el que ya no existe; lo demás se cuenta', r.enviados === 2 && r.caducados === 1 && r.fallidos === 2 && borrados.length === 1 && /muerto/.test(borrados[0]) && !/raro/.test(borrados[0]), { r, borrados })
check('la firma es buena y pide solo mandar avisos', buena.iss === cuenta.client_email && buena.scope.endsWith('/firebase.messaging') && buena.exp - buena.iat === 3600)
const x = mandados.find((y) => y.m.token === 'uno'), b = JSON.parse(x.m.data.body)
check('a nuestro proyecto, urgente y por el canal de torneos', x.u === 'https://fcm.googleapis.com/v1/projects/pokedoc-x/messages:send' && x.a === 'Bearer PASE' && x.m.android.priority === 'HIGH' && x.m.data.channelId === 'torneos', x)
check('solo datos y todo texto, que es lo que pinta la app; sin emojis y con el enlace', !x.m.notification && Object.values(x.m.data).every((v) => typeof v === 'string') && x.m.data.title === 'Mesa 4' && b.link === '/torneo/x' && b.type === 'torneo_ronda', x.m)
const tag = (e) => F.avisoDeAndroid('t', e).message.data.tag
check('los mensajes de una conversación se cambian entre sí; dos avisos distintos, no', tag({ tipo: 'mensaje', hilo: 'c-1' }) === 'c-1' && tag({ tipo: 'x', hilo: 'x', junta: 'n1' }) !== tag({ tipo: 'x', hilo: 'x', junta: 'n2' }))
await F.aAndroids({ rest, clave: 'x', env, pedir, envios: [{ user_id: 'u1', titulo: 'a' }] }); check('el pase se guarda', pases === 1, pases)
const dice = async (v) => (await F.aAndroids({ rest, clave: 'x', env: { ...env, FIREBASE_CUENTA: v }, pedir, envios: [{ user_id: 'u1' }] })).saltado
check('si la variable falta, está cortada o es el otro fichero, lo dice', /falta FIREBASE/.test(await dice('')) && /no está entera/.test(await dice('{"type":')) && /google-services/.test(await dice('{"project_info":{}}')))
check('sin la migración, nada y sin quejarse', JSON.stringify(await F.aAndroids({ rest: async () => { throw new Error('Supabase 404: PGRST205') }, clave: 'x', env, pedir, envios: [{ user_id: 'u1' }] })) === '{"enviados":0,"caducados":0,"fallidos":0}')
check('y a todos, si no dice a quién', (await F.aAndroids({ rest, clave: 'x', env, pedir, envios: [{ titulo: 'Sale hoy' }] })).enviados === 2)

console.log('── La función entera ──')
const { procesar } = await import(`${RAIZ}/netlify/functions/enviar-push.mjs`), estados = {}; mandados = []
const todo = async (ruta, c, o = {}) => { const t = ruta.split('?')[0]; if (t === 'scrydex_estado') { const e = JSON.parse(o.body)[0]; estados[e.clave] = e.valor; return null } if (t === 'site_settings') return [{ value: { clave: 'p' } }]
  if (t === 'user_notifications') return o.method ? [{ id: 'n1' }] : [{ id: 'n1', recipient_id: 'u1', type: 'trade_match', title: 'Hola', link: '/x', created_at: '2026-12-26T12:00:00Z' }]
  if (t === 'iphone_cola') return o.method ? [{ id: 'm1' }] : [{ id: 'm1', user_id: 'u1', conversation_id: 'S', titulo: 'Ane', texto: 'hola', created_at: new Date().toISOString() }]; return rest(ruta, c, o) }
const res = await procesar({ env, rest: todo, pedir, enviar: async () => {}, ahora: new Date('2026-12-26T12:01:00Z') })
check('el mensaje y el aviso, cada uno a los dos móviles', res.ok && mandados.map((y) => `${y.m.data.title}>${y.m.token}`).sort().join() === 'Ane>dos,Ane>uno,Hola>dos,Hola>uno', mandados.map((y) => y.m.data.title))
check('y queda apuntado para /admin', estados.avisos_android?.enviados === 4 && /avisos_android/.test(readFileSync(`${RAIZ}/admin/js/semaforo.js`, 'utf8')), estados)

console.log('── La app ──')
const mov = readFileSync(`${RAIZ}/app-movil/src/datos/avisos-movil.js`, 'utf8'), ses = readFileSync(`${RAIZ}/app-movil/src/base/sesion.js`, 'utf8')
const canales = [...mov.match(/const CANALES = (.*)/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1])
check('los canales son los que crea la app', ['mensaje', 'torneo_ronda', 'otro'].map(F.canalDe).every((c) => canales.includes(c)))
check('se apunta cada móvil con lo suyo, y al salir se quita', /\$\{SENA\}_avisos_apuntar/.test(mov) && /\$\{q\}_avisos_quitar/.test(ses) && /await soltarMovil\(\); await olvidarCuenta/.test(ses))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
