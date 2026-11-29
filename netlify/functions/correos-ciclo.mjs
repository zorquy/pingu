// Los correos del CICLO (tanda 1491, PINGU con la propuesta «Más gente en
// PokeDoc»: «el bloque 1 de correos… para adelante, súbelo y así mañana ya se
// empiezan a ejecutar»). Cada hora ENCOLA en `email_outbox`; el envío lo hace
// send-emails, como todo, con su baja de un clic. Cuatro correos:
//
//   · bienvenida: al crear la cuenta (en cuanto la confirma). Una vez.
//   · bienvenida_racha: a los tres días, si no ha vuelto. Una vez.
//   · vuelve: a las tres semanas sin entrar, con lo SUYO (lo que ha subido su
//     colección, los deseos que han bajado). Sin nada suyo, no sale; y como
//     mucho uno cada 60 días.
//   · tu_mes: los días 1 a 5, a quien tiene colección: su valor, cuánto ha
//     cambiado, las cartas nuevas, su estrella y su expansión más avanzada.
//
// Cada uno se deduplica por `thread_key` en la propia cola, así que si la
// función corre dos veces no repite nada. Los frenos: la bienvenida mira solo
// las últimas 72 horas; racha y vuelta van una vez al día (a las 18 de
// Madrid); el mes, MES_POR_PASADA personas por hora, de 9 a 22, los días 1 a 5. Todo
// lee nuestra base: cero peticiones a APIs de pago.
//
// VARIABLES DE ENTORNO: SUPABASE_SERVICE_ROLE_KEY. Sin ella, no hace nada.

import { rutaDeCarta, urlDeImagen } from '../../js/carta-ruta.js'
import { nombreDeCarta } from '../../js/catalogo-series.js'
import { asuntoDeBienvenida, asuntoDeRacha, asuntoDeVuelta, asuntoDelMes } from '../../js/email-plantilla.js'
import { haBajado } from './lunes.mjs'
import { todas } from './resumen-semanal.mjs'

const SUPABASE_URL = 'https://zqamujmfavwrsqlgbead.supabase.co'
const HORA_DE_LA_TARDE = 18
export const CLAVE_ESTADO = 'correos_ciclo'
// «Tu mes»: personas por pasada (cada una pide sus cartas y sus precios).
export const MES_POR_PASADA = 15
// Una función programada muere a los 30 s: el mes para a los 18 y sigue en la siguiente.
const PRESUPUESTO_MS = 18000
const DIA = 86400e3

function servicio(clave) {
  return { apikey: clave, authorization: `Bearer ${clave}`, 'content-type': 'application/json' }
}
async function restReal(ruta, clave, opciones = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, { ...opciones, headers: { ...servicio(clave), ...(opciones.headers || {}) } })
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res.status === 204 ? null : res.json()
}
// La dirección vive en auth.users: ¿ha confirmado ya su correo? (send-emails
// no le escribe a quien no lo ha hecho, y la bienvenida se perdería).
async function confirmadoReal(id, clave) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, { headers: servicio(clave) })
  if (!res.ok) return false
  const u = await res.json()
  return Boolean(u?.email && (u.email_confirmed_at || u.confirmed_at))
}

const lista = (ids) => ids.map((s) => `"${encodeURIComponent(s)}"`).join(',')
const trozos = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))
export const diaUtc = (d) => new Date(d).toISOString().slice(0, 10)
const nombreDe = (p) => String(p?.display_name || p?.username || '').trim()
const apagado = (p, ...tipos) => tipos.some((t) => (p?.notification_email_disabled || []).includes(t))

// La hora, el día y el mes en Madrid (las horas de los correos son de aquí).
export function enMadrid(ahora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(ahora).map((x) => [x.type, x.value]))
  return { dia: `${p.year}-${p.month}-${p.day}`, mes: `${p.year}-${p.month}`, diaDelMes: Number(p.day), hora: Number(p.hour) }
}
export function mesAnterior(mes) {
  const [a, m] = String(mes).split('-').map(Number)
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
}
export function ultimoDiaDe(mes) {
  const [a, m] = String(mes).split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)
}

// Una carta con su foto en PNG (el Outlook de escritorio no pinta WebP) y su ruta.
export function cartaDeCorreo(c, pct, precio = null) {
  if (!c?.image_path) return null
  return { nombre: nombreDeCarta(c), ruta: rutaDeCarta(c), imagen: String(urlDeImagen(c.image_path, 'low', c.market) || '').replace(/\.webp$/, '.png'), pct, ...(precio ? { precio } : {}) }
}

