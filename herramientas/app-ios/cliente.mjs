// La llave de App Store Connect y una función para preguntarle. La usan apple.mjs (altas y estado) y ficha.mjs (la ficha).
import crypto from 'node:crypto'
import fs from 'node:fs'
const { APPLE_KEY_ID, APPLE_ISSUER_ID, APPLE_KEY_FILE } = process.env
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
const ahora = Math.floor(Date.now() / 1000)
const cuerpo = `${b64({ alg: 'ES256', kid: APPLE_KEY_ID, typ: 'JWT' })}.${b64({ iss: APPLE_ISSUER_ID, iat: ahora, exp: ahora + 900, aud: 'appstoreconnect-v1' })}`
const pase = `${cuerpo}.${crypto.sign('sha256', Buffer.from(cuerpo), { key: fs.readFileSync(APPLE_KEY_FILE, 'utf8'), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
export async function api(ruta, datos, metodo = datos ? 'POST' : 'GET') {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${ruta}`, { method: metodo, headers: { authorization: `Bearer ${pase}`, 'content-type': 'application/json' }, body: datos && JSON.stringify({ data: datos }) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`${r.status} ${ruta.split('?')[0]}: ${(j.errors || []).flatMap((e) => [e, ...Object.values(e.meta?.associatedErrors || {}).flat()]).map((e) => `${e.code} ${e.detail}`).join(' | ')}`)
  return j.data
}
