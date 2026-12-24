// Lo que la app deja fuera de ella: los widgets de la pantalla de inicio y mandar una foto a una
// historia de Instagram. De momento solo Android (en el iPhone, los widgets son otra app aparte).
import { requireOptionalNativeModule } from 'expo'

const nativo = requireOptionalNativeModule('PokeDocCasa')
export const HAY_CASA = Boolean(nativo)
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