// ── La vuelta: lo de cada persona, puro ──
// `fotos` son las de `user_collection_value` desde su última visita: el
// cambio es la última menos la primera DESDE ese día. `bajadas`, sus deseos
// que bajan (haBajado, la del lunes), con cuánto.
export function loSuyoDeLaVuelta({ ultimaVisita, fotos = [], deseos = [], precios = new Map() }) {
  const desde = fotos.filter((f) => String(f.dia) >= String(ultimaVisita)).sort((a, b) => String(a.dia).localeCompare(String(b.dia)))
  let cambio = null
  let valor = null
  if (desde.length >= 2) {
    cambio = Math.round((Number(desde.at(-1).valor) - Number(desde[0].valor)) * 100) / 100
    valor = Math.round(Number(desde.at(-1).valor) * 100) / 100
  }
  const bajadas = []
  for (const d of deseos) {
    const p = precios.get(d.card_id)
    if (!p || !haBajado(p)) continue
    bajadas.push({ card_id: d.card_id, pct: Math.round((Number(p.cm_avg7) / Number(p.cm_avg30) - 1) * 100) })
  }
  bajadas.sort((a, b) => a.pct - b.pct)
  return { cambio, valor, bajadas: [...new Map(bajadas.map((b) => [b.card_id, b])).values()].slice(0, 3) }
}
export const hayAlgoSuyo = (s) => Number(s?.cambio) >= 1 || (s?.bajadas || []).length > 0

// ── El mes: lo de cada persona, puro ──
// `cartas` son sus card_id; `precios` y `sets` por id. La estrella es la que
// más sube (media de 7 días contra la de 30, como el lunes) de las que valen
// 2 € o más, y solo si sube un 5 % o más. La expansión, la de más porcentaje
// con 10 cartas distintas o más (sin pasar del 100: las secretas no cuentan
// en el total oficial).
export function loSuyoDelMes({ fin, inicio = null, cartas = [], precios = new Map(), sets = new Map() }) {
  const valor = Math.round(Number(fin.valor) * 100) / 100
  const cambio = inicio ? Math.round((Number(fin.valor) - Number(inicio.valor)) * 100) / 100 : null
  const pct = inicio && Number(inicio.valor) > 0 ? Math.round(((Number(fin.valor) - Number(inicio.valor)) / Number(inicio.valor)) * 100) : null
  const nuevas = inicio ? Math.max(0, Number(fin.copias) - Number(inicio.copias)) : Number(fin.copias) || 0
  let estrella = null
  for (const id of new Set(cartas)) {
    const p = precios.get(id)
    const a7 = Number(p?.cm_avg7), a30 = Number(p?.cm_avg30)
    if (!(a7 > 0 && a30 >= 2)) continue
    const sube = a7 / a30 - 1
    if (sube >= 0.05 && (!estrella || sube > estrella.sube)) estrella = { card_id: id, sube, pct: Math.round(sube * 100), precio: Math.round(a7) }
  }
  const porSet = new Map()
  for (const id of new Set(cartas)) {
    const set = String(id).replace(/-[^-]+$/, '')
    porSet.set(set, (porSet.get(set) || 0) + 1)
  }
  let expansion = null
  for (const [set, tengo] of porSet) {
    const s = sets.get(set)
    const total = Number(s?.card_count_official) || 0
    if (!s || total < 10 || tengo < 10) continue
    const r = Math.min(1, tengo / total)
    if (!expansion || r > expansion.r) expansion = { r, nombre: s.name || s.name_en, tengo: Math.min(tengo, total), total }
  }
  return { valor, cambio, pct, nuevas, estrella, expansion: expansion ? { nombre: expansion.nombre, tengo: expansion.tengo, total: expansion.total } : null }
}

// ── Las cuatro pasadas ──

