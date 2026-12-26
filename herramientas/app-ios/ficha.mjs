// La ficha de la App Store, en borrador: textos, categoría, edad, capturas y «la publico yo». NUNCA la envía a revisión.
// Se puede repetir: pone lo que dice la carpeta `tienda` encima de lo que hubiera. Lo que hace PINGU a mano: la privacidad (no se
// puede desde aquí), el estado de comerciante, el precio, los países y los datos de contacto y la cuenta para quien la revisa.
import crypto from 'node:crypto'
import fs from 'node:fs'
import { api } from './cliente.mjs'
const D = new URL('./tienda/', import.meta.url), T = JSON.parse(fs.readFileSync(new URL('textos.json', D)))
const cambia = (tipo, id, attributes, relationships) => api(`${tipo}/${id}`, { type: tipo, id, ...(attributes && { attributes }), ...(relationships && { relationships }) }, 'PATCH')
const uno = (tipo, id) => ({ data: { type: tipo, id } })
let mal = 0
const paso = async (nombre, f) => { try { const r = await f(); console.log(`BIEN  ${nombre}${typeof r === 'string' ? `: ${r}` : ''}`) } catch (e) { mal++; console.log(`FALTA ${nombre}: ${e.message}`) } }

const app = (await api('apps?filter[bundleId]=es.pokedoc.app'))[0]
const v = (await api(`apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).find((x) => /PREPARE|REJECTED|DEVELOPER/.test(x.attributes.appVersionState || x.attributes.appStoreState))
if (!v) { console.log('FALTA una versión en preparación: no se toca nada'); process.exit(4) }
const info = (await api(`apps/${app.id}/appInfos`)).find((x) => !/READY_FOR|LIVE/.test(x.attributes.state || x.attributes.appStoreState || ''))
const enEs = (L) => L.find((x) => x.attributes.locale === 'es-ES')

await paso('nombre y subtítulo', async () => { const l = enEs(await api(`appInfos/${info.id}/appInfoLocalizations`)); await cambia('appInfoLocalizations', l.id, { name: T.nombre, subtitle: T.subtitulo, privacyPolicyUrl: 'https://pokedoc.es/privacidad' }) })
await paso('categorías', () => cambia('appInfos', info.id, undefined, { primaryCategory: uno('appCategories', 'REFERENCE'), secondaryCategory: uno('appCategories', 'SOCIAL_NETWORKING') }))
// Las cartas y sus dibujos no son nuestros: se declara.
await paso('contenido de otros', () => cambia('apps', app.id, { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' }))
let loc
await paso('descripción', async () => { loc = enEs(await api(`appStoreVersions/${v.id}/appStoreVersionLocalizations`)); await cambia('appStoreVersionLocalizations', loc.id, { description: T.descripcion, promotionalText: T.promocion, keywords: T.claves, supportUrl: 'https://pokedoc.es/sobre', marketingUrl: 'https://pokedoc.es' }) })
await paso('la publicas tú al aprobarla', () => cambia('appStoreVersions', v.id, { releaseType: 'MANUAL', copyright: '2026 PokeDoc' }))
await paso('la última versión subida', async () => {
  const b = (await api(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1`))[0]
  if (b.attributes.processingState !== 'VALID') throw new Error(`la ${b.attributes.version} aún se procesa`)
  await api(`appStoreVersions/${v.id}/relationships/build`, { type: 'builds', id: b.id }, 'PATCH'); return b.attributes.version
})
await paso('edad', async () => {
  const d = await api(`appInfos/${info.id}/ageRatingDeclaration`), hay = Object.keys(d.attributes)
  // Lo que PokeDoc tiene de verdad: la gente escribe (foro, comentarios) y se manda mensajes, y hay retos con clasificación y torneos.
  const SI = { userGeneratedContent: true, messagingAndChat: true, contests: 'FREQUENT', socialMedia: true }
  // Los perfiles públicos los ve cualquiera de 13 años o más: no hay un modo sin red social para menores.
  const NO = { datingAndRelationships: false, sharedLocation: false, socialMediaAgeRestricted: false, advertising: false, gambling: false, lootBox: false, unrestrictedWebAccess: false, healthOrWellnessTopics: false, parentalControls: false, ageAssurance: false,
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', gamblingSimulated: 'NONE', gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE', sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE',
    horrorOrFearThemes: 'NONE', matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE', violenceRealisticProlongedGraphicOrSadistic: 'NONE' }
  const pon = Object.fromEntries(Object.entries({ ...NO, ...SI }).filter(([k]) => hay.includes(k)))
  // La norma de Apple cambia y añade preguntas: las nuevas se dicen aquí, no se contestan a ciegas.
  for (const k of hay) if (!(k in pon) && d.attributes[k] == null) console.log(`      pregunta sin respuesta preparada: ${k}`)
  await cambia('ageRatingDeclarations', d.id, pon)
  const x = (await api(`appInfos/${info.id}/ageRatingDeclaration`)).attributes
  return `sin contestar: ${Object.keys(x).filter((k) => x[k] == null).join(', ') || 'nada'} · edad ${(await api(`appInfos/${info.id}`)).attributes.appStoreAgeRating}`
})
await paso('capturas', async () => {
  const fotos = fs.readdirSync(D).filter((f) => f.endsWith('.jpg')).sort()
  const set = (await api(`appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).find((x) => x.attributes.screenshotDisplayType === 'APP_IPHONE_67')
    || await api('appScreenshotSets', { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: uno('appStoreVersionLocalizations', loc.id) } })
  const estan = await api(`appScreenshotSets/${set.id}/appScreenshots`), suma = (b) => crypto.createHash('md5').update(b).digest('hex'), ids = []
  for (const f of fotos) {
    const b = fs.readFileSync(new URL(f, D)), ya = estan.find((x) => x.attributes.sourceFileChecksum === suma(b))
    if (ya) { ids.push(ya.id); continue }
    const s = await api('appScreenshots', { type: 'appScreenshots', attributes: { fileName: f, fileSize: b.length }, relationships: { appScreenshotSet: uno('appScreenshotSets', set.id) } })
    for (const o of s.attributes.uploadOperations) { const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((h) => [h.name, h.value])), body: b.subarray(o.offset, o.offset + o.length) }); if (!r.ok) throw new Error(`${f}: ${r.status}`) }
    await cambia('appScreenshots', s.id, { uploaded: true, sourceFileChecksum: suma(b) }); ids.push(s.id)
  }
  for (const x of estan) if (!ids.includes(x.id)) await api(`appScreenshots/${x.id}`, undefined, 'DELETE') // las que ya no están en la carpeta
  await api(`appScreenshotSets/${set.id}/relationships/appScreenshots`, ids.map((id) => ({ type: 'appScreenshots', id })), 'PATCH')
  let L; for (let i = 0; i < 10; i++) { L = await api(`appScreenshotSets/${set.id}/appScreenshots`); if (L.every((x) => /COMPLETE|FAILED/.test(x.attributes.assetDeliveryState?.state))) break; await new Promise((r) => setTimeout(r, 5000)) }
  return L.map((x) => `${x.attributes.fileName} ${x.attributes.assetDeliveryState?.state}${(x.attributes.assetDeliveryState?.errors || []).map((e) => ` ${e.code}`).join('')}`).join(' · ')
})
// Lo que pone PINGU a mano: solo si está o no, nunca lo que dice (este registro es público).
await paso('datos para quien la revisa', async () => { const d = await api(`appStoreVersions/${v.id}/appStoreReviewDetail`); const a = d?.attributes || {}; return `contacto ${Boolean(a.contactPhone && a.contactEmail)} · cuenta ${Boolean(a.demoAccountName && a.demoAccountPassword)} · notas ${Boolean(a.notes)}` })
await paso('precio', async () => { const P = await api(`apps/${app.id}/appPriceSchedule`); return P ? 'puesto' : 'sin poner' })
process.exit(mal ? 5 : 0)
