// Lo que el código compartido con la web espera encontrar (tanda 1661). No es un navegador:
// son tres cosas sueltas que esos módulos nombran y que aquí tienen su versión nativa.
import 'react-native-url-polyfill/auto'
import 'expo-sqlite/localStorage/install'
import * as Cripto from 'expo-crypto'

export const WEB = 'https://pokedoc.es'
// Las funciones de servidor se piden con la ruta suelta («/.netlify/functions/sets»).
const pedir = globalThis.fetch
globalThis.fetch = (que, opciones) => pedir(typeof que === 'string' && que.startsWith('/') ? WEB + que : que, opciones)
if (!AbortSignal.timeout) AbortSignal.timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal }
// Entrar con Google comprueba la vuelta con un código propio (PKCE): hace falta cifrado de verdad.
if (!globalThis.crypto?.subtle) globalThis.crypto = { ...(globalThis.crypto || {}), getRandomValues: Cripto.getRandomValues, randomUUID: Cripto.randomUUID, subtle: { digest: (alg, d) => Cripto.digest(typeof alg === 'string' ? alg : alg.name, d) } }

// El punto de los miles (1675). El iPhone y Android no entienden `useGrouping: 'always'` y, como manda la norma del
// español, escriben «2436,29 €» sin punto cuando son cuatro cifras. En la web va siempre, y aquí también.
export const conPunto = (s) => String(s).replace(/(^|[^\d.,])(\d)(\d{3})(?!\d)/, '$1$2.$3')
const Formato = Intl.NumberFormat
if (!/\./.test(new Formato('es-ES', { useGrouping: 'always' }).format(1234))) {
  const toca = (l, o) => /^es/.test(String(l)) && o?.useGrouping !== false
  Intl.NumberFormat = function NumberFormat(l, o) {
    const f = new Formato(l, o)
    return toca(l, o) ? { format: (n) => conPunto(f.format(n)), formatToParts: (n) => f.formatToParts(n), resolvedOptions: () => f.resolvedOptions() } : f
  }
  const suelto = Number.prototype.toLocaleString
  // eslint-disable-next-line no-extend-native
  Number.prototype.toLocaleString = function (l, o) { const s = suelto.call(this, l, o); return toca(l, o) ? conPunto(s) : s }
}
