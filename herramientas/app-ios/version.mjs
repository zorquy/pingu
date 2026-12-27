// QUÉ VERSIÓN REVISA APPLE: pone en la ficha una versión ya subida, con su número (1.0.1), y lo lee de vuelta. No envía nada.
import { api } from './cliente.mjs'
const quiere = process.argv[2]
const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
const v = (await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((x) => /PREPARE|REJECTED|DEVELOPER/.test(x.attributes.appVersionState || x.attributes.appStoreState))
if (!v) { console.log('FALTA una ficha que se pueda cambiar'); process.exit(6) }
const antes = await api(`appStoreVersions/${v.id}/build`).catch(() => null)
console.log(`BIEN  antes: ficha ${v.attributes.versionString} con la ${antes?.attributes.version || '—'}`)
const b = (await api(`builds?filter[app]=${app.id}&filter[version]=${quiere}`))[0]
if (b?.attributes.processingState !== 'VALID') { console.log(`FALTA la ${quiere}: ${b?.attributes.processingState || 'no está'}`); process.exit(6) }
if (b.attributes.expired) { console.log(`FALTA que la ${quiere} no esté caducada`); process.exit(6) }
const n = (await api(`builds/${b.id}/preReleaseVersion`)).attributes.version
if (v.attributes.versionString !== n) await api(`appStoreVersions/${v.id}`, { type: 'appStoreVersions', id: v.id, attributes: { versionString: n } }, 'PATCH')
if (antes?.id !== b.id) await api(`appStoreVersions/${v.id}/relationships/build`, { type: 'builds', id: b.id }, 'PATCH')
const [d, p] = await Promise.all([api(`appStoreVersions/${v.id}`), api(`appStoreVersions/${v.id}/build`)])
console.log(`BIEN  ahora: ficha ${d.attributes.versionString} con la ${p.attributes.version} · ${d.attributes.appVersionState || d.attributes.appStoreState} · publicación ${d.attributes.releaseType} · cifrado declarado ${p.attributes.usesNonExemptEncryption === false}`)