async function bienvenidas({ rest, clave, ahora, confirmado }) {
  const desde = new Date(ahora - 3 * DIA).toISOString()
  const perfiles = await rest(`user_profiles?tipo=eq.persona&created_at=gte.${encodeURIComponent(desde)}&select=id,username,display_name,notification_email_disabled&order=created_at&limit=200`, clave)
  if (!perfiles?.length) return []
  const ya = new Set((await rest(`email_outbox?type=eq.bienvenida&recipient_id=in.(${perfiles.map((p) => p.id).join(',')})&select=recipient_id`, clave) || []).map((f) => f.recipient_id))
  const filas = []
  for (const p of perfiles) {
    if (ya.has(p.id) || apagado(p, 'bienvenida')) continue
    if (!(await confirmado(p.id, clave))) continue // aún sin confirmar: la pasada siguiente
    const nombre = nombreDe(p)
    filas.push({ recipient_id: p.id, type: 'bienvenida', subject: asuntoDeBienvenida(nombre), preview: JSON.stringify({ nombre }), link: '/retos', thread_key: `bienvenida:${p.id}` })
    if (filas.length >= 60) break
  }
  return filas
}

async function rachas({ rest, clave, ahora }) {
  const desde = new Date(ahora - 5 * DIA).toISOString()
  const hasta = new Date(ahora - 3 * DIA).toISOString()
  const perfiles = await rest(`user_profiles?tipo=eq.persona&created_at=gte.${encodeURIComponent(desde)}&created_at=lt.${encodeURIComponent(hasta)}&select=id,username,display_name,created_at,last_active_date,notification_email_disabled&limit=500`, clave)
  // «Si no ha vuelto»: no ha entrado ningún día después del de crear la cuenta.
  const sinVolver = (perfiles || []).filter((p) => !apagado(p, 'bienvenida_racha', 'vuelve') && (!p.last_active_date || String(p.last_active_date) <= diaUtc(p.created_at)))
  if (!sinVolver.length) return []
  const ids = sinVolver.map((p) => p.id).join(',')
  const conBienvenida = new Set((await rest(`email_outbox?type=eq.bienvenida&status=eq.sent&recipient_id=in.(${ids})&select=recipient_id`, clave) || []).map((f) => f.recipient_id))
  const ya = new Set((await rest(`email_outbox?type=eq.bienvenida_racha&recipient_id=in.(${ids})&select=recipient_id`, clave) || []).map((f) => f.recipient_id))
  return sinVolver
    .filter((p) => conBienvenida.has(p.id) && !ya.has(p.id))
    .map((p) => ({ recipient_id: p.id, type: 'bienvenida_racha', subject: asuntoDeRacha(nombreDe(p)), preview: JSON.stringify({ nombre: nombreDe(p) }), link: '/retos', thread_key: `racha:${p.id}` }))
}

