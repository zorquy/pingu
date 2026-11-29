// Tanda 1491 — Los correos del ciclo: la bienvenida (y su «tu primera racha»
// a los tres días), «Te echamos de menos» a las tres semanas y «Tu mes en
// cartas» el día 1 (PINGU: «el bloque 1 de correos… para adelante»).
//   1. Lo puro: la hora de Madrid, los meses, lo suyo de la vuelta y del mes.
//   2. Los cuatro correos se pintan con su mascota, su botón y su baja.
//   3. La función encola lo que toca, a quien toca y una sola vez (con un doble
//      de PostgREST que filtra de verdad).
//   4. Las casillas de Ajustes, la baja de un clic, el semáforo y los GIF.
import { readFileSync, statSync } from 'node:fs'

let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const RAIZ = process.env.RAIZ || process.env.PD_RAIZ || '/home/user/pingu'
const C = await import(`${RAIZ}/netlify/functions/correos-ciclo.mjs`)
const E = await import(`${RAIZ}/js/email-plantilla.js`)

console.log('\n── 1. Lo puro ──')
{
  const m = C.enMadrid(new Date('2026-12-01T08:30:00Z'))
  check('Madrid: el 1 de diciembre a las 9 (UTC+1 en invierno)', m.dia === '2026-12-01' && m.hora === 9 && m.diaDelMes === 1 && m.mes === '2026-12', JSON.stringify(m))
  check('  …y en verano UTC+2', C.enMadrid(new Date('2026-07-10T16:10:00Z')).hora === 18)
  check('el mes de antes cruza el año', C.mesAnterior('2027-01') === '2026-12' && C.mesAnterior('2026-12') === '2026-11')
  check('el último día de cada mes', C.ultimoDiaDe('2026-11') === '2026-11-30' && C.ultimoDiaDe('2027-02') === '2027-02-28' && C.ultimoDiaDe('2028-02') === '2028-02-29')
  const v = C.loSuyoDeLaVuelta({
    ultimaVisita: '2026-11-01',
    fotos: [{ dia: '2026-10-30', valor: 100 }, { dia: '2026-11-01', valor: 500 }, { dia: '2026-11-20', valor: 518.4 }],
    deseos: [{ card_id: 'a' }, { card_id: 'b' }, { card_id: 'c' }, { card_id: 'a' }],
    precios: new Map([['a', { cm_avg7: 8, cm_avg30: 10 }], ['b', { cm_avg7: 9.5, cm_avg30: 10 }], ['c', { cm_avg7: 6, cm_avg30: 10 }]]),
  })
  check('vuelta: el cambio cuenta DESDE la última visita (no la foto de antes)', v.cambio === 18.4 && v.valor === 518.4, JSON.stringify(v))
  check('  …las bajadas son las de 10 % o más, sin repetir y de más a menos', v.bajadas.map((b) => `${b.card_id}${b.pct}`).join() === 'c-40,a-20', JSON.stringify(v.bajadas))
  check('  …con una sola foto no hay cambio', C.loSuyoDeLaVuelta({ ultimaVisita: '2026-11-01', fotos: [{ dia: '2026-11-05', valor: 9 }] }).cambio === null)
  check('hay algo suyo: subida de 1 € o una bajada; si no, nada', C.hayAlgoSuyo({ cambio: 1 }) && C.hayAlgoSuyo({ cambio: 0, bajadas: [{}] }) && !C.hayAlgoSuyo({ cambio: 0.5, bajadas: [] }) && !C.hayAlgoSuyo({ cambio: -30, bajadas: [] }))
  const mes = C.loSuyoDelMes({
    fin: { valor: 1284, copias: 300 },
    inicio: { valor: 1212, copias: 253 },
    cartas: ['me01-1', 'me01-2', 'me01-3', 'me01-4', 'me01-5', 'me01-6', 'me01-7', 'me01-8', 'me01-9', 'me01-10', 'me01-10', 'sv06-130', 'tcggo-81961'],
    precios: new Map([['me01-3', { cm_avg7: 13.2, cm_avg30: 10 }], ['sv06-130', { cm_avg7: 4, cm_avg30: 2 }], ['me01-4', { cm_avg7: 1.9, cm_avg30: 1 }]]),
    sets: new Map([['me01', { name: 'Mega Evolución', card_count_official: 132 }], ['sv06', { name: 'Máscaras del Crepúsculo', card_count_official: 167 }]]),
  })
  check('mes: valor, cambio, % y cartas nuevas (copias de fin menos las del principio)', mes.valor === 1284 && mes.cambio === 72 && mes.pct === 6 && mes.nuevas === 47, JSON.stringify(mes))
  check('  …la estrella es la que más sube de las de 2 € o más (Dragapult, +100 %; no la de 1 €)', mes.estrella?.card_id === 'sv06-130' && mes.estrella.pct === 100, JSON.stringify(mes.estrella))
  check('  …la expansión, con 10 distintas o más (Mega Evolución, 10 de 132; sv06 con una no cuenta)', mes.expansion?.nombre === 'Mega Evolución' && mes.expansion.tengo === 10 && mes.expansion.total === 132, JSON.stringify(mes.expansion))
  check('  …sin foto del principio de mes, todas son nuevas y no hay %', (() => { const x = C.loSuyoDelMes({ fin: { valor: 50, copias: 20 } }); return x.nuevas === 20 && x.pct === null && x.cambio === null })())
}

