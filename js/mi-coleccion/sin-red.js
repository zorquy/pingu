const BD = 'pokedoc-sin-red'
const ALMACEN = 'copias'
const YO = 'pokedoc-sin-red-yo'

let bd = null
function abrir(idb = globalThis.indexedDB) {
  if (!idb) return Promise.resolve(null)
  if (bd) return bd
  bd = new Promise((ok) => {
    try {
      const pet = idb.open(BD, 1)
      pet.onupgradeneeded = () => { if (!pet.result.objectStoreNames.contains(ALMACEN)) pet.result.createObjectStore(ALMACEN) }
      pet.onsuccess = () => ok(pet.result)
      pet.onerror = () => ok(null)
      pet.onblocked = () => ok(null)
    } catch { ok(null) }
  })
  return bd
}
const enTransaccion = async (modo, hacer) => {
  const db = await abrir()
  if (!db) return null
  return new Promise((ok) => {
    try {
      const tx = db.transaction(ALMACEN, modo)
      const pet = hacer(tx.objectStore(ALMACEN))
      tx.oncomplete = () => ok(pet?.result ?? true)
      tx.onerror = () => ok(null)
      tx.onabort = () => ok(null)
    } catch { ok(null) }
  })
}

export const guardarCopia = (clave, valor, en = Date.now()) => enTransaccion('readwrite', (s) => s.put({ valor, en }, clave))
export const leerCopia = (clave) => enTransaccion('readonly', (s) => s.get(clave))
// En la app, además, las de las demás pantallas (1626, js/app-temprano.js).
export const olvidarCopias = () => Promise.all([enTransaccion('readwrite', (s) => s.clear()), globalThis.PokeDocApp?.olvidar?.()])

export function esFalloDeRed(err, nav = globalThis.navigator) {
  if (nav && nav.onLine === false) return true
  const texto = `${err?.name || ''} ${err?.message || ''} ${err?.details || ''}`
  return /Failed to fetch|NetworkError|Load failed|network connection was lost|ERR_INTERNET_DISCONNECTED|fetch failed/i.test(texto)
}

// De cuándo es lo que se está enseñando: null = de la red (lo de ahora).
let copiaDe = null
export const fechaDeLaCopia = () => copiaDe

export async function conCopia(clave, pedir, { esMapa = false, guardar = guardarCopia, leer = leerCopia, nav = globalThis.navigator } = {}) {
  try {
    const valor = await pedir()
    if (nav?.onLine === false) {
      if (esMapa ? !valor?.size : !valor?.length) throw new Error('Failed to fetch')
      return valor
    }
    void guardar(clave, esMapa ? [...valor] : valor)
    return valor
  } catch (err) {
    if (!esFalloDeRed(err, nav)) throw err
    const c = await leer(clave)
    if (!c) throw err
    copiaDe = copiaDe ? Math.min(copiaDe, c.en) : c.en
    return esMapa ? new Map(c.valor) : c.valor
  }
}

export function recordarQuienSoy(id, almacen = globalThis.localStorage) {
  try { if (id) almacen.setItem(YO, id) } catch {}
}
export function quienEraSinRed(almacen = globalThis.localStorage, nav = globalThis.navigator) {
  if (nav?.onLine !== false) return null
  try { return almacen.getItem(YO) || null } catch { return null }
}
export function olvidarQuienSoy(almacen = globalThis.localStorage) {
  try { almacen.removeItem(YO) } catch {}
}

// «13 de noviembre, 18:02»: lo que dice el aviso.
export function textoDeLaCopia(en, ahora = new Date()) {
  const d = new Date(en)
  if (Number.isNaN(d.getTime())) return 'Sin cobertura: tu colección tal como la guardaste en este navegador.'
  const mismoDia = d.toDateString() === ahora.toDateString()
  const cuando = mismoDia
    ? `hoy a las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
    : `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })} a las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
  return `Sin cobertura: tu colección tal como estaba ${cuando}. Lo que añadas se guarda al volver la red.`
}
