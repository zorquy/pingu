// EN QUÉ PUNTO ESTÁ LA REVISIÓN DE APPLE. Solo lee. De las notas dice si están y si falta rellenarlas, nunca lo que ponen: el registro es público.
import { api } from './cliente.mjs'
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
for (const v of await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`)) {
  const b = await api(`appStoreVersions/${v.id}/build`).catch(() => null)
  console.log(`BIEN  ficha ${v.attributes.versionString} con la ${b?.attributes.version || '—'}: ${v.attributes.appVersionState || v.attributes.appStoreState}`)
  const a = (await api(`appStoreVersions/${v.id}/appStoreReviewDetail`).catch(() => null))?.attributes || {}, n = a.notes || ''
  console.log(`BIEN  notas: ${n.length} letras · la respuesta nueva ${/EXTERNAL SERVICES/.test(n)} · tienda sin rellenar ${/USER \/ PASSWORD/.test(n)} · cuenta de prueba ${Boolean(a.demoAccountName && a.demoAccountPassword)}`)
}
for (const s of await api(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS`)) {
  const I = await api(`reviewSubmissions/${s.id}/items`).catch(() => [])
  console.log(`BIEN  envío del ${s.attributes.submittedDate || '(sin enviar)'}: ${s.attributes.state} · ${I.map((i) => i.attributes.state).join(', ') || 'vacío'}`)
}
