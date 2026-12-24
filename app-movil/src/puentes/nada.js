// Lo que en la web pinta en la página (hojas de estilo, avisos flotantes…) aquí no hace nada:
// la app tiene sus piezas nativas.
import { avisar } from '../base/avisar'
export const showToast = (texto, tipo) => avisar(texto, tipo)
export const hojaInyectada = async () => {}
export const logError = () => {}
export const logClientError = () => {}
export default {}
