// Lo que la app deja fuera de ella: los widgets de la pantalla de inicio y mandar una foto a una
// historia de Instagram. En el iPhone (1686), los widgets y la isla están en targets/widgets.
import { requireOptionalNativeModule } from 'expo'

const nativo = requireOptionalNativeModule('PokeDocCasa')
export const HAY_CASA = Boolean(nativo)
// Lo de cada sistema: el servicio de la ronda, el azulejo y la historia de Instagram son de Android; la isla y el buscador, del iPhone.
export const HAY_SERVICIO = Boolean(nativo?.empezarRonda), HAY_AZULEJO = Boolean(nativo?.ponerAzulejo), HAY_HISTORIAS = Boolean(nativo?.aInstagram)
export const HAY_ISLA = Boolean(nativo?.pintarRonda), HAY_BUSCADOR = Boolean(nativo?.indexar)
export const pintarRonda = async (d) => { try { return Boolean(await nativo?.pintarRonda(JSON.stringify(d))) } catch { return false } }
export const quitarRonda = () => { nativo?.quitarRonda?.().catch(() => {}) }
export const indexar = (L) => nativo?.indexar(JSON.stringify(L))
// Lo que han pedido Siri, el centro de control o el buscador del iPhone: una ruta, una vez.
export const loQueAbre = () => { try { return nativo?.loQueAbre?.() || '' } catch { return '' } }
// Los widgets no piden nada por su cuenta: enseñan lo último que les deja la app.
export const dejarWidgets = (datos) => { try { nativo?.dejarWidgets(JSON.stringify(datos)) } catch {} }
export const pegarWidget = (cual) => { try { return Boolean(nativo?.pegarWidget(cual)) } catch { return false } }
// «Escanear» en los ajustes rápidos de Android. Falso si hay que ponerlo a mano.
export const ponerAzulejo = () => { try { return Boolean(nativo?.ponerAzulejo()) } catch { return false } }
// Tu ronda, fija en la pantalla de bloqueo mientras dura el torneo (Ronda.kt).
export const empezarRonda = (datos) => { try { return Boolean(nativo?.empezarRonda(JSON.stringify(datos))) } catch { return false } }
export const pararRonda = () => { try { nativo?.pararRonda() } catch {} }
// Falso si no hay Instagram: entonces se usa la hoja de compartir de siempre.
export const aInstagram = async (uri) => { try { return Boolean(await nativo?.aInstagram(uri)) } catch { return false } }
