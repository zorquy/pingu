// Lo que se puede hacer en Apple sin entrar en su web, con la clave de App Store Connect (la pone PINGU en los secretos
// de GitHub; aquí no se escribe nunca). Uso: node apple.mjs mirar | identificadores
import crypto from 'node:crypto'
import fs from 'node:fs'
const { APPLE_KEY_ID, APPLE_ISSUER_ID, APPLE_KEY_FILE } = process.env
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url')
const ahora = Math.floor(Date.now() / 1000)
const cuerpo = `${b64({ alg: 'ES256', kid: APPLE_KEY_ID, typ: 'JWT' })}.${b64({ iss: APPLE_ISSUER_ID, iat: ahora, exp: ahora + 900, aud: 'appstoreconnect-v1' })}`
const pase = `${cuerpo}.${crypto.sign('sha256', Buffer.from(cuerpo), { key: fs.readFileSync(APPLE_KEY_FILE, 'utf8'), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
async function api(ruta, datos) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${ruta}`, { method: datos ? 'POST' : 'GET', headers: { authorization: `Bearer ${pase}`, 'content-type': 'application/json' }, body: datos && JSON.stringify({ data: datos }) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`${r.status} ${ruta.split('?')[0]}: ${(j.errors || []).map((e) => `${e.code} ${e.detail}`).join(' | ')}`)
  return j.data
}
// Las tres piezas de la app: ella, los widgets (y la ronda) y «Compartir».
const PIEZAS = [
  ['es.pokedoc.app', 'PokeDoc', ['PUSH_NOTIFICATIONS', 'APPLE_ID_AUTH', 'APP_GROUPS', 'ASSOCIATED_DOMAINS']],
  ['es.pokedoc.app.widget', 'PokeDoc widgets', ['APP_GROUPS']],
  ['es.pokedoc.app.expo-sharing-extension', 'PokeDoc compartir', ['APP_GROUPS']],
]
const hay = await api('bundleIds?limit=200')
for (const [id, nombre, permisos] of PIEZAS) {
  let x = hay.find((b) => b.attributes.identifier === id)
  if (!x && process.argv[2] === 'identificadores') x = await api('bundleIds', { type: 'bundleIds', attributes: { identifier: id, name: nombre, platform: 'IOS' } })
  if (!x) { console.log(`FALTA ${id}`); continue }
  const tiene = (await api(`bundleIds/${x.id}/bundleIdCapabilities`)).map((c) => c.attributes.capabilityType)
  if (process.argv[2] === 'identificadores') for (const p of permisos.filter((c) => !tiene.includes(c))) {
    const settings = p === 'APPLE_ID_AUTH' ? [{ key: 'APPLE_ID_AUTH_APP_CONSENT', options: [{ key: 'PRIMARY_APP_CONSENT' }] }] : undefined
    await api('bundleIdCapabilities', { type: 'bundleIdCapabilities', attributes: { capabilityType: p, ...(settings && { settings }) }, relationships: { bundleId: { data: { type: 'bundleIds', id: x.id } } } })
    tiene.push(p)
  }
  console.log(`${permisos.every((p) => tiene.includes(p)) ? 'BIEN ' : 'FALTA'} ${id}: ${tiene.join(', ')}`)
}
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
console.log(app ? `BIEN  ficha «${app.attributes.name}» (${app.attributes.sku})` : 'FALTA la ficha de la app en App Store Connect')
if (process.argv[2] === 'mirar' && !app) process.exit(3)
