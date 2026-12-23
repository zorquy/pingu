// El lector de cartas (Android: CameraX y ML Kit; iPhone: AVFoundation y Vision). En la web, y en
// un paquete que no lo lleve, no existe: `HAY_LECTOR` lo dice y la pantalla ofrece buscarla.
import { requireNativeView, requireOptionalNativeModule } from 'expo'

const nativo = requireOptionalNativeModule('PokeDocLector')
export const HAY_LECTOR = Boolean(nativo)
export const Lector = nativo ? requireNativeView('PokeDocLector') : null
export const leerFoto = (uri, idioma = 'es') => (nativo ? nativo.leerFoto(uri, idioma) : Promise.resolve([]))
