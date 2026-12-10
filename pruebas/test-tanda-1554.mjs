// Tanda 1554 — Un torneo que no empieza (PINGU eligió lo recomendado de
// «Torneos que no empiezan»: «Mega bob» era el miércoles a las 00:00 y al día
// siguiente seguía con «Pedir plaza»). Se mira:
//   1. Lo puro (js/torneos/sin-empezar.js): cuándo está «sin empezar», cuándo
//      toca avisar a quien lo organiza (una hora pasada) y cuándo cancelarlo
//      (otro día en España), sin ligas ni torneos ya en juego.
//   2. El barredor: avisa al organizador UNA vez; al día siguiente lo cancela,
//      avisa a los apuntados con su texto y al organizador, marca
//      `cancel_notified_at` (el paso de siempre no repite «el organizador lo
//      ha cancelado») y no toca uno que justo se ha empezado.
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
const S = await import(`${REPO}/js/torneos/sin-empezar.js`)
const { procesar } = await import(`${REPO}/netlify/functions/torneos-barredor.mjs`)
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. Lo puro ──')
// «Mega bob»: miércoles 9 a las 00:00 de España (23:00 del 8 en UTC).
const mega = { id: 't1', slug: 'mega-bob', name: 'Mega bob', status: 'registration_open', format: 'standard', start_at: '2026-12-08T23:00:00Z', admin_id: 'org' }
const a = (iso) => new Date(iso)
check('antes de su hora no está «sin empezar»', !S.sinEmpezar(mega, a('2026-12-08T22:30:00Z')))
check('a su hora, sí; con las inscripciones cerradas, también', S.sinEmpezar(mega, a('2026-12-08T23:05:00Z')) && S.sinEmpezar({ ...mega, status: 'registration_closed' }, a('2026-12-08T23:05:00Z')))
check('…ni un borrador, ni uno en juego, ni una liga', !S.sinEmpezar({ ...mega, status: 'draft' }, a('2026-12-09T10:00:00Z')) && !S.sinEmpezar({ ...mega, status: 'in_progress' }, a('2026-12-09T10:00:00Z')) && !S.sinEmpezar({ ...mega, format: 'league' }, a('2026-12-09T10:00:00Z')))
check('a la media hora no se avisa; a la hora, sí', !S.tocaAvisarle(mega, a('2026-12-08T23:30:00Z')) && S.tocaAvisarle(mega, a('2026-12-09T00:01:00Z')))
check('el mismo día (en España) no se cancela, aunque en UTC ya sea otro', !S.tocaCancelarlo(mega, a('2026-12-09T22:30:00Z')))
check('…a medianoche de España del jueves, sí (y ya no se avisa)', S.tocaCancelarlo(mega, a('2026-12-09T23:00:00Z')) && !S.tocaAvisarle(mega, a('2026-12-09T23:00:00Z')))
check('el texto: la hora (aquí, la de España) y el día si no es hoy', S.textoSinEmpezar(mega, a('2026-12-09T08:00:00Z'), { zona: 'Europe/Madrid' }) === 'Sin empezar · debía ser a las 00:00' && S.textoSinEmpezar({ ...mega, start_at: '2026-12-08T17:00:00Z' }, a('2026-12-09T08:00:00Z'), { zona: 'Europe/Madrid' }) === 'Sin empezar · debía ser el martes 8 a las 18:00')

