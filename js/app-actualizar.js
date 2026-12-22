// LA APP SE PONE AL DÍA SOLA (1618; rehecho en la 1623). La web va dentro de la
// app; esto mira si en pokedoc.es hay una versión más nueva, baja lo que ha
// cambiado a `pd-web/<versión>/` y lo apunta en `pd-web/actual.txt`. Quien sirve
// los ficheros (Capa.java en Android, Rutas en RutasRouter.swift en iOS) mira
// ese fichero en cada cambio de página, así que lo nuevo sale en la siguiente
// pantalla, sin cerrar la app.
//
// Lo que se aprendió en la 1623 repasando la primera versión:
// · Cada pantalla es una PÁGINA: al tocar un enlace, esta descarga muere. Así
//   que se reanuda: cada fichero se baja con otro nombre y se renombra al
//   acabar, y la página siguiente sigue por los que faltan.
// · Nunca se borra la versión que se está sirviendo ni la que espera turno.
// · Un fichero que no cuadra con su huella (un despliegue a mitad, una wifi
//   con portal) no entra: la app se quedaría con una web rota.
// · Si la app instalada es más nueva que lo publicado, no se baja lo viejo.
// · Una versión que no llega a arrancar se descarta sola (mala.txt lo escribe
//   el lado nativo, que es quien ve que no arrancó) y no se vuelve a bajar.
export const WEB = 'https://pokedoc.es'
// Lo que no va dentro (la misma lista que FUERA en app-nativa/empaquetar.mjs;
// que no se separen lo vigila test-tanda-1623.mjs).
export const NO_VA_DENTRO = ['/assets/arranque/', '/assets/social/', '/assets/redes/', '/assets/correo/', '/assets/kit-creadores/pokedoc-kit-creadores.zip']
const DIR = 'pd-web'
const A_LA_VEZ = 4

const plugin = (nombre, win) => win.Capacitor?.Plugins?.[nombre] || null

// Qué ficheros hay que bajar para pasar de lo que hay a `nueva`: los que no
// son iguales a los de dentro de la app (`base`). De los que ya estaban en la
// versión bajada anterior (`ahora`, en `capaActual`) se copia el fichero en vez
// de bajarlo otra vez. Pura, para probarla sin app.
export function planDeActualizacion({ base, ahora, nueva, capaActual = null }) {
  const todo = (h) => ({ ...(h?.f || {}), ...(h?.p || {}) })
  const B = todo(base)
  const A = todo(ahora)
  const bajar = []
  const copiar = []
  for (const [ruta, huella] of Object.entries(todo(nueva))) {
    if (B[ruta] === huella || NO_VA_DENTRO.some((d) => ruta.startsWith(d))) continue
    if (capaActual && A[ruta] === huella) copiar.push(ruta)
    else bajar.push(ruta)
  }
  return { bajar, copiar }
}

// ¿Está bien lo bajado? Los css, js y dibujos, contra su huella (sha1, doce
// cifras: generar-huellas.mjs). Las páginas no se pueden comparar: Netlify les
// mete su medidor al servirlas, así que basta con que estén enteras.
export async function estaBien({ ruta, huella, base64, win = window }) {
  const bin = win.atob(base64)
  if (ruta.endsWith('.html')) return /<\/html>\s*$/i.test(bin)
  if (/\.(json|webmanifest)$/.test(ruta)) {
    try { JSON.parse(bin); return true } catch { return false }
  }
  // En el iPhone la página es capacitor:// y puede no haber crypto.subtle.
  if (!win.crypto?.subtle) return bin.length > 0
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  const sha = new Uint8Array(await win.crypto.subtle.digest('SHA-1', bytes))
  return [...sha].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12) === huella
}

const leer = (fs, path) => fs.readFile({ path: `${DIR}/${path}`, directory: 'DATA', encoding: 'utf8' }).then((r) => String(r.data).trim()).catch(() => '')
const escribir = (fs, path, data) => fs.writeFile({ path: `${DIR}/${path}`, data, directory: 'DATA', encoding: 'utf8', recursive: true })
const texto = async (http, url) => String((await http.get({ url, responseType: 'text' })).data ?? '')

// Las versiones bajadas que ya no sirven a nadie. `quedan`: la que se está
// sirviendo, la que espera y la que se va a bajar.
async function limpiar(fs, quedan) {
  try {
    const { files } = await fs.readdir({ path: DIR, directory: 'DATA' })
    for (const f of files || []) {
      const n = typeof f === 'string' ? f : f.name
      if (/^[0-9a-f]{12}$/.test(n || '') && !quedan.includes(n)) await fs.rmdir({ path: `${DIR}/${n}`, directory: 'DATA', recursive: true }).catch(() => {})
    }
  } catch {}
}

