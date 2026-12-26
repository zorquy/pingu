// Lo que se puede hacer en Apple sin entrar en su web, con la clave de App Store Connect (la pone PINGU en los secretos
// de GitHub; aquí no se escribe nunca). Uso: node apple.mjs mirar | identificadores
import { api } from './cliente.mjs'
const APPLE_TEAM_ID = (process.env.APPLE_TEAM_ID || '').trim()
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
// El equipo del secreto tiene que ser el de la cuenta: si no, Xcode dice «No Accounts with App Store Connect Access»
// después de compilar un cuarto de hora. Solo se dice si cuadra: el valor no se escribe.
const equipo = hay.find((b) => b.attributes.identifier === 'es.pokedoc.app')?.attributes.seedId
const cuadra = /^[A-Z0-9]{10}$/.test(APPLE_TEAM_ID) && (!equipo || equipo === APPLE_TEAM_ID)
console.log(cuadra ? `BIEN  equipo${equipo ? '' : ' (sin comprobar)'}` : `FALTA que APPLE_TEAM_ID sea el Team ID de la cuenta (${APPLE_TEAM_ID.length} letras)`)
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
console.log(app ? `BIEN  ficha «${app.attributes.name}» (${app.attributes.sku})` : 'FALTA la ficha de la app en App Store Connect')
if (process.argv[2] === 'mirar' && !(app && cuadra)) process.exit(3)
// Cómo va lo subido (etapa «estado»): si Apple lo ha procesado, en qué grupos está y cuánta gente hay, sin nombres.
if (app) {
  for (const b of await api(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3`)) {
    const d = await api(`builds/${b.id}/buildBetaDetail`).catch(() => null)
    console.log(`BIEN  versión ${b.attributes.version}: ${b.attributes.processingState} · interna ${d?.attributes.internalBuildState} · externa ${d?.attributes.externalBuildState}`)
  }
  // Lo que pide TestFlight para probadores de fuera: solo si está, no lo que dice.
  const [loc, rev] = await Promise.all([api(`apps/${app.id}/betaAppLocalizations`), api(`apps/${app.id}/betaAppReviewDetail`)].map((p) => p.catch(() => null)))
  console.log(`BIEN  prueba externa: ${(loc || []).map((l) => `${l.attributes.locale} descripción ${Boolean(l.attributes.description)} correo ${Boolean(l.attributes.feedbackEmail)}`).join(', ') || 'sin textos'} · contacto ${Boolean(rev?.attributes.contactEmail)} · cuenta ${Boolean(rev?.attributes.demoAccountName)}`)
  for (const g of await api(`betaGroups?filter[app]=${app.id}`)) {
    const [gente, vs] = await Promise.all([api(`betaGroups/${g.id}/betaTesters?limit=200`), api(`betaGroups/${g.id}/builds?limit=5`)].map((p) => p.catch(() => [])))
    console.log(`BIEN  grupo «${g.attributes.name}» ${g.attributes.isInternalGroup ? 'interno' : 'externo'}: ${gente.length} personas (${gente.map((t) => t.attributes.state).join(', ')}) · todas las versiones: ${g.attributes.hasAccessToAllBuilds} · ${vs.map((v) => v.attributes.version).join(', ')} · enlace ${g.attributes.publicLinkEnabled ? 'abierto' : 'no'}`)
  }
  // Quién puede entrar en la cuenta: sin nombres ni correos, que estos registros los ve cualquiera.
  const [gente, espera, fichas] = await Promise.all([api('users?limit=50'), api('userInvitations?limit=50'), api(`apps/${app.id}/appStoreVersions`)].map((p) => p.catch((e) => { console.log('FALTA', e.message); return [] })))
  console.log(`BIEN  en la cuenta: ${gente.map((u) => u.attributes.roles.join('+')).join(' | ')} · sin aceptar: ${espera.map((u) => `${u.attributes.roles.join('+')} caduca ${u.attributes.expirationDate}`).join(' | ') || 'nadie'}`)
  for (const v of fichas) console.log(`BIEN  ficha ${v.attributes.versionString}: ${v.attributes.appVersionState || v.attributes.appStoreState}`)
}
