// LOS AVISOS DEL IPHONE (tanda 1703): se los damos a Apple y ella los entrega aunque la app esté cerrada.
//
// VARIABLES DE ENTORNO (Netlify). Sin ellas no se manda nada, y se dice:
//   APNS_KEY       el fichero .p8 entero, tal cual (con o sin saltos de línea).
//   APNS_KEY_ID    las diez letras de esa clave.
//   APNS_TEAM_ID   las diez letras del equipo.
import crypto from 'node:crypto'
import http2 from 'node:http2'

const APPLE = 'https://api.push.apple.com', APP = 'es.pokedoc.app'
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
// Netlify guarda la clave como se pegue: en una línea, con «\n» escritos o bien puesta.
export function claveEnteraPem(texto) {
  const dentro = String(texto || '').replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '')
  return dentro ? `-----BEGIN PRIVATE KEY-----\n${dentro.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n` : ''
}
const quitar = (s) => String(s || '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s+/g, ' ').trim()

// El pase vale una hora y Apple se enfada si se le da uno nuevo a cada momento: se guarda entre llamadas.
let pase = null
function paseDe(env, ahora) {
  const id = env.APNS_KEY_ID.trim(), equipo = env.APNS_TEAM_ID.trim(), t = Math.floor(ahora / 1000)
  if (pase?.id === id && pase.equipo === equipo && t >= pase.t && t - pase.t < 2400) return pase.v
  const cuerpo = `${b64({ alg: 'ES256', kid: id })}.${b64({ iss: equipo, iat: t })}`
  const v = `${cuerpo}.${crypto.sign('sha256', Buffer.from(cuerpo), { key: claveEnteraPem(env.APNS_KEY), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
  pase = { id, equipo, t, v }
  return v
}
// Lo que recibe la app. `body` es donde lo busca expo-notifications al tocarlo.
export function avisoDeApple({ titulo, texto, link, tipo, hilo, fecha }) {
  const t = quitar(titulo) || 'PokeDoc', x = quitar(texto).slice(0, 180)
  return {
    aps: { alert: { title: t, ...(x && { body: x }) }, sound: 'default', ...(hilo && { 'thread-id': hilo }) },
    // Sin nulos: el puente del iPhone no los quiere.
    body: { title: t, body: x, ...(link && { link }), ...(tipo && { type: tipo }), ...(fecha && { created_at: fecha }) },
  }
}
export const MUERTOS = new Set(['Unregistered', 'BadDeviceToken', 'DeviceTokenNotForTopic', 'ExpiredToken'])
export const hayApns = (env = process.env) => Boolean(env.APNS_KEY && env.APNS_KEY_ID && env.APNS_TEAM_ID)

// Una conexión para todos los de la pasada: abrir una por aviso es lo que Apple pide no hacer.
export function abrirApns({ env = process.env, conectar = http2.connect, ahora = Date.now(), espera = 6000 } = {}) {
  const autoridad = `bearer ${paseDe(env, ahora)}`
  const c = conectar(APPLE)
  let roto = null
  c.on('error', (e) => { roto = e })
  const mandar = (token, aviso) => new Promise((listo) => {
    if (roto) return listo({ estado: 0, motivo: roto.message })
    const s = c.request({
      ':method': 'POST', ':path': `/3/device/${token}`, authorization: autoridad, 'apns-topic': APP,
      'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(ahora / 1000) + 86400),
      ...(aviso.junta && { 'apns-collapse-id': String(aviso.junta).slice(0, 64) }),
    })
    let estado = 0, texto = ''
    s.setEncoding('utf8')
    s.setTimeout(espera, () => { listo({ estado: 0, motivo: 'Apple no contesta' }); s.close() })
    s.on('response', (h) => { estado = h[':status'] })
    s.on('data', (d) => { texto += d })
    s.on('end', () => { let motivo = ''; try { motivo = JSON.parse(texto).reason || '' } catch {} listo({ estado, motivo }) })
    s.on('error', (e) => listo({ estado: 0, motivo: e.message }))
    s.end(JSON.stringify(avisoDeApple(aviso)))
  })
  return { mandar, cerrar: () => c.close() }
}

// A los iPhone de esta gente. `envios`: [{ user_id, titulo, texto, link, tipo, hilo, junta, fecha }]; sin `user_id`, a todos.
// Nunca lanza: un fallo de Apple no puede parar los avisos del navegador.
export async function aIphones({ rest, clave, env = process.env, envios, abrir = abrirApns }) {
  const r = { enviados: 0, caducados: 0, fallidos: 0 }
  if (!envios?.length) return r
  if (!hayApns(env)) return { ...r, saltado: 'faltan APNS_KEY, APNS_KEY_ID o APNS_TEAM_ID en Netlify' }
  let apns
  try {
    const todos = envios.some((x) => !x.user_id), ids = [...new Set(envios.map((x) => x.user_id).filter(Boolean))]
    const moviles = (await rest(`iphone_avisos?select=token,user_id${todos ? '' : `&user_id=in.(${ids.join(',')})`}&limit=2000`, clave)) || []
    const pares = envios.flatMap((x) => moviles.filter((m) => !x.user_id || m.user_id === x.user_id).map((m) => [m.token, x]))
    if (!pares.length) return r
    apns = abrir({ env })
    const muertos = new Set()
    for (let i = 0; i < pares.length; i += 60) {
      await Promise.all(pares.slice(i, i + 60).map(async ([token, x]) => {
        const { estado, motivo } = await apns.mandar(token, x)
        if (estado === 200) r.enviados++
        else if (estado === 410 || MUERTOS.has(motivo)) muertos.add(token)
        else { r.fallidos++; r.ultimoError = `${estado} ${motivo}`.trim() }
      }))
    }
    r.caducados = muertos.size
    if (muertos.size) await rest(`iphone_avisos?token=in.(${[...muertos].join(',')})`, clave, { method: 'DELETE', headers: { prefer: 'return=minimal' } }).catch(() => {})
  } catch (e) {
    r.fallidos++
    r.ultimoError = String(e?.message || e).slice(0, 200)
  } finally {
    try { apns?.cerrar() } catch {}
  }
  return r
}

// Quedarse con unas filas antes de mandarlas: la base devuelve solo las que ha cambiado ESTA llamada, así que de dos pasadas
// a la vez cada fila es de una.
export async function apartar(rest, clave, filas, tabla, filtro, opciones) {
  const mias = await rest(`${tabla}?id=in.(${filas.map((x) => x.id).join(',')})${filtro}&select=id`, clave, { ...opciones, headers: { prefer: 'return=representation' } })
  const ids = new Set((mias || []).map((x) => x.id))
  return filas.filter((x) => ids.has(x.id))
}

// Los mensajes privados que esperan en `iphone_cola`: uno por conversación, y ninguno si ya lo has leído en otro sitio.
export async function mensajesAIphones({ rest, clave, env = process.env, abrir = abrirApns }) {
  const esperan = (await rest('iphone_cola?select=id,user_id,conversation_id,titulo,texto,created_at&order=created_at.asc&limit=200', clave)) || []
  if (!esperan.length) return null
  // Se borran antes de mandarlos, y también sin la clave de Apple: si se quedaran, el timbre llamaría cada minuto.
  const cola = await apartar(rest, clave, esperan, 'iphone_cola', '', { method: 'DELETE' })
  if (!cola.length) return null
  const salas = [...new Set(cola.map((x) => x.conversation_id))]
  const P = (await rest(`conversation_participants?conversation_id=in.(${salas.join(',')})&select=conversation_id,user_id,last_read_at`, clave)) || []
  const leido = new Map(P.map((x) => [`${x.conversation_id}|${x.user_id}`, Date.parse(x.last_read_at) || 0]))
  const juntos = new Map(), ayer = Date.now() - 864e5
  for (const m of cola) {
    const k = `${m.conversation_id}|${m.user_id}`, t = Date.parse(m.created_at)
    if (t < ayer || (leido.get(k) || 0) >= t) continue
    juntos.set(k, { ...m, n: (juntos.get(k)?.n || 0) + 1 })
  }
  const envios = [...juntos.values()].map((m) => ({
    user_id: m.user_id, titulo: m.titulo, texto: m.n > 1 ? `${m.n} mensajes nuevos` : m.texto,
    link: `/mensajes?c=${m.conversation_id}`, tipo: 'mensaje', hilo: `c-${m.conversation_id}`, fecha: m.created_at,
  }))
  // `envios` vuelve también: los navegadores reciben los mismos.
  return { ...(await aIphones({ rest, clave, env, envios, abrir })), envios }
}
