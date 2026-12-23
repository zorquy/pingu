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