let actualizando = false
export async function buscarActualizacion({ win = window, ahoraMs = Date.now(), alAvanzar = () => {} } = {}) {
  const http = plugin('CapacitorHttp', win)
  const fs = plugin('Filesystem', win)
  if (!http || !fs?.downloadFile) return { hecho: false, motivo: 'sin plugins' }
  if (actualizando) return { hecho: false, motivo: 'en ello' }
  actualizando = true
  try {
    const cual = async () => (await texto(http, `${WEB}/huellas-app.txt?t=${ahoraMs}-${Math.random().toString(36).slice(2, 8)}`)).trim()
    const remota = await cual()
    if (!/^[0-9a-f]{12}$/.test(remota)) return { hecho: false, motivo: 'sin versión' }
    const local = async (r) => (await win.fetch(r, { cache: 'no-store' })).json()
    const [ahora, base] = [await local('/huellas.json'), await local('/huellas-base.json')]
    const pendiente = await leer(fs, 'actual.txt')
    await limpiar(fs, [ahora.va, pendiente, remota])
    if (ahora.va === remota) return { hecho: false, motivo: 'al día' }
    if (pendiente === remota) return { hecho: false, motivo: 'ya bajada' }
    if (await leer(fs, 'mala.txt') === remota) return { hecho: false, motivo: 'no arrancó' }
    const nueva = JSON.parse(await texto(http, `${WEB}/huellas.json?t=${ahoraMs}`))
    if (nueva?.va !== remota) return { hecho: false, motivo: 'a medias' }
    if (base.t && nueva.t && nueva.t < base.t) return { hecho: false, motivo: 'la app es más nueva' }

    const capaActual = ahora.va !== base.va ? ahora.va : null
    const { bajar, copiar } = planDeActualizacion({ base, ahora, nueva, capaActual })
    const huellas = { ...nueva.f, ...nueva.p }
    const dir = `${DIR}/${remota}`
    const cuenta = { bajados: 0, copiados: 0, estaban: 0 }
    const pasos = [...copiar.map((ruta) => ({ ruta, copia: true })), ...bajar.map((ruta) => ({ ruta }))]
    const total = pasos.length
    const uno = async ({ ruta, copia }) => {
      const to = `${dir}${ruta}`
      const ya = await fs.stat({ path: to, directory: 'DATA' }).then(() => true, () => false)
      if (ya) { cuenta.estaban++; return }
      const tmp = `${to}.${ahoraMs.toString(36)}`
      if (copia) {
        const bien = await fs.mkdir({ path: to.slice(0, to.lastIndexOf('/')), directory: 'DATA', recursive: true }).catch(() => {})
          .then(() => fs.copy({ from: `${DIR}/${capaActual}${ruta}`, to: tmp, directory: 'DATA', toDirectory: 'DATA' })).then(() => true, () => false)
        if (bien) { await fs.rename({ from: tmp, to, directory: 'DATA', toDirectory: 'DATA' }); cuenta.copiados++; return }
      }
      await fs.downloadFile({ url: `${WEB}${ruta}`, path: tmp, directory: 'DATA', recursive: true })
      const { data } = await fs.readFile({ path: tmp, directory: 'DATA' })
      if (!(await estaBien({ ruta, huella: huellas[ruta], base64: data, win }))) {
        await fs.deleteFile({ path: tmp, directory: 'DATA' }).catch(() => {})
        throw new Error(`no cuadra ${ruta}`)
      }
      await fs.rename({ from: tmp, to, directory: 'DATA', toDirectory: 'DATA' })
      cuenta.bajados++
    }
    // Varios a la vez: de uno en uno, cien ficheros por datos móviles son un minuto.
    // Si uno falla, los demás acaban el suyo y se para: seguir bajando con esto
    // ya devuelto chocaría con el intento siguiente.
    let i = 0
    let hechos = 0
    let fallo = null
    await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, total) }, async () => {
      while (i < total && !fallo) {
        try { await uno(pasos[i++]) } catch (e) { fallo ||= e; return }
        alAvanzar(++hechos, total)
      }
    }))
    if (fallo) throw fallo
    // Si se ha desplegado otra mientras tanto, esta ya es vieja: a la próxima.
    if (await cual() !== remota) return { hecho: false, motivo: 'a medias' }
    await escribir(fs, `${remota}/huellas.json`, JSON.stringify(nueva))
    // Sobre qué app se bajó: con una app más nueva, esta versión no vale (falta
    // en ella lo que era igual en la app de antes).
    await escribir(fs, `${remota}/base.txt`, base.va)
    await escribir(fs, 'actual.txt', remota)
    return { hecho: true, version: remota, ...cuenta }
  } catch (e) {
    return { hecho: false, motivo: String(e?.message || e), error: true }
  } finally {
    actualizando = false
  }
}

// «HA ARRANCADO»: el lado nativo cuenta los arranques de una versión recién
// bajada y, si tres seguidos no llegan hasta aquí, vuelve a la de dentro.
async function marcarBuena(win) {
  const fs = plugin('Filesystem', win)
  if (!fs?.writeFile) return
  try {
    if (win.sessionStorage.getItem('pd-app-buena')) return
    const { va } = await (await win.fetch('/huellas.json', { cache: 'no-store' })).json()
    if (va && va === await leer(fs, 'actual.txt')) await escribir(fs, 'buena.txt', va)
    win.sessionStorage.setItem('pd-app-buena', va || '1')
  } catch {}
}

// Cuándo se mira: al abrir y al volver a la app, como mucho cada media hora.
// La hora se apunta al ACABAR (si no, una descarga cortada por un cambio de
// página no seguía hasta media hora después); si falla, a los cinco minutos.
const CLAVE_MIRADA = 'pd-app-mirada'
const CADA = 30 * 60 * 1000
export function montarActualizaciones(win = window) {
  const mirar = async () => {
    try { if (Date.now() < Number(win.localStorage.getItem(CLAVE_MIRADA) || 0) + CADA) return } catch {}
    if (win.navigator.onLine === false) return
    const r = await buscarActualizacion({ win }).catch(() => ({ error: true }))
    if (r.motivo === 'en ello') return
    try { win.localStorage.setItem(CLAVE_MIRADA, String(Date.now() - (r.error ? CADA - 5 * 60 * 1000 : 0))) } catch {}
  }
  win.setTimeout(() => void marcarBuena(win), 1500)
  win.setTimeout(() => void mirar(), 3000)
  plugin('App', win)?.addListener?.('resume', () => void mirar())
}