console.log('\n── 2. Los cuatro correos ──')
for (const tipo of ['bienvenida', 'bienvenida_racha', 'vuelve', 'tu_mes']) {
  const ej = E.EJEMPLOS_DE_CORREO.find((e) => e.type === tipo)
  check(`${tipo}: está en los ejemplos del panel`, Boolean(ej))
  if (!ej) continue
  const r = E.renderFilaDeCola(ej, { siteUrl: 'https://pokedoc.es', unsubscribeUrl: 'https://pokedoc.es/baja-correo?t=x&tipo=' + tipo })
  check(`  …asunto «${r.subject}»`, r.subject === ej.subject, r.subject)
  check('  …la mascota animada en la cabecera, con su dirección entera', /<img src="https:\/\/pokedoc\.es\/assets\/correo\/mascota-[a-z]+\.gif"/.test(r.html))
  check('  …su botón con su verbo y la dirección escrita debajo', r.html.includes(`>${E.textosDeTipo(tipo).cta}</a>`) && /Si el botón no te funciona/.test(r.html))
  check('  …el pie con el motivo y la baja', r.html.includes(E.textosDeTipo(tipo).pie.slice(0, 30)) && r.html.includes('baja-correo?t=x'))
  check('  …y en texto, sin «undefined» ni «NaN»', r.text.length > 80 && !/undefined|NaN|null/.test(r.text + r.html.replace(/https?:[^"]+/g, '')), r.text.slice(0, 200))
}
{
  const ej = E.EJEMPLOS_DE_CORREO.find((e) => e.type === 'vuelve')
  const r = E.renderFilaDeCola(ej, { siteUrl: 'https://pokedoc.es' })
  check('vuelve: las cartas que bajan con su foto y su % (−12 %)', /Umbreon ex/.test(r.html) && /−12 %/.test(r.html) && /low\.png/.test(r.html))
  const m = E.renderFilaDeCola(E.EJEMPLOS_DE_CORREO.find((e) => e.type === 'tu_mes'), { siteUrl: 'https://pokedoc.es' })
  check('tu_mes: la cabecera en el oro de Colección, la estrella (+32 %) y la barra de la expansión (82 %)', /background-color:#6b4404/.test(m.html) && /\+32 %/.test(m.html) && /82 % · 154 de 188/.test(m.html))
  check('asuntos: la vuelta con lo suyo; sin nada, el genérico', E.asuntoDeVuelta({ cambio: 18.4 }) === 'Tu colección ha subido 18 € mientras no estabas' && E.asuntoDeVuelta({ bajadas: [1, 2] }) === '2 cartas de tu lista han bajado de precio' && E.asuntoDeVuelta({ bajadas: [1] }) === 'Una carta de tu lista ha bajado de precio')
  check('  …y el mes, con el punto de los miles y sin cartas si no hay', E.asuntoDelMes({ mes: '2026-11', valor: 1284, nuevas: 47 }) === 'Tu noviembre: 1.284 € y 47 cartas nuevas' && E.asuntoDelMes({ mes: '2026-12', valor: 30, nuevas: 0 }) === 'Tu diciembre: 30 €')
  const propio = E.renderFilaDeCola({ type: 'bienvenida', preview: JSON.stringify({ nombre: 'Ana' }), subject: 'x' }, { siteUrl: 'https://pokedoc.es', textos: { bienvenida: { asunto: '{asunto} 🎉', cta: 'Vamos allá' } } })
  check('los textos del equipo (correo_textos) mandan también aquí', propio.subject === 'Te damos la bienvenida a PokeDoc, Ana 🎉' && />Vamos allá</.test(propio.html))
  const roto = E.renderFilaDeCola({ type: 'vuelve', subject: 'Hola', preview: 'no es json', link: '/' }, { siteUrl: 'https://pokedoc.es' })
  check('una fila del ciclo con el preview roto cae al genérico (no rompe la cola)', roto.subject === 'Hola' && roto.html.includes('Volver a PokeDoc'))
}

console.log('\n── 3. La función ──')
// Un doble de PostgREST: filtra las filas de verdad (eq, gte, gt, lte, lt, in, not.is) y apunta lo que se escribe.
function base(tablas) {
  const escritas = []
  const valorDe = (v) => decodeURIComponent(v)
  async function rest(ruta, _clave, opciones = {}) {
    const [tabla, q = ''] = ruta.split('?')
    if (opciones.method === 'POST') { escritas.push({ tabla, filas: JSON.parse(opciones.body) }); return null }
    let filas = [...(tablas[tabla] || [])]
    let limit = Infinity, offset = 0
    for (const par of q.split('&').filter(Boolean)) {
      const i = par.indexOf('=')
      const k = par.slice(0, i), v = par.slice(i + 1)
      if (k === 'select' || k === 'order') continue
      if (k === 'limit') { limit = Number(v); continue }
      if (k === 'offset') { offset = Number(v); continue }
      const [op, ...resto] = v.split('.')
      const arg = valorDe(resto.join('.'))
      const cmp = (x) => (x == null ? null : String(x))
      filas = filas.filter((f) => {
        const x = cmp(f[k])
        if (op === 'eq') return x === arg
        if (op === 'gte') return x != null && x >= arg
        if (op === 'gt') return x != null && Number(x) > Number(arg)
        if (op === 'lte') return x != null && x <= arg
        if (op === 'lt') return x != null && x < arg
        if (op === 'neq') return x !== arg
        if (op === 'in') return arg.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, '')).includes(x)
        if (op === 'not' && arg === 'is.true') return f[k] !== true
        return true
      })
    }
    return filas.slice(offset, offset + limit)
  }
  return { rest, escritas, encolados: () => escritas.filter((e) => e.tabla === 'email_outbox').flatMap((e) => e.filas) }
}
const env = { SUPABASE_SERVICE_ROLE_KEY: 'x' }
check('sin la clave no hace nada y lo dice', /sin SUPABASE_SERVICE_ROLE_KEY/.test((await C.procesar({ env: {} })).saltado))
{
  // Domingo 29 de noviembre de 2026, 10:23 en Madrid.
  const ahora = new Date('2026-11-29T09:23:00Z')
  const hace = (h) => new Date(ahora - h * 3600e3).toISOString()
  const b = base({
    user_profiles: [
      { id: 'u-nueva', tipo: 'persona', username: 'ana', display_name: 'Ana', created_at: hace(5), notification_email_disabled: [] },
      { id: 'u-sinconfirmar', tipo: 'persona', username: 'bea', created_at: hace(2), notification_email_disabled: [] },
      { id: 'u-yatiene', tipo: 'persona', username: 'cris', created_at: hace(30), notification_email_disabled: [] },
      { id: 'u-tienda', tipo: 'tienda', username: 'tienda', created_at: hace(3), notification_email_disabled: [] },
      { id: 'u-vieja', tipo: 'persona', username: 'dani', created_at: hace(24 * 10), notification_email_disabled: [] },
      { id: 'u-apagada', tipo: 'persona', username: 'eva', created_at: hace(1), notification_email_disabled: ['bienvenida'] },
    ],
    email_outbox: [{ recipient_id: 'u-yatiene', type: 'bienvenida', status: 'sent', thread_key: 'bienvenida:u-yatiene' }],
  })
  const r = await C.procesar({ env, rest: b.rest, ahora, confirmado: async (id) => id !== 'u-sinconfirmar' })
  const enc = b.encolados()
  check('bienvenida: a la cuenta nueva y confirmada, y a nadie más', enc.length === 1 && enc[0].recipient_id === 'u-nueva' && enc[0].type === 'bienvenida', JSON.stringify(enc.map((f) => f.recipient_id)))
  check('  …con su asunto, su nombre en el JSON, enlace y su llave de una vez', enc[0]?.subject === 'Te damos la bienvenida a PokeDoc, Ana' && JSON.parse(enc[0].preview).nombre === 'Ana' && enc[0].link === '/retos' && enc[0].thread_key === 'bienvenida:u-nueva')
  check('  …a las 10 no toca ni la racha ni la vuelta, y el 29 no es día del mes', r.encolados.bienvenida === 1 && !('vuelve' in r.encolados) && !('tu_mes' in r.encolados), JSON.stringify(r))
  check('  …y apunta su estado para el semáforo', b.escritas.some((e) => e.tabla === 'scrydex_estado' && e.filas[0].clave === 'correos_ciclo' && e.filas[0].valor.encolados.bienvenida === 1))
  // La pasada siguiente, con la fila ya en la cola, no repite.
  const b2 = base({ user_profiles: [{ id: 'u-nueva', tipo: 'persona', username: 'ana', created_at: hace(5), notification_email_disabled: [] }], email_outbox: [{ recipient_id: 'u-nueva', type: 'bienvenida', status: 'pending' }] })
  await C.procesar({ env, rest: b2.rest, ahora, confirmado: async () => true })
  check('  …la pasada siguiente no repite', b2.encolados().length === 0)
}
{
  // El mismo domingo a las 18:23 de Madrid: la racha y la vuelta.
  const ahora = new Date('2026-11-29T17:23:00Z')
  const dia = (d) => new Date(ahora - d * 86400e3).toISOString().slice(0, 10)
  const b = base({
    user_profiles: [
      { id: 'u-3dias', tipo: 'persona', username: 'fran', created_at: `${dia(4)}T10:00:00Z`, last_active_date: dia(4), notification_email_disabled: [] },
      { id: 'u-volvio', tipo: 'persona', username: 'gema', created_at: `${dia(4)}T10:00:00Z`, last_active_date: dia(1), notification_email_disabled: [] },
      { id: 'u-sinbienvenida', tipo: 'persona', username: 'hugo', created_at: `${dia(4)}T10:00:00Z`, last_active_date: null, notification_email_disabled: [] },
      { id: 'u-fuera', tipo: 'persona', username: 'ines', created_at: '2025-01-01T00:00:00Z', last_active_date: dia(23), notification_email_disabled: [] },
      { id: 'u-fuera-nada', tipo: 'persona', username: 'juan', created_at: '2025-01-01T00:00:00Z', last_active_date: dia(22), notification_email_disabled: [] },
      { id: 'u-fuera-reciente', tipo: 'persona', username: 'kike', created_at: '2025-01-01T00:00:00Z', last_active_date: dia(25), notification_email_disabled: [] },
      { id: 'u-fuera-apagado', tipo: 'persona', username: 'lola', created_at: '2025-01-01T00:00:00Z', last_active_date: dia(24), notification_email_disabled: ['vuelve'] },
      { id: 'u-hace-un-ano', tipo: 'persona', username: 'mar', created_at: '2025-01-01T00:00:00Z', last_active_date: dia(300), notification_email_disabled: [] },
    ],
    email_outbox: [
      { recipient_id: 'u-3dias', type: 'bienvenida', status: 'sent' },
      { recipient_id: 'u-volvio', type: 'bienvenida', status: 'sent' },
      { recipient_id: 'u-fuera-reciente', type: 'vuelve', created_at: new Date(ahora - 30 * 86400e3).toISOString() },
    ],
    user_collection_value: [
      { user_id: 'u-fuera', dia: dia(23), valor: 500 }, { user_id: 'u-fuera', dia: dia(1), valor: 520 },
      { user_id: 'u-fuera-nada', dia: dia(22), valor: 80 }, { user_id: 'u-fuera-nada', dia: dia(1), valor: 79 },
      { user_id: 'u-fuera-reciente', dia: dia(25), valor: 10 }, { user_id: 'u-fuera-reciente', dia: dia(1), valor: 900 },
    ],
    user_wants: [{ user_id: 'u-fuera', card_id: 'sv08.5-161' }, { user_id: 'u-fuera-nada', card_id: 'sv01-1' }],
    tcg_card_prices: [{ card_id: 'sv08.5-161', cm_avg7: 88, cm_avg30: 100 }, { card_id: 'sv01-1', cm_avg7: 1, cm_avg30: 1 }],
    tcg_cards: [{ id: 'sv08.5-161', name: 'Umbreon ex', name_es: 'Umbreon ex', image_path: 'en/sv/sv08.5/161', market: 'WEST', set_id: 'sv08.5', local_id: '161' }],
    guides: [{ title: 'Cómo montar tu primer mazo', slug: 'primer-mazo', kind: 'guide', review_status: 'approved', published_at: `${dia(10)}T10:00:00Z` }],
    tcg_sets: [],
  })
  const r = await C.procesar({ env, rest: b.rest, ahora, confirmado: async () => true })
  const enc = b.encolados()
  const racha = enc.filter((f) => f.type === 'bienvenida_racha')
  check('racha (18 h): solo a quien no ha vuelto y ya tuvo su bienvenida', racha.length === 1 && racha[0].recipient_id === 'u-3dias' && racha[0].subject === 'fran, tu primera racha te espera', JSON.stringify(racha.map((f) => f.recipient_id)))
  const vuelve = enc.filter((f) => f.type === 'vuelve')
  check('vuelve (18 h): solo a quien tiene algo suyo, no le escribimos hace 60 días y no lo apagó', vuelve.length === 1 && vuelve[0].recipient_id === 'u-fuera', JSON.stringify(vuelve.map((f) => f.recipient_id)) + JSON.stringify(r.fallos))
  const carga = vuelve[0] ? JSON.parse(vuelve[0].preview) : {}
  check('  …con lo suyo: +20 €, la carta que baja con su foto (−12 %), la guía nueva desde su visita', carga.cambio === 20 && carga.bajadas?.[0]?.pct === -12 && /161\/low\.png$/.test(carga.bajadas?.[0]?.imagen) && carga.guias === 1, JSON.stringify(carga))
  check('  …y el asunto dice lo suyo', vuelve[0]?.subject === 'Tu colección ha subido 20 € mientras no estabas')
  check('  …a quien lleva un año fuera no se le escribe (ventana de 21 a 28 días)', !enc.some((f) => f.recipient_id === 'u-hace-un-ano'))
}
{
  // El 1 de diciembre a las 10:23: «Tu noviembre».
  const ahora = new Date('2026-12-01T09:23:00Z')
  const muchas = Array.from({ length: 12 }, (_, i) => ({ user_id: 'u-col', card_id: `me01-${i + 1}` }))
  const b = base({
    user_profiles: [
      { id: 'u-col', tipo: 'persona', created_at: '2025-01-01T00:00:00Z', notification_email_disabled: [] },
      { id: 'u-tienda', tipo: 'tienda', created_at: '2025-01-01T00:00:00Z', notification_email_disabled: [] },
      { id: 'u-nomes', tipo: 'persona', created_at: '2025-01-01T00:00:00Z', notification_email_disabled: ['tu_mes'] },
    ],
    user_collection_value: [
      { user_id: 'u-col', dia: '2026-10-31', valor: 1212, copias: 253 }, { user_id: 'u-col', dia: '2026-11-30', valor: 1284, copias: 300 },
      { user_id: 'u-tienda', dia: '2026-11-30', valor: 9000, copias: 900 },
      { user_id: 'u-nomes', dia: '2026-11-30', valor: 50, copias: 40 },
      { user_id: 'u-poca', dia: '2026-11-30', valor: 5, copias: 3 },
    ],
    email_outbox: [],
    user_collection: [...muchas, { user_id: 'u-col', card_id: 'sv03.5-199' }],
    tcg_card_prices: [{ card_id: 'sv03.5-199', cm_avg7: 118, cm_avg30: 89.4 }, { card_id: 'me01-3', cm_avg7: 2.2, cm_avg30: 2.1 }],
    tcg_sets: [{ id: 'me01', name: 'Mega Evolución', card_count_official: 132 }],
    tcg_cards: [{ id: 'sv03.5-199', name: 'Charizard ex', name_es: 'Charizard ex', image_path: 'en/sv/sv03.5/199', market: 'WEST', set_id: 'sv03.5', local_id: '199' }],
  })
  const r = await C.procesar({ env, rest: b.rest, ahora, confirmado: async () => true })
  const mes = b.encolados().filter((f) => f.type === 'tu_mes')
  check('tu_mes (día 1): solo a la persona con colección que lo quiere (ni la tienda, ni quien lo apagó, ni quien tiene 3 cartas)', mes.length === 1 && mes[0].recipient_id === 'u-col', JSON.stringify(mes.map((f) => f.recipient_id)) + JSON.stringify(r.fallos))
  const c = mes[0] ? JSON.parse(mes[0].preview) : {}
  check('  …con el mes de noviembre, su valor, cambio, % y 47 nuevas', c.mes === '2026-11' && c.valor === 1284 && c.cambio === 72 && c.pct === 6 && c.nuevas === 47, JSON.stringify(c))
  check('  …su estrella con foto (Charizard ex, +32 %) y su expansión (Mega Evolución, 12 de 132)', c.estrella?.nombre === 'Charizard ex' && c.estrella.pct === 32 && /199\/low\.png$/.test(c.estrella.imagen) && c.expansion?.nombre === 'Mega Evolución' && c.expansion.tengo === 12, JSON.stringify(c.estrella) + JSON.stringify(c.expansion))
  check('  …asunto y llave del mes', mes[0]?.subject === 'Tu noviembre: 1.284 € y 47 cartas nuevas' && mes[0]?.thread_key === 'mes:2026-11')
  // Con la fila ya en la cola, la hora siguiente no repite.
  const b2 = base({ ...Object.fromEntries(['user_profiles', 'user_collection_value', 'user_collection', 'tcg_card_prices', 'tcg_sets', 'tcg_cards'].map((t) => [t, []])), user_collection_value: [{ user_id: 'u-col', dia: '2026-11-30', valor: 1284, copias: 300 }], user_profiles: [{ id: 'u-col', tipo: 'persona' }], email_outbox: [{ recipient_id: 'u-col', type: 'tu_mes', thread_key: 'mes:2026-11' }] })
  await C.procesar({ env, rest: b2.rest, ahora: new Date('2026-12-01T10:23:00Z'), confirmado: async () => true })
  check('  …la hora siguiente no repite', b2.encolados().filter((f) => f.type === 'tu_mes').length === 0)
  // Un fallo de una pasada no tumba las demás y va al estado.
  const b3 = base({ user_profiles: [] })
  const rest3 = async (ruta, k, o) => { if (ruta.startsWith('user_collection_value')) throw new Error('Supabase 500: caída'); return b3.rest(ruta, k, o) }
  const r3 = await C.procesar({ env, rest: rest3, ahora, confirmado: async () => true })
  check('un fallo de «tu mes» se apunta en el estado y la bienvenida sale igual', r3.fallos.tu_mes && 'bienvenida' in r3.encolados && b3.escritas.some((e) => e.tabla === 'scrydex_estado' && /tu_mes: Supabase 500/.test(e.filas[0].valor.ultimoError?.motivo || '')))
}

console.log('\n── 4. Lo de alrededor ──')
{
  const n = readFileSync(`${RAIZ}/js/notifications.js`, 'utf8')
  check('Ajustes: casillas para «vuelve» y «tu_mes»', /^\s+vuelve: '/m.test(n) && /^\s+tu_mes: '/m.test(n))
  const baja = readFileSync(`${RAIZ}/netlify/functions/baja-correo.mjs`, 'utf8')
  check('la baja de un clic conoce los cuatro (si no, apagaría TODOS los correos)', ['bienvenida', 'bienvenida_racha', 'vuelve', 'tu_mes'].every((t) => new RegExp(`^\\s+${t}: '`, 'm').test(baja)))
  const sem = readFileSync(`${RAIZ}/admin/js/semaforo.js`, 'utf8')
  check('el semáforo de /admin lee su estado', /\['correos_ciclo',/.test(sem))
  for (const g of ['saludar', 'triste', 'bailar']) {
    const p = `${RAIZ}/assets/correo/mascota-${g}.gif`
    let t = 0
    try { t = statSync(p).size } catch {}
    check(`GIF ${g}: existe y pesa menos de 250 KB`, t > 10000 && t < 250 * 1024, t)
  }
  const fn = readFileSync(`${RAIZ}/netlify/functions/correos-ciclo.mjs`, 'utf8')
  check('la función va cada hora (a los 23)', /schedule: '23 \* \* \* \*'/.test(fn))
}

console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
