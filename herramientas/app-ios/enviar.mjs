// ENVIAR LA APP A REVISIÓN. Solo con la palabra «enviar VERSIÓN» en ficha.txt, y solo cuando PINGU lo ha dicho.
// La versión tiene que ser la que está puesta en la ficha: si no cuadra, no se envía nada.
import { api } from './cliente.mjs'
const quiere = process.argv[2]
const uno = (type, id) => ({ data: { type, id } })
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
const v = (await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((x) => /PREPARE|REJECTED/.test(x.attributes.appVersionState || x.attributes.appStoreState))
if (!v) { console.log('FALTA una versión sin enviar'); process.exit(6) }
const b = await api(`appStoreVersions/${v.id}/build`)
if (!quiere || b?.attributes.version !== quiere) { console.log(`FALTA que cuadre: en la ficha está la ${b?.attributes.version} y se pide enviar la ${quiere}`); process.exit(6) }
if (v.attributes.releaseType !== 'MANUAL') { console.log('FALTA que la publicación sea manual'); process.exit(6) }
const hay = (await api(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`))[0]
const s = hay || await api('reviewSubmissions', { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: uno('apps', app.id) } })
if (!(await api(`reviewSubmissions/${s.id}/items`)).length) await api('reviewSubmissionItems', { type: 'reviewSubmissionItems', relationships: { reviewSubmission: uno('reviewSubmissions', s.id), appStoreVersion: uno('appStoreVersions', v.id) } })
const r = await api(`reviewSubmissions/${s.id}`, { type: 'reviewSubmissions', id: s.id, attributes: { submitted: true } }, 'PATCH')
console.log(`BIEN  enviada la ${quiere}: ${r.attributes.state}`)
