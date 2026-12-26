// Tanda 1703 — Los avisos del iPhone por Apple. La base contra PostgreSQL con el esquema de hoy; el envío, contra un Apple de
// mentira que habla HTTP/2 y comprueba la firma; y las funciones de Netlify enteras con dobles.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import http2 from 'node:http2'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 500) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1703'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: r.stderr } }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
console.log('── La base ──')
if (!q('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public, storage to anon, authenticated; drop table if exists public.iphone_avisos cascade; drop table if exists public.iphone_cola cascade; drop trigger if exists private_message_iphone on public.private_messages;')
const ANE = '00000000-0000-0000-0000-0000000000a1', BEA = '00000000-0000-0000-0000-0000000000b2', SALA = '00000000-0000-4000-8000-0000000000c1', T1 = 'a'.repeat(64), T2 = 'b'.repeat(64)
f(`insert into auth.users (id, email) values ('${ANE}', 'a@x.es'), ('${BEA}', 'b@x.es') on conflict do nothing; insert into user_profiles (id, username, display_name) values ('${ANE}', 'ane', 'Ane'), ('${BEA}', 'bea', null) on conflict do nothing;
update user_profiles set username = case id when '${ANE}' then 'ane' else 'bea' end, display_name = case id when '${ANE}' then 'Ane' end;`)
const s0 = f(`alter table private_messages disable trigger user; insert into conversations (id) values ('${SALA}'); insert into conversation_participants (conversation_id, user_id) values ('${SALA}', '${ANE}'), ('${SALA}', '${BEA}'); alter table private_messages enable trigger user; alter table private_messages disable trigger private_message_email;`)
check('andamio', s0.status === 0, s0.stderr)
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-1703-avisos-iphone.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
const como = (u, sql) => { const r = f(`set role ${u ? 'authenticated' : 'anon'};${u ? ` set prueba.uid = '${u}';` : ''} \\pset format unaligned\n\\pset tuples_only on\n${sql}`); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const mensaje = (de, x) => f(`insert into private_messages (conversation_id, sender_id, body) values ('${SALA}', '${de}', '${x}')`)
mensaje(ANE, 'hola'); check('sin iPhone no se apunta ningún mensaje', q('select count(*) from iphone_cola').out === '0')
check('Bea apunta su iPhone', como(BEA, `select iphone_avisos_apuntar('${T1}')`) === 't')
check('sin cuenta no se puede', /ERROR/.test(como(null, `select iphone_avisos_apuntar('${T2}')`)))
check('una seña rara, tampoco', /no es de un iPhone/.test(como(BEA, `select iphone_avisos_apuntar('hola')`)))
check('nadie lee la tabla ni la cola, ni la suya', /permission denied/.test(como(BEA, 'select * from iphone_avisos')) && /permission denied/.test(como(BEA, 'select * from iphone_cola')))
const m1 = mensaje(ANE, 'hola   Bea'); mensaje(ANE, ' '); mensaje(BEA, 'hola Ane')
check('los mensajes a Bea se apuntan, con quién y qué; los suyos no', q(`select string_agg(titulo || ':' || texto || ':' || (user_id = '${BEA}'), '|' order by created_at, texto) from iphone_cola`).out === 'Ane:hola Bea:true|Ane:Te ha mandado una foto:true', q('select titulo, texto, user_id from iphone_cola').out + m1.stderr)
check('el timbre se entera', q(`select timbre_hay_trabajo('push')`).out === 't')
f('delete from iphone_cola; delete from user_notifications'); check('y sin nada que mandar, calla', q(`select timbre_hay_trabajo('push')`).out === 'f')
como(ANE, `select iphone_avisos_apuntar('${T1}')`); check('si en ese móvil entra Ane, es de Ane', q(`select user_id from iphone_avisos where token = '${T1}'`).out === ANE)
check('Bea ya no lo puede quitar; Ane sí', como(BEA, `select iphone_avisos_quitar('${T1}')`) === 'f' && como(ANE, `select iphone_avisos_quitar('${T1}')`) === 't')
for (let i = 0; i < 12; i++) como(BEA, `select iphone_avisos_apuntar('${String(i).padStart(2, '0')}${'c'.repeat(62)}')`)
check('diez móviles por cuenta, los últimos', q(`select count(*), min(left(token, 2)) from iphone_avisos where user_id = '${BEA}'`).out === '10|02', q('select count(*), min(token) from iphone_avisos').out)
q(`select cuenta_borrar('${BEA}')`); check('al borrar la cuenta se van', q(`select count(*) from iphone_avisos where user_id = '${BEA}'`).out === '0', q(`select cuenta_borrar('${BEA}')`).err)

console.log('── Apple ──')
const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), pem = privateKey.export({ type: 'pkcs8', format: 'pem' })
const recibidos = [], A = await import(`${RAIZ}/netlify/lib/apns.mjs`)
let conexiones = 0
const apple = http2.createServer(); apple.on('session', () => conexiones++)
apple.on('stream', (s, h) => { let t = ''; s.on('data', (d) => { t += d }); s.on('end', () => {
  const [a, b, c] = h.authorization.replace('bearer ', '').split('.'), buena = crypto.verify('sha256', Buffer.from(`${a}.${b}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(c, 'base64url')), token = h[':path'].split('/').pop()
  recibidos.push({ token, h, buena, cab: JSON.parse(Buffer.from(a, 'base64url')), iss: JSON.parse(Buffer.from(b, 'base64url')).iss, cuerpo: JSON.parse(t) })
  if (token === 'lento') return
  const [e, r] = token === 'muerto' ? [410, 'Unregistered'] : token === 'malo' ? [400, 'BadDeviceToken'] : token === 'falla' ? [503, 'ServiceUnavailable'] : [200]
  s.respond({ ':status': e }); s.end(r ? JSON.stringify({ reason: r }) : '') }) })
await new Promise((r) => apple.listen(0, r)); const conectar = () => http2.connect(`http://localhost:${apple.address().port}`)
const env = { APNS_KEY: pem.replace(/\n/g, '\\n'), APNS_KEY_ID: ' ABC123DEFG\n', APNS_TEAM_ID: 'TEAM123456', SUPABASE_SERVICE_ROLE_KEY: 'x', PUSH_VAPID_PRIVATE: 'y' }
for (const [n, k] of [['con \\n escritos', env.APNS_KEY], ['en una línea', pem.replace(/\n/g, ' ')], ['bien puesta', pem]]) check(`la clave pegada ${n} vale`, (() => { try { return crypto.createPrivateKey(A.claveEnteraPem(k)).asymmetricKeyType === 'ec' } catch { return false } })())
const abrir = (o) => A.abrirApns({ ...o, conectar, espera: 700 })
const borrados = [], moviles = [['uno', 'u1'], ['dos', 'u1'], ['muerto', 'u2'], ['malo', 'u2'], ['falla', 'u3'], ['lento', 'u4']]
const rest = async (ruta, _c, o = {}) => { if (o.method === 'DELETE') { borrados.push(ruta); return null } if (ruta.startsWith('iphone_avisos')) return moviles.filter(([, u]) => !ruta.includes('user_id=in') || ruta.includes(u)).map(([token, user_id]) => ({ token, user_id })); throw new Error('ruta ' + ruta) }
let r = await A.aIphones({ rest, clave: 'x', env, abrir, envios: ['u1', 'u2', 'u3', 'u4'].map((u) => ({ user_id: u, titulo: '🎉 Mesa 4', texto: 'Contra Bea', link: '/torneo/x', tipo: 'torneo_ronda', hilo: 'torneo', junta: 'n1' })) })
check('llegan los dos de u1; los muertos se quitan; lo demás se cuenta', r.enviados === 2 && r.caducados === 2 && r.fallidos === 2 && /muerto/.test(borrados[0]) && /malo/.test(borrados[0]), { r, borrados })
check('todo por una sola conexión', conexiones === 1, conexiones)
const x = recibidos.find((y) => y.token === 'uno')
check('la firma es buena y lleva la clave y el equipo, sin espacios', x.buena && x.cab.kid === 'ABC123DEFG' && x.cab.alg === 'ES256' && x.iss === 'TEAM123456', x)
check('para nuestra app, como aviso', x.h['apns-topic'] === 'es.pokedoc.app' && x.h['apns-push-type'] === 'alert' && x.h['apns-collapse-id'] === 'n1')
check('con lo que la app necesita al tocarlo, sin emojis ni nulos', x.cuerpo.aps.alert.title === 'Mesa 4' && x.cuerpo.body.link === '/torneo/x' && x.cuerpo.body.type === 'torneo_ronda' && !JSON.stringify(x.cuerpo).includes('null'), x.cuerpo)
r = await A.aIphones({ rest, clave: 'x', env: {}, abrir, envios: [{ user_id: 'u1' }] }); check('sin las claves lo dice y no manda', /APNS_KEY/.test(r.saltado) && !r.enviados)
r = await A.aIphones({ rest, clave: 'x', env: { ...env, APNS_KEY: 'basura', APNS_KEY_ID: 'OTRA' }, abrir, envios: [{ user_id: 'u1' }] }); check('con una clave mala no lanza: lo cuenta', r.fallidos === 1 && r.ultimoError, r)

console.log('── Las funciones ──')
const { procesar } = await import(`${RAIZ}/netlify/functions/enviar-push.mjs`)
const hace = (m) => new Date(Date.now() - m * 6e4).toISOString()
const correr = async ({ cola = [], avisos = [], participantes = [], env: e = env, sinTabla = false }) => {
  recibidos.length = 0; const hecho = []
  const rr = async (ruta, _c, o = {}) => {
    hecho.push(`${o.method || 'GET'} ${ruta.split('?')[0]}`)
    if (ruta.startsWith('iphone_cola')) { if (sinTabla) throw new Error('Supabase 404: {"code":"PGRST205"}'); return o.method ? cola.map((x) => ({ id: x.id })) : cola }
    if (ruta.startsWith('conversation_participants')) return participantes
    if (ruta.startsWith('iphone_avisos')) { if (sinTabla) throw new Error('Supabase 404: PGRST205'); return [{ token: 'uno', user_id: 'u1' }] }
    if (ruta.startsWith('site_settings')) return [{ value: { clave: 'pub' } }]
    if (ruta.startsWith('user_notifications')) return o.method ? avisos.map((x) => ({ id: x.id })) : avisos
    if (ruta.startsWith('push_subscriptions')) return [{ endpoint: 'https://nav', user_id: 'u1', p256dh: 'a', auth: 'b' }]
    if (ruta.startsWith('scrydex_estado')) { const e1 = JSON.parse(o.body)[0]; if (e1.clave === 'avisos_iphone') hecho.iphone = e1.valor; else hecho.estado = e1.valor; return null }
    throw new Error('ruta ' + ruta)
  }
  let nav = 0; const res = await procesar({ env: e, rest: rr, enviar: async () => { nav++ }, abrirApple: abrir }); return { res, hecho, nav, recibidos: [...recibidos] }
}
let c = await correr({ avisos: [{ id: 'n1', recipient_id: 'u1', type: 'trade_offer', title: 'Te proponen un cambio', body: 'Bea', link: '/mi-coleccion', created_at: hace(1) }] })
check('un aviso va al navegador y al iPhone, y se marca', c.nav === 1 && c.recibidos.length === 1 && c.hecho.includes('PATCH user_notifications') && c.hecho.iphone.enviados === 1 && !c.hecho.iphone.ultimoError, c)
const m = (id, min, sala = 'S1') => ({ id, user_id: 'u1', conversation_id: sala, titulo: 'Ane', texto: `texto ${id}`, created_at: hace(min) })
c = await correr({ cola: [m('a', 3), m('b', 2), m('c', 2, 'S2'), m('d', 2, 'S3')], participantes: [{ conversation_id: 'S2', user_id: 'u1', last_read_at: hace(0) }, { conversation_id: 'S1', user_id: 'u1', last_read_at: hace(60) }] })
check('mensajes: uno por conversación, y ninguno de la ya leída', c.recibidos.map((y) => y.cuerpo.aps.alert.body).sort().join('|') === '2 mensajes nuevos|texto d' && c.recibidos.every((y) => /^\/mensajes\?c=/.test(y.cuerpo.body.link)), c.recibidos.map((y) => y.cuerpo))
check('la cola se vacía antes de mandar', c.hecho.indexOf('DELETE iphone_cola') < c.hecho.indexOf('GET iphone_avisos') && c.hecho.includes('DELETE iphone_cola'))
c = await correr({ cola: [m('a', 3)], env: { ...env, APNS_KEY: '' } }); check('sin la clave de Apple también se vacía: el timbre no llama para siempre', c.hecho.includes('DELETE iphone_cola') && !c.recibidos.length)
check('y el semáforo de /admin lo dice', /^faltan APNS_KEY/.test(c.hecho.iphone.ultimoError?.motivo) && /avisos_iphone/.test(readFileSync(`${RAIZ}/admin/js/semaforo.js`, 'utf8')), c.hecho.iphone)
c = await correr({ avisos: [{ id: 'n1', recipient_id: 'u9', type: 'x', title: 'Hola', created_at: hace(1) }] }); check('si a nadie le tocaba en el iPhone, no pisa lo último', !c.hecho.iphone, c.hecho.iphone)
c = await correr({ sinTabla: true, avisos: [{ id: 'n1', recipient_id: 'u1', type: 'x', title: 'Hola', created_at: hace(1) }] }); check('sin la migración, el navegador sigue igual', c.res.ok && c.nav === 1 && c.hecho.includes('PATCH user_notifications'), c)
const racha = await import(`${RAIZ}/netlify/functions/racha-push.mjs`)
recibidos.length = 0; r = await racha.procesar({ env, enviar: async () => {}, abrirApple: abrir, rest: async (ruta) => (ruta.startsWith('rpc/racha') ? ['u1'] : ruta.startsWith('site_settings') ? [{ value: { clave: 'p' } }] : ruta.startsWith('user_profiles') ? [{ id: 'u1', current_streak: 5 }] : ruta.startsWith('iphone_avisos') ? [{ token: 'uno', user_id: 'u1' }] : []) })
check('la racha en peligro llega al iPhone', r.iphone?.enviados === 1 && /5 días/.test(recibidos[0]?.cuerpo.aps.alert.body), r)

console.log('── La app ──')
const mov = readFileSync(`${RAIZ}/app-movil/src/datos/avisos-movil.js`, 'utf8'), ses = readFileSync(`${RAIZ}/app-movil/src/base/sesion.js`, 'utf8')
check('se apunta solo en el iPhone y solo con permiso', /if \(Platform\.OS !== 'ios'\) return/.test(mov) && /x === 'si' && Promise\.all\(\[preparar\(\), apuntarIphone\(\)\]\)/.test(mov))
check('apuntado, no suena dos veces', /callado: Boolean\(leerPreferencia\('iphone-apuntado'\)\)/.test(mov))
check('al salir de la cuenta se quita, sin esperar más de segundo y medio', /await soltarIphone\(\); await olvidarCuenta/.test(ses) && /1500/.test(ses))
apple.close(); q(`drop database if exists ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