console.log('── 2. El barredor ──')
function mundo(t, { inscritos = [] } = {}) {
  const m = { tournaments: [t], tournament_registrations: inscritos.map((u) => ({ tournament_id: t.id, user_id: u, status: 'active' })), user_profiles: [{ id: 'org' }, ...inscritos.map((u) => ({ id: u }))], user_notifications: [], email_outbox: [], push_subscriptions: [], site_settings: [], rutas: [], campanas: [] }
  m.rest = async (ruta, _c, op = {}) => {
    m.rutas.push(`${op.method || 'GET'} ${ruta}`)
    const [tabla, q = ''] = ruta.split('?')
    const metodo = op.method || 'GET'
    if (metodo === 'POST') { const filas = JSON.parse(op.body); (Array.isArray(filas) ? filas : [filas]).forEach((f) => m[tabla]?.push(f)); if (tabla === 'user_notifications') m.campanas.push(...filas); return null }
    let filas = m[tabla] || []
    for (const [, col, val] of q.matchAll(/(?:^|&)(\w+)=eq\.([^&]+)/g)) filas = filas.filter((f) => String(f[col]) === decodeURIComponent(val))
    for (const [, col, val] of q.matchAll(/(?:^|&)(\w+)=neq\.([^&]+)/g)) filas = filas.filter((f) => String(f[col]) !== decodeURIComponent(val))
    for (const [, col] of q.matchAll(/(\w+)=is\.null/g)) filas = filas.filter((f) => f[col] == null)
    for (const [, col, val] of q.matchAll(/(\w+)=lte\.([^&]+)/g)) filas = filas.filter((f) => f[col] != null && new Date(f[col]) <= new Date(decodeURIComponent(val)))
    for (const [, col, val] of q.matchAll(/(\w+)=lt\.([^&]+)/g)) filas = filas.filter((f) => f[col] != null && new Date(f[col]) < new Date(decodeURIComponent(val)))
    for (const [, col, val] of q.matchAll(/(\w+)=gte\.([^&]+)/g)) filas = filas.filter((f) => f[col] != null && new Date(f[col]) >= new Date(decodeURIComponent(val)))
    for (const [, col, vs] of q.matchAll(/(\w+)=in\.\(([^)]*)\)/g)) { const s = new Set(vs.split(',')); filas = filas.filter((f) => s.has(String(f[col]))) }
    if (metodo === 'PATCH') { filas.forEach((f) => Object.assign(f, JSON.parse(op.body))); return /return=representation/.test(op.headers?.prefer || '') ? filas : null }
    if (metodo === 'DELETE') return null
    return filas
  }
  return m
}
const env = { SUPABASE_SERVICE_ROLE_KEY: 'k' }
{
  const m = mundo({ ...mega })
  await procesar({ env, rest: m.rest, ahora: a('2026-12-08T23:30:00Z') }).catch((e) => check('no revienta', false, e.stack))
  check('a la media hora, nada', m.campanas.length === 0 && m.tournaments[0].status === 'registration_open')
  const r = await procesar({ env, rest: m.rest, ahora: a('2026-12-09T00:05:00Z') }).catch((e) => check('no revienta', false, e.stack))
  const al = m.campanas.filter((c) => c.type === 'torneo_sin_empezar')
  check('a la hora, la campanita al organizador: «Mega bob debía empezar a las 00:00»', al.length === 1 && al[0].recipient_id === 'org' && al[0].title === 'Mega bob debía empezar a las 00:00' && /torneo\?slug=mega-bob/.test(al[0].link) && r?.avisosSinEmpezar === 1, JSON.stringify(al))
  await procesar({ env, rest: m.rest, ahora: a('2026-12-09T00:06:00Z') })
  check('  …una sola vez', m.campanas.filter((c) => c.type === 'torneo_sin_empezar').length === 1)
  check('  …y sigue abierto', m.tournaments[0].status === 'registration_open')
}
{
  const m = mundo({ ...mega }, { inscritos: ['ana', 'luis'] })
  const r = await procesar({ env, rest: m.rest, ahora: a('2026-12-09T23:01:00Z') }).catch((e) => check('no revienta', false, e.stack))
  const t = m.tournaments[0]
  check('al acabar el día: cancelado y con `cancel_notified_at`', t.status === 'cancelled' && Boolean(t.cancel_notified_at) && r?.cancelSolos === 1, JSON.stringify(t))
  const ins = m.campanas.filter((c) => c.type === 'torneo_cancelado')
  check('  …los apuntados lo saben: «No llegó a empezar…»', ins.length === 2 && ins.every((c) => /No llegó a empezar/.test(c.body)), JSON.stringify(ins.map((c) => c.body)))
  check('  …y el organizador también', m.campanas.some((c) => c.type === 'torneo_sin_empezar' && c.recipient_id === 'org' && /cancelado solo/.test(c.title)))
  check('  …y su correo a los apuntados', m.email_outbox.length === 2, m.email_outbox.length)
  await procesar({ env, rest: m.rest, ahora: a('2026-12-09T23:02:00Z') })
  check('  …y el paso de siempre no repite «el organizador lo ha cancelado»', m.campanas.filter((c) => c.type === 'torneo_cancelado').length === 2)
}
{
  const m = mundo({ ...mega, start_at: '2026-11-20T18:00:00Z' }, { inscritos: ['ana'] })
  await procesar({ env, rest: m.rest, ahora: a('2026-12-10T10:00:00Z') })
  check('uno colgado de hace semanas se cancela sin avisar a nadie', m.tournaments[0].status === 'cancelled' && Boolean(m.tournaments[0].cancel_notified_at) && m.campanas.length === 0 && m.email_outbox.length === 0, JSON.stringify(m.campanas))
}
{
  const m = mundo({ ...mega, format: 'league' })
  await procesar({ env, rest: m.rest, ahora: a('2026-12-10T10:00:00Z') })
  check('una liga no se toca', m.tournaments[0].status === 'registration_open' && m.campanas.length === 0)
  check('  …ni se pide (format=neq.league)', m.rutas.some((x) => /tournaments\?status=in\.\(registration_open,registration_closed\)&format=neq\.league/.test(x)))
}
{
  const m = mundo({ ...mega })
  const rest = m.rest
  m.rest = async (ruta, c, op = {}) => { if (op.method === 'PATCH' && /status=in\.\(registration_open/.test(ruta)) { m.tournaments[0].status = 'in_progress'; return [] } return rest(ruta, c, op) }
  await procesar({ env, rest: m.rest, ahora: a('2026-12-10T10:00:00Z') })
  check('si justo lo han empezado, no se cancela ni se avisa', m.tournaments[0].status === 'in_progress' && m.campanas.length === 0)
}
console.log(fails ? `❌ ${fails} FALLAN` : '✅ TODO BIEN')
process.exit(fails ? 1 : 0)
