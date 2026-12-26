// LOS AVISOS DE ANDROID (tanda 1708): se los damos a Firebase y llegan aunque la app esté cerrada. Los mismos `envios` que `aIphones`.
//
// VARIABLE DE ENTORNO (Netlify): FIREBASE_CUENTA, el fichero JSON entero de la cuenta de servicio (Firebase → Configuración del
// proyecto → Cuentas de servicio). Sin ella no se manda nada, y se dice.
import crypto from 'node:crypto'

const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
const quitar = (s) => String(s || '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s+/g, ' ').trim()
// El canal de cada aviso: los mismos tres que crea la app (`avisos-movil.js`).
export const canalDe = (tipo) => (tipo === 'mensaje' ? 'mensajes' : /^torneo/.test(tipo || '') ? 'torneos' : 'general')

export function cuentaDe(env = process.env) {
  const t = String(env.FIREBASE_CUENTA || '').trim()
  if (!t) return { falta: 'falta FIREBASE_CUENTA en Netlify' }
  try {
    const c = JSON.parse(t)
    if (c.project_id && c.client_email && c.private_key) return { ...c, private_key: c.private_key.replace(/\\n/g, '\n') }
    return { falta: 'FIREBASE_CUENTA no es la de una cuenta de servicio (¿es el google-services.json?)' }
  } catch { return { falta: 'FIREBASE_CUENTA no está entera: tiene que ir desde la primera { hasta la última }' } }
}

// El pase vale una hora: se guarda entre llamadas.
let pase = null
async function paseDe(c, pedir, ahora) {
  const t = Math.floor(ahora / 1000)
  if (pase?.de === c.client_email && t < pase.hasta) return pase.v
  const cuerpo = `${b64({ alg: 'RS256', typ: 'JWT', kid: c.private_key_id })}.${b64({ iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 })}`
  const firma = crypto.sign('sha256', Buffer.from(cuerpo), c.private_key).toString('base64url')
  const r = await pedir('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${cuerpo}.${firma}`, signal: AbortSignal.timeout(6000) })
  const d = await r.json().catch(() => ({}))
  if (!d.access_token) throw new Error(`Google no da el pase: ${r.status} ${d.error_description || d.error || ''}`.trim())
  pase = { de: c.client_email, v: d.access_token, hasta: t + Math.min(3000, (d.expires_in || 3600) - 300) }
  return pase.v
}

// Solo datos, sin `notification`: así lo pinta expo-notifications con su canal, y al tocarlo la app recibe `body` con el enlace.
// `tag`: el de una conversación se cambia por el siguiente en vez de amontonarse.
export function avisoDeAndroid(token, { titulo, texto, link, tipo, hilo, junta, fecha }) {
  const title = quitar(titulo) || 'PokeDoc', message = quitar(texto).slice(0, 180)
  const body = JSON.stringify({ title, body: message, ...(link && { link }), ...(tipo && { type: tipo }), ...(fecha && { created_at: fecha }) })
  return { message: { token, android: { priority: 'HIGH', ttl: '86400s' }, data: { title, message, body, channelId: canalDe(tipo), color: '#1e5175', tag: String((tipo === 'mensaje' ? hilo : junta) || hilo || 'pokedoc') } } }
}

// `envios` sin `user_id`: a todos. Nunca lanza: un fallo de Google no puede parar los demás.
export async function aAndroids({ rest, clave, env = process.env, envios, pedir = fetch, ahora = Date.now() }) {
  const r = { enviados: 0, caducados: 0, fallidos: 0 }
  if (!envios?.length) return r
  try {
    const todos = envios.some((x) => !x.user_id), ids = [...new Set(envios.map((x) => x.user_id).filter(Boolean))]
    // Sin la migración 1708 no hay tabla, y no es un fallo: todavía no.
    const moviles = await rest(`android_avisos?select=token,user_id${todos ? '' : `&user_id=in.(${ids.join(',')})`}&limit=2000`, clave).catch((e) => { if (/42P01|PGRST205/.test(String(e?.message))) return []; throw e })
    const pares = envios.flatMap((x) => (moviles || []).filter((m) => !x.user_id || m.user_id === x.user_id).map((m) => [m.token, x]))
    if (!pares.length) return r
    const c = cuentaDe(env)
    if (c.falta) return { ...r, saltado: c.falta }
    const p = await paseDe(c, pedir, ahora), muertos = new Set()
    for (let i = 0; i < pares.length; i += 40) {
      await Promise.all(pares.slice(i, i + 40).map(async ([token, x]) => {
        try {
          const res = await pedir(`https://fcm.googleapis.com/v1/projects/${c.project_id}/messages:send`, { method: 'POST', headers: { authorization: `Bearer ${p}`, 'content-type': 'application/json' }, body: JSON.stringify(avisoDeAndroid(token, x)), signal: AbortSignal.timeout(6000) })
          if (res.ok) return void r.enviados++
          const t = await res.text()
          // Solo se borra si dice que ESA seña ya no vale: un aviso mal hecho también da 400, y se llevaría a todo el mundo.
          if (/UNREGISTERED|not a valid FCM registration token/.test(t)) return void muertos.add(token)
          if (res.status === 401) pase = null
          r.fallidos++; r.ultimoError = `Android ${res.status} ${(t.match(/"message":\s*"([^"]*)"/)?.[1] || t).slice(0, 160)}`
        } catch (e) { r.fallidos++; r.ultimoError = `Android ${String(e?.message || e).slice(0, 160)}` }
      }))
    }
    r.caducados = muertos.size
    if (muertos.size) await rest(`android_avisos?token=in.(${[...muertos].map((t) => `"${t}"`).join(',')})`, clave, { method: 'DELETE', headers: { prefer: 'return=minimal' } }).catch(() => {})
  } catch (e) { r.fallidos++; r.ultimoError = `Android: ${String(e?.message || e).slice(0, 180)}` }
  return r
}
