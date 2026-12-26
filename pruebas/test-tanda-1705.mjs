// Tanda 1705 — Los avisos del foro y de seguidores los pone la base; los mensajes suenan también en el navegador; de noche, silencio.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const base = readFileSync(new URL('./test-tanda-1693.mjs', import.meta.url), 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q'], BD = 'prueba1705'
const q = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-v', 'ON_ERROR_STOP=1', '-At', '-c', sql], { encoding: 'utf8' }); return r.status ? `ERROR ${r.stderr}` : r.stdout.trim() }
const f = (sql) => spawnSync('psql', [...PG, '-d', BD, '-v', 'ON_ERROR_STOP=1'], { encoding: 'utf8', input: sql })
const sentencias = new Function(`${base.match(/function sentencias\(texto\) \{[\s\S]*?\n\}/)[0]}; return sentencias`)()
if (q('select 1', 'postgres') !== '1') { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
f(base.match(/^f\(`(create extension[\s\S]*?)`\)$/m)[1])
spawnSync('psql', [...PG, '-d', BD, '-f', `${RAIZ}/supabase-esquema-actual.sql`], { encoding: 'utf8' })
f('grant usage on schema public to anon, authenticated; grant select, insert on public.user_notifications to authenticated')
let mal = ''
for (let vez = 0; vez < 2; vez++) for (const s of sentencias(readFileSync(`${RAIZ}/supabase-migration-1705-avisos-en-la-base.sql`, 'utf8'))) { const r = f(s); if (r.status) mal ||= `${s.slice(0, 90)} → ${r.stderr}` }
check('la migración entra dos veces, sentencia a sentencia', !mal, mal)
const U = Object.fromEntries(['ane', 'bea', 'ciro', 'dani', 'eva', 'fran'].map((n, i) => [n, `00000000-0000-0000-0000-0000000000a${i + 1}`])), ids = Object.entries(U)
const T = '00000000-0000-4000-8000-00000000000a', SALA = '00000000-0000-4000-8000-0000000000c1'
f(`insert into auth.users (id, email) values ${ids.map(([n, id]) => `('${id}', '${n}@x.es')`).join()} on conflict do nothing; insert into user_profiles (id, username) values ${ids.map(([n, id]) => `('${id}', '${n}')`).join()} on conflict (id) do update set username = excluded.username;`)
const s0 = f(`alter table forum_posts disable trigger user; alter table forum_posts enable trigger trg_foro_avisar; alter table forum_threads disable trigger user; alter table private_messages disable trigger user; alter table private_messages enable trigger private_message_iphone; alter table user_follows disable trigger user; alter table user_follows enable trigger trg_seguidor_avisar; alter table forum_post_reactions disable trigger user; alter table forum_post_reactions enable trigger trg_reaccion_avisar; alter table guide_comments disable trigger user; alter table guide_comments enable trigger trg_comentario_mencion_avisar;
set session_replication_role = replica; insert into forum_threads (id, board_id, author_id, title) values ('${T}', gen_random_uuid(), '${U.ane}', 'Fundas'); insert into guides (id, slug, title) values ('${T}', 'una', 'Una'); set session_replication_role = origin;
insert into forum_subscriptions (user_id, thread_id) values ('${U.ane}', '${T}'), ('${U.dani}', '${T}'), ('${U.eva}', '${T}'), ('${U.bea}', '${T}');`)
check('andamio', s0.status === 0, s0.stderr)
const limpia = () => f('delete from user_notifications'), avisos = () => q(`select string_agg(p.username || ':' || n.type || ':' || n.title, '|' order by p.username) from user_notifications n join user_profiles p on p.id = n.recipient_id`)
const post = (de, html, cita = null) => q(`insert into forum_posts (thread_id, author_id, body_html, reply_to_id) values ('${T}', '${U[de]}', $x$${html}$x$, ${cita ? `'${cita}'` : 'null'}) returning id`)
const p1 = post('ciro', '<p>Hola</p><p>@dani</p>')
check('mención, tu tema y los que lo siguen: uno por persona y nadie se avisa a sí mismo', avisos() === 'ane:forum_reply:ciro ha respondido en tu tema|bea:forum_reply:ciro ha respondido en un tema que sigues|dani:forum_mention:ciro te ha mencionado|eva:forum_reply:ciro ha respondido en un tema que sigues', avisos())
check('la mención lleva al mensaje', q(`select link from user_notifications where type = 'forum_mention'`) === `/tema/${T}#mensaje-${p1}`)
limpia(); f(`update user_profiles set notification_prefs_disabled = '{forum_mention}' where username = 'dani'; update user_profiles set notification_prefs_disabled = '{forum_reply}' where username = 'eva'; insert into user_blocks (user_id, bloqueado) values ('${U.ane}', '${U.bea}')`)
post('bea', '@dani y @eva y @ciro', p1)
check('sin menciones sigue el tema; bloqueado no se entera; quien apaga respuestas recibe su mención', avisos() === 'ciro:forum_mention:bea te ha mencionado|dani:forum_reply:bea ha respondido en un tema que sigues|eva:forum_mention:bea te ha mencionado', avisos())
limpia(); post('bea', 'va', p1); check('a quien citas, que te cita', /ciro:forum_reply:bea te ha citado/.test(avisos()), avisos())
limpia(); post('bea', '@ane @bea @ciro @dani @eva @fran @fran'); check('se avisa a cinco menciones como mucho', !/fran/.test(avisos()), avisos())
f(`delete from user_blocks; update user_profiles set notification_prefs_disabled = '{}'`)
// La web de antes, guardada en un móvil, los pone también.
limpia(); post('ciro', 'hola')
const web = (para, tipo, titulo) => f(`set role authenticated; set prueba.uid = '${U.ciro}'; insert into user_notifications (recipient_id, type, title, link) values ('${U[para]}', '${tipo}', '${titulo}', '/tema/${T}')`)
const w = [web('ane', 'forum_reply', 'Te han respondido en el foro'), web('fran', 'new_follower', 'Nuevo seguidor'), web('fran', 'forum_reaction', 'Han reaccionado'), web('ane', 'forum_reply', 'Te han citado en el foro')]
check('los repetidos de la web de antes no entran, y sin error', w.every((x) => !x.status) && q('select count(*) from user_notifications') === '4' && !/fran/.test(avisos()), [avisos(), w.map((x) => x.stderr)])
web('fran', 'forum_reply', 'Te han citado en el foro'); web('fran', 'guide_comment', 'Nuevo comentario en tu guía'); check('citar a otro más y lo demás de la web sí entran', (avisos().match(/fran/g) || []).length === 2, avisos())
limpia(); const sigue = () => f(`insert into user_follows (follower_id, following_id) values ('${U.bea}', '${U.ane}')`), deja = () => f('delete from user_follows'); sigue(); deja(); sigue()
check('un seguidor avisa una vez aunque deje y vuelva', avisos() === 'ane:new_follower:bea te sigue' && q('select link from user_notifications') === '/usuario/bea', avisos())
limpia(); const reac = () => f(`insert into forum_post_reactions (post_id, user_id, kind) values ('${p1}', '${U.bea}', 'like')`); reac(); f('delete from forum_post_reactions'); reac(); check('una reacción también', avisos() === 'ciro:forum_reaction:bea ha reaccionado a tu mensaje', avisos())
limpia(); f(`insert into guide_comments (guide_id, author_id, body) values ('${T}', '${U.bea}', 'mira @fran')`); check('y una mención en el comentario de una guía', avisos() === 'fran:guide_comment:bea te ha mencionado en un comentario', avisos())
f('alter table user_notifications rename to otra'); check('si los avisos fallan, el mensaje se publica igual', /^[0-9a-f-]{36}$/.test(post('bea', 'hola'))); f('alter table otra rename to user_notifications')
// Mensajes.
f(`insert into conversations (id) values ('${SALA}'); insert into conversation_participants (conversation_id, user_id) values ('${SALA}', '${U.ane}'), ('${SALA}', '${U.bea}')`)
const msg = () => f(`insert into private_messages (conversation_id, sender_id, body) values ('${SALA}', '${U.ane}', 'hola')`), cola = () => q('select count(*) from iphone_cola')
msg(); check('sin iPhone ni navegador, nada en la cola', cola() === '0'); f(`insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ('https://e', '${U.bea}', 'a', 'b')`)
msg(); check('con los avisos puestos en un navegador, sí', cola() === '1', cola()); f(`update user_profiles set notification_prefs_disabled = '{private_message}'`); msg(); check('y si los apaga, no', cola() === '1')
for (const rol of ['anon', 'authenticated']) check(`${rol} no puede poner avisos a nadie`, /permission denied/.test(q(`set role ${rol}; select aviso_poner('${U.ane}', '${U.bea}', 'x', 'x', 'x', '/')`)))

console.log('── De noche ──')
const H = await import(`${RAIZ}/netlify/lib/avisos-horas.mjs`), tipos = ['trade_match', 'torneo_ronda', 'torneo_apertura', 'torneo_final', 'torneo_juez', 'forum_reply'], horas = Array.from({ length: 24 }, (_, i) => `2026-12-26T${String(i).padStart(2, '0')}:30:00Z`).concat(Array.from({ length: 24 }, (_, i) => `2026-07-01T${String(i).padStart(2, '0')}:59:00Z`))
const enBase = q(`select string_agg(aviso_suena_ya(t, h::timestamptz)::text, ',' order by i, j) from unnest(array['${horas.join("','")}']) with ordinality a(h, i), unnest(array['${tipos.join("','")}']) with ordinality b(t, j)`)
check('la base y la función callan a las mismas horas, en invierno y en verano', enBase === horas.flatMap((h) => tipos.map((t) => String(H.noEspera(t) || !H.esDeNoche(h)))).join(','), enBase)
q(`drop database if exists ${BD}`, 'postgres')
const { procesar } = await import(`${RAIZ}/netlify/functions/enviar-push.mjs`)
const env = { SUPABASE_SERVICE_ROLE_KEY: 'x', PUSH_VAPID_PRIVATE: 'y', APNS_KEY: 'k', APNS_KEY_ID: 'i', APNS_TEAM_ID: 't' }
const correr = async (ahora, avisos, cola = []) => {
  const nav = [], ap = [], pedido = [], marcados = []
  const rest = async (ruta, _c, o = {}) => {
    const t = ruta.split('?')[0]
    if (t === 'user_notifications') { if (o.method) { const m = ruta.match(/in\.\(([^)]*)/)[1].split(','); marcados.push(...m); return m.map((id) => ({ id })) } pedido.push(ruta); return avisos.filter((a) => !ruta.includes('like.torneo_') || (/^torneo_/.test(a.type) && !/apertura|final/.test(a.type))) }
    if (t === 'iphone_cola') return o.method ? cola.map((x) => ({ id: x.id })) : cola
    if (t === 'iphone_avisos') return [{ token: 'uno', user_id: 'u1' }]
    if (t === 'push_subscriptions') return o.method ? null : [{ endpoint: 'e', user_id: 'u1', p256dh: 'a', auth: 'b' }]
    if (t === 'site_settings') return [{ value: { clave: 'p' } }]
    if (t === 'tcg_cards') return [{ id: 'sv08-238', market: 'WEST', image_path: 'sv/sv08/238' }]
    return []
  }
  const r = await procesar({ env, rest, ahora: new Date(ahora), enviar: async (_s, x) => { nav.push(JSON.parse(x)) }, abrirApple: () => ({ mandar: async (_t, a) => { ap.push(a); return { estado: 200 } }, cerrar() {} }) })
  return { r, nav, ap, marcados }
}
const A = (id, type, created_at = '2026-12-26T02:00:00Z', x = {}) => ({ id, recipient_id: 'u1', type, title: `t${id}`, body: 'b', link: '/tema/1', created_at, ...x })
let c = await correr('2026-12-26T02:00:00Z', [A('1', 'new_follower'), A('2', 'torneo_ronda')], [{ id: 'm', user_id: 'u1', conversation_id: 'S', titulo: 'Ane', texto: 'hola', created_at: new Date().toISOString() }])
check('de noche suenan la ronda y el mensaje; el seguidor se queda sin marcar', c.nav.map((x) => x.title).join() === 'Ane,t2' && c.ap.map((x) => x.titulo).join() === 'Ane,t2' && c.marcados.join() === '2', c)
check('el mensaje lleva a su conversación, suena cada vez y no se pisa con otra', c.nav[0].link === 'https://pokedoc.es/mensajes?c=S' && c.nav[0].suena && c.nav[0].tag === 'c-S', c.nav[0])
c = await correr('2026-12-26T08:01:00Z', ['1', '2', '3', '4', '5'].map((i) => A(i, 'forum_reply')).concat(A('6', 'aviso_precio', '2026-12-26T08:00:05Z', { link: '/carta?id=sv08-238' })))
check('a las nueve, los cinco de la noche en uno y el de ahora suelto', c.nav.length === 2 && c.nav.some((x) => x.title === '5 cosas nuevas en PokeDoc' && x.link === 'https://pokedoc.es/avisos') && c.ap.length === 2 && c.marcados.length === 6, c.nav)
check('el de una carta lleva su foto', c.nav.some((x) => x.foto === 'https://assets.tcgdex.net/es/sv/sv08/238/low.webp' || /sv08\/238\/low\.webp$/.test(x.foto || '')), c.nav)
check('tres de la noche salen sueltos', (await correr('2026-12-26T08:00:00Z', ['1', '2', '3'].map((i) => A(i, 'forum_reply')))).nav.length === 3)
const tema = readFileSync(`${RAIZ}/js/tema.js`, 'utf8'), sw = readFileSync(`${RAIZ}/sw.js`, 'utf8')
check('la web ya no los pone', !/forum_reaction|Te han mencionado/.test(tema) && !/new_follower/.test(readFileSync(`${RAIZ}/js/usuario.js`, 'utf8') + readFileSync(`${RAIZ}/js/perfil-tienda.js`, 'utf8')))
check('con esa conversación delante no suena', /v\.focused && new URL\(v\.url\)\.searchParams\.get\('c'\) === c/.test(sw) && /renotify: Boolean\(datos\.suena\)/.test(sw))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