async function vueltas({ rest, clave, ahora }) {
  const hoy = diaUtc(ahora)
  const de = diaUtc(ahora - 28 * DIA)
  const a = diaUtc(ahora - 21 * DIA)
  const candidatos = (await todas(rest, `user_profiles?tipo=eq.persona&last_active_date=gte.${de}&last_active_date=lte.${a}&select=id,last_active_date,notification_email_disabled&order=id`, clave)).filter((p) => !apagado(p, 'vuelve'))
  if (!candidatos.length) return []
  const hace60 = new Date(ahora - 60 * DIA).toISOString()
  const recientes = new Set()
  for (const t of trozos(candidatos.map((p) => p.id), 150)) {
    for (const f of (await rest(`email_outbox?type=eq.vuelve&created_at=gte.${encodeURIComponent(hace60)}&recipient_id=in.(${t.join(',')})&select=recipient_id`, clave)) || []) recientes.add(f.recipient_id)
  }
  const gente = candidatos.filter((p) => !recientes.has(p.id)).slice(0, 150)
  if (!gente.length) return []
  const ids = gente.map((p) => p.id)
  const fotos = []
  const deseos = []
  for (const t of trozos(ids, 100)) {
    fotos.push(...((await rest(`user_collection_value?user_id=in.(${t.join(',')})&dia=gte.${de}&select=user_id,dia,valor&order=dia&limit=5000`, clave)) || []))
    deseos.push(...((await rest(`user_wants?user_id=in.(${t.join(',')})&select=user_id,card_id&limit=5000`, clave)) || []))
  }
  const precios = new Map()
  for (const t of trozos([...new Set(deseos.map((d) => d.card_id))], 150)) {
    for (const p of (await rest(`tcg_card_prices?card_id=in.(${lista(t)})&select=card_id,cm_avg7,cm_avg30`, clave)) || []) precios.set(p.card_id, p)
  }
  // Lo nuevo de la web desde la visita más vieja de todos: las guías y el próximo lanzamiento.
  let guias = []
  let lanzamiento = null
  try { guias = (await rest(`guides?kind=eq.guide&review_status=eq.approved&published_at=gte.${de}&select=title,slug,published_at&order=published_at.desc&limit=50`, clave)) || [] } catch { guias = [] }
  try { lanzamiento = ((await rest(`tcg_sets?market=eq.WEST&oculto=not.is.true&serie_id=neq.tcgp&release_date=gte.${hoy}&release_date=lte.${diaUtc(+ahora + 21 * DIA)}&select=name,name_en,release_date&order=release_date&limit=1`, clave)) || [])[0] || null } catch { lanzamiento = null }
  const suyos = gente.map((p) => ({ p, s: loSuyoDeLaVuelta({ ultimaVisita: p.last_active_date, fotos: fotos.filter((f) => f.user_id === p.id), deseos: deseos.filter((d) => d.user_id === p.id), precios }) })).filter(({ s }) => hayAlgoSuyo(s))
  const ids3 = [...new Set(suyos.flatMap(({ s }) => s.bajadas.map((b) => b.card_id)))]
  const cartas = new Map()
  for (const t of trozos(ids3, 150)) {
    for (const c of (await rest(`tcg_cards?id=in.(${lista(t)})&select=id,name,name_es,name_en,image_path,market,set_id,local_id`, clave)) || []) cartas.set(c.id, c)
  }
  return suyos.map(({ p, s }) => {
    const bajadas = s.bajadas.map((b) => cartaDeCorreo(cartas.get(b.card_id), b.pct)).filter(Boolean)
    const nuevas = guias.filter((g) => String(g.published_at).slice(0, 10) > String(p.last_active_date))
    const carga = { cambio: s.cambio, valor: s.valor, bajadas, guias: nuevas.length, guia: nuevas[0] ? { titulo: nuevas[0].title, slug: nuevas[0].slug } : null, lanzamiento: lanzamiento ? { nombre: lanzamiento.name_en || lanzamiento.name } : null }
    // Una bajada sin foto no se puede enseñar: sin subida y sin ninguna con foto, no hay correo.
    if (!(Number(s.cambio) >= 1) && !bajadas.length) return null
    return { recipient_id: p.id, type: 'vuelve', subject: asuntoDeVuelta({ cambio: s.cambio, bajadas }), preview: JSON.stringify(carga), link: '/', thread_key: `vuelve:${p.id}:${hoy}` }
  }).filter(Boolean)
}

async function meses({ rest, clave, mes, empezo = Date.now() }) {
  const fin = ultimoDiaDe(mes)
  const ini = ultimoDiaDe(mesAnterior(mes))
  // La foto del último día del mes (o la última que haya antes).
  let diaFin = fin
  let finales = await todas(rest, `user_collection_value?dia=eq.${fin}&valor=gt.0&copias=gte.10&select=user_id,valor,copias&order=user_id`, clave)
  if (!finales.length) {
    diaFin = ((await rest(`user_collection_value?dia=lte.${fin}&select=dia&order=dia.desc&limit=1`, clave)) || [])[0]?.dia
    if (!diaFin) return []
    finales = await todas(rest, `user_collection_value?dia=eq.${diaFin}&valor=gt.0&copias=gte.10&select=user_id,valor,copias&order=user_id`, clave)
  }
  const ya = new Set((await todas(rest, `email_outbox?type=eq.tu_mes&thread_key=eq.${encodeURIComponent(`mes:${mes}`)}&select=recipient_id&order=recipient_id`, clave)).map((f) => f.recipient_id))
  const pendientes = finales.filter((f) => !ya.has(f.user_id))
  // Quién quiere el correo y es una persona (no una tienda), hasta llenar la pasada.
  const elegidos = []
  for (const t of trozos(pendientes.map((f) => f.user_id), 100)) {
    for (const p of (await rest(`user_profiles?id=in.(${t.join(',')})&select=id,tipo,notification_email_disabled`, clave)) || []) {
      if (p.tipo === 'persona' && !apagado(p, 'tu_mes')) elegidos.push(p.id)
    }
    if (elegidos.length >= MES_POR_PASADA) break
  }
  const lote = elegidos.slice(0, MES_POR_PASADA)
  if (!lote.length) return []
  const inicios = new Map(((await rest(`user_collection_value?dia=eq.${ini}&user_id=in.(${lote.join(',')})&select=user_id,valor,copias`, clave)) || []).map((f) => [f.user_id, f]))
  const filas = []
  for (const id of lote) {
    if (Date.now() - empezo > PRESUPUESTO_MS) break // el resto, en la pasada siguiente
    const cartas = (await todas(rest, `user_collection?user_id=eq.${id}&select=card_id&order=card_id`, clave, { maxTrozos: 10 })).map((c) => c.card_id)
    const distintas = [...new Set(cartas)]
    // Los precios y las expansiones, a la vez (cada trozo en su petición).
    const prefijos = [...new Set(distintas.map((c) => String(c).replace(/-[^-]+$/, '')))]
    const [trozosDePrecios, trozosDeSets] = await Promise.all([
      Promise.all(trozos(distintas, 150).map((t) => rest(`tcg_card_prices?card_id=in.(${lista(t)})&cm_avg30=gte.2&select=card_id,cm_avg7,cm_avg30`, clave))),
      Promise.all(trozos(prefijos, 100).map((t) => rest(`tcg_sets?id=in.(${lista(t)})&select=id,name,name_en,market,card_count_official`, clave))),
    ])
    const precios = new Map(trozosDePrecios.flat().filter(Boolean).map((p) => [p.card_id, p]))
    const sets = new Map(trozosDeSets.flat().filter(Boolean).map((x) => [x.id, x]))
    const s = loSuyoDelMes({ fin: finales.find((f) => f.user_id === id), inicio: inicios.get(id) || null, cartas, precios, sets })
    let estrella = null
    if (s.estrella) {
      const [c] = (await rest(`tcg_cards?id=eq.${encodeURIComponent(s.estrella.card_id)}&select=id,name,name_es,name_en,image_path,market,set_id,local_id`, clave)) || []
      estrella = cartaDeCorreo(c, s.estrella.pct, s.estrella.precio)
    }
    const carga = { mes, valor: s.valor, cambio: s.cambio, pct: s.pct, nuevas: s.nuevas, estrella, expansion: s.expansion }
    filas.push({ recipient_id: id, type: 'tu_mes', subject: asuntoDelMes({ mes, valor: s.valor, nuevas: s.nuevas }), preview: JSON.stringify(carga), link: '/mi-coleccion', thread_key: `mes:${mes}` })
  }
  return filas
}

