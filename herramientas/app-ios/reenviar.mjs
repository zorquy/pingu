// VOLVER A ENVIAR A REVISIÓN lo que Apple devolvió, en el MISMO envío (así no se pierde la conversación). Solo cuando PINGU lo ha dicho.
// Las notas: lo que ya había, y debajo las respuestas. Las cuentas de prueba no se tocan ni se escriben en el registro.
import fs from 'node:fs'
import { api } from './cliente.mjs'
const quiere = process.argv[2], pon = (type, id, attributes) => api(`${type}/${id}`, { type, id, attributes }, 'PATCH')
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
const v = (await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((x) => /PREPARE|REJECTED/.test(x.attributes.appVersionState || x.attributes.appStoreState))
if (!v) { console.log('FALTA una versión sin enviar'); process.exit(6) }
const b = await api(`appStoreVersions/${v.id}/build`)
if (!quiere || b?.attributes.version !== quiere) { console.log(`FALTA que cuadre: en la ficha está la ${b?.attributes.version}`); process.exit(6) }
if (v.attributes.releaseType !== 'MANUAL') { console.log('FALTA que la publicación sea manual'); process.exit(6) }
const d = await api(`appStoreVersions/${v.id}/appStoreReviewDetail`), hay = d.attributes.notes || '', T = fs.readFileSync(new URL('./tienda/notas-revision.txt', import.meta.url), 'utf8').trim()
if (!/GUIDELINE 2\.1/.test(hay)) { const n = [hay.trim(), T].filter(Boolean).join('\n\n'); if (n.length > 4000) { console.log(`FALTA sitio en las notas: ${n.length}`); process.exit(6) } await pon('appStoreReviewDetails', d.id, { notes: n }); console.log(`BIEN  notas puestas: ${n.length} letras`) }
const s = (await api(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=UNRESOLVED_ISSUES`))[0]
if (!s) { console.log('FALTA el envío que devolvieron'); process.exit(6) }
for (const i of await api(`reviewSubmissions/${s.id}/items`)) if (i.attributes.state === 'REJECTED') console.log(`BIEN  punto resuelto: ${(await pon('reviewSubmissionItems', i.id, { resolved: true })).attributes.state}`)
console.log(`BIEN  enviada la ${quiere}: ${(await pon('reviewSubmissions', s.id, { submitted: true })).attributes.state}`)
