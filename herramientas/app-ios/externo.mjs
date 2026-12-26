// PROBADORES DE FUERA (TestFlight): el grupo «Amigos» con su enlace y una versión a la revisión de TestFlight. No publica la app.
// «externo VERSIÓN» en ficha.txt. El enlace no se escribe aquí (este registro lo ve cualquiera): está en App Store Connect.
import { api } from './cliente.mjs'
const quiere = process.argv[2], uno = (type, id) => ({ data: { type, id } })
const paso = async (n, f) => { try { console.log(`BIEN  ${n}: ${await f()}`) } catch (e) { console.log(`FALTA ${n}: ${n.includes('cuenta') ? e.message.slice(0, 60) : e.message}`); process.exitCode = 7 } }
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
const B = await api(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=10`), b = B.find((x) => x.attributes.version === quiere)
if (!b || b.attributes.processingState !== 'VALID' || b.attributes.expired) { console.log(`FALTA la versión ${quiere} lista`); process.exit(7) }
console.log(`BIEN  versiones: ${B.map((x) => `${x.attributes.version}${x.attributes.expired ? ' caducada' : ''}`).join(', ')}`)
await paso('cuenta de prueba en TestFlight', async () => {
  const v = (await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`))[0], d = (await api(`appStoreVersions/${v.id}/appStoreReviewDetail`)).attributes, r = await api(`apps/${app.id}/betaAppReviewDetail`)
  if (!d.demoAccountName || !d.demoAccountPassword) throw new Error('no está en la ficha')
  await api(`betaAppReviewDetails/${r.id}`, { type: 'betaAppReviewDetails', id: r.id, attributes: { demoAccountRequired: true, demoAccountName: d.demoAccountName, demoAccountPassword: d.demoAccountPassword, notes: d.notes } }, 'PATCH')
  return 'copiada de la ficha'
})
let g
await paso('grupo Amigos', async () => {
  g = (await api(`betaGroups?filter[app]=${app.id}`)).find((x) => x.attributes.name === 'Amigos' && !x.attributes.isInternalGroup)
    || await api('betaGroups', { type: 'betaGroups', attributes: { name: 'Amigos', feedbackEnabled: true }, relationships: { app: uno('apps', app.id) } })
  await api(`betaGroups/${g.id}/relationships/builds`, [{ type: 'builds', id: b.id }], 'POST'); return `con la ${quiere}`
})
await paso('qué probar', async () => {
  const que = 'Añade cartas con la cámara, mira tu colección y tus álbumes, y propón un cambio. Si algo falla, haz una captura y envíala desde TestFlight.'
  const l = (await api(`builds/${b.id}/betaBuildLocalizations`)).find((x) => x.attributes.locale === 'es-ES')
  if (l) await api(`betaBuildLocalizations/${l.id}`, { type: 'betaBuildLocalizations', id: l.id, attributes: { whatsNew: que } }, 'PATCH')
  else await api('betaBuildLocalizations', { type: 'betaBuildLocalizations', attributes: { locale: 'es-ES', whatsNew: que }, relationships: { build: uno('builds', b.id) } })
  return 'puesto'
})
await paso('a la revisión de TestFlight', async () => { const d = await api(`builds/${b.id}/buildBetaDetail`); if (!/READY_FOR_BETA_SUBMISSION/.test(d.attributes.externalBuildState)) return d.attributes.externalBuildState; return (await api('betaAppReviewSubmissions', { type: 'betaAppReviewSubmissions', relationships: { build: uno('builds', b.id) } })).attributes.betaReviewState })
await paso('enlace', async () => { const r = await api(`betaGroups/${g.id}`, { type: 'betaGroups', id: g.id, attributes: { publicLinkEnabled: true, publicLinkLimitEnabled: true, publicLinkLimit: 50 } }, 'PATCH'); return r.attributes.publicLink ? 'creado, hasta 50 personas' : 'pendiente' })