export async function procesar({ env = process.env, rest = restReal, confirmado = confirmadoReal, ahora = new Date() } = {}) {
  const clave = env.SUPABASE_SERVICE_ROLE_KEY
  if (!clave) return { ok: true, saltado: 'sin SUPABASE_SERVICE_ROLE_KEY: no se encola nada' }
  const m = enMadrid(ahora)
  const hecho = {}
  const fallos = {}
  // Cada pasada por su lado: si una falla, las otras salen igual.
  const pasar = async (nombre, fn) => {
    try {
      const filas = await fn()
      for (let i = 0; i < filas.length; i += 200) await rest('email_outbox', clave, { method: 'POST', body: JSON.stringify(filas.slice(i, i + 200)) })
      hecho[nombre] = filas.length
    } catch (e) {
      fallos[nombre] = String(e?.message || e).slice(0, 200)
    }
  }
  await pasar('bienvenida', () => bienvenidas({ rest, clave, ahora, confirmado }))
  if (m.hora === HORA_DE_LA_TARDE) {
    await pasar('bienvenida_racha', () => rachas({ rest, clave, ahora }))
    await pasar('vuelve', () => vueltas({ rest, clave, ahora }))
  }
  if (m.diaDelMes <= 5 && m.hora >= 9 && m.hora <= 22) await pasar('tu_mes', () => meses({ rest, clave, mes: mesAnterior(m.mes), empezo: Date.now() }))
  // Al ESTADO, para el semáforo de /admin (la 655: un error que solo vuelve en
  // la respuesta no lo lee nadie).
  const nombres = Object.keys(fallos)
  const valor = { ultimaPasada: ahora.toISOString(), encolados: hecho, ...(nombres.length ? { ultimoError: { fecha: ahora.toISOString(), motivo: nombres.map((n) => `${n}: ${fallos[n]}`).join(' · ') } } : {}) }
  try { await rest('scrydex_estado', clave, { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ clave: CLAVE_ESTADO, valor, updated_at: ahora.toISOString() }]) }) } catch {}
  return { ok: !Object.keys(fallos).length, madrid: m, encolados: hecho, fallos }
}

export default async function handler() {
  const resultado = await procesar()
  return new Response(JSON.stringify(resultado), { status: 200, headers: { 'content-type': 'application/json' } })
}

// Cada hora, a los 23: la bienvenida no espera más de una hora.
export const config = { schedule: '23 * * * *' }
