// El lector de cartas (Android: CameraX y ML Kit; iPhone: AVFoundation y Vision). En la web, y en
// un paquete que no lo lleve, no existe: `HAY_LECTOR` lo dice y la pantalla ofrece buscarla.
import { requireNativeView, requireOptionalNativeModule } from 'expo'

const nativo = requireOptionalNativeModule('PokeDocLector')
export const HAY_LECTOR = Boolean(nativo)
export const Lector = nativo ? requireNativeView('PokeDocLector') : null
// Qué carta hay en una foto: { parecidas, lineas, hay, esquinas }.
export const leerFoto = (uri, idioma = '') => (nativo ? nativo.leerFoto(uri, idioma) : Promise.resolve({ lineas: [], parecidas: [] }))
// Las que llevan ese número y ese total, con lo que se parecen a la última que se ha mirado.
export const conNumero = (numeros, total) => (nativo?.conNumero && total ? nativo.conNumero(numeros, total).catch(() => []) : Promise.resolve([]))
// Las huellas de las cartas: cuáles lleva puestas, y poner otras bajadas (dos ficheros).
export const versionDeHuellas = () => { try { return nativo?.versionDeHuellas() || '' } catch { return '' } }
export const ponerHuellas = (indice, cartas) => (nativo ? nativo.ponerHuellas(indice, cartas) : Promise.resolve(''))
