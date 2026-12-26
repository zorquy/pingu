// El service worker de PokeDoc: las notificaciones push y, desde la 745,
// la página «Sin conexión».
//
// La regla de siempre sigue en pie: un fallo aquí jamás puede dejar la web
// sirviendo ficheros viejos. La página «Sin conexión» solo se sirve cuando
// una NAVEGACIÓN no llega a la red; los ficheros y las páginas de la web,
// desde la 786 y la 897, desde su caché, por generaciones (982, abajo).
const CACHE = 'pokedoc-sin-conexion-2'
const PAGINA = '/sin-conexion.html'
// Las fotos de las listas del modo evento (1029), que guarda la propia página.
const FOTOS_EVENTO = 'pokedoc-evento-fotos'

self.addEventListener('install', (e) => {
  // La versión nueva entra sin esperar a que se cierren las pestañas.
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(PAGINA, { cache: 'reload' }))).catch(() => {}))
})

self.addEventListener('activate', (e) => {
  // Las cachés de versiones anteriores de esta página, fuera. Las de cada
  // generación de la web (982) no: esas las recoge `renovar`.
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('pokedoc-') && k !== CACHE && k !== LECTURA && k !== ESTADO && k !== 'pokedoc-compartido' && !DE_GENERACION.test(k)).map((k) => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim())
  )
})

// LOS FICHEROS DE LA WEB, AL MOMENTO (786, LO1). Las hojas, los módulos y
// las imágenes propias se sirven desde la caché y se revisan por detrás
// («stale-while-revalidate»): con `max-age=0` cada pantalla preguntaba por
// sus 25 o 30 ficheros antes de pintar, y en la app instalada con 4G regular
// era medio segundo en blanco.
const esFichero = (url) => url.origin === self.location.origin && /^\/(css|js|assets)\//.test(url.pathname)

// LAS PÁGINAS, TAMBIÉN AL MOMENTO (897, R5): las páginas de la casa se
// sirven de su caché y se revisan por detrás, como los ficheros. Solo la
// dirección pelada (`/foro`, `/aprender.html`): con consulta o con más trozos
// el servidor puede contestar otra cosa (meta-social reescribe /guia, /carta,
// /coleccion, /curso y /categoria; /usuario y /tema llegan por reescritura).
// Fuera también las que son otra cosa: el evento y las de leer tienen su
// caché, /sin-conexion es el respaldo, y /auth, /reset-password, /onboarding
// y /admin no se abren «al momento» desde ninguna barra.
const SIN_PAGINA = new Set(['evento', 'compartir', 'feria', 'sin-conexion', 'auth', 'reset-password', 'onboarding', 'admin', 'guia', 'carta', 'coleccion', 'curso', 'categoria', 'editor-guia', '404'])
function esPaginaDeCache(url) {
  if (url.origin !== self.location.origin || url.search) return false
  const m = /^\/([a-z0-9-]*)(\.html)?$/.exec(url.pathname)
  return !!m && !SIN_PAGINA.has(m[1])
}

// UN DESPLIEGUE, POR GENERACIONES (982). Ficheros y páginas van en dos
// cachés por GENERACIÓN (`pokedoc-ficheros-N`, `pokedoc-paginas-N`), y la que
// se sirve es la que apunta ESTADO. La regla de siempre —nunca mezclar
// módulos de dos despliegues, que rompe la página entera (la 510, la 910)—
// se cumplía vaciando las dos al primer cambio visto; con ~20 despliegues al
// día eso era bajarlo todo casi en cada visita (medido: la segunda página,
// de 0,4 a 2,2 s en Mi colección). Ahora, al ver un cambio, `renovar` llena
// la generación siguiente por detrás preguntando fichero a fichero «¿ha
// cambiado?» (un 304 no baja nada) y al acabar cambia el puntero DE UNA VEZ.
// Mientras tanto la de antes sigue entera.
//
// Y cada pestaña se queda con SU generación (`genDe`): una página que llegó
// de la red durante la renovación ya es del despliegue nuevo y sus módulos
// no salen de la caché vieja; una que salió de la caché vieja sigue con lo
// viejo aunque el puntero cambie. Si el worker se ha dormido y no sabe de
// quién es una pestaña, la activa (y si aun así llega una mezcla, la página
// se recarga sola: error-log.js, la 910).
const ESTADO = 'pokedoc-estado-1'
const DE_GENERACION = /^pokedoc-(ficheros|paginas)-(\d+)$/
const ficheros = (g) => `pokedoc-ficheros-${g}`
const paginas = (g) => `pokedoc-paginas-${g}`
let activa = null
const genActiva = () =>
  (activa ??= caches.open(ESTADO).then((c) => c.match('/__generacion')).then(async (r) => (r ? Number(await r.text()) || 1 : 1)).catch(() => 1))
const genDe = new Map()
function apuntar(id, g) {
  if (!id) return
  genDe.set(id, g)
  // Las pestañas cerradas no avisan: se olvidan las más viejas.
  if (genDe.size > 100) genDe.delete(genDe.keys().next().value)
}
const genDelCliente = async (id) => (id && genDe.get(id)) || genActiva()
let renovando = null
let renovandoA = 0
// Tres renovaciones fallidas seguidas (sin red a medias, una caché que no
// deja escribir): se vuelve a lo de antes, vaciar, que nunca sirve lo viejo.
let fallos = 0

const firma = (r) => r.headers.get('etag') || r.headers.get('last-modified')
async function distintas(guardada, fresca) {
  // La firma es el `etag` (Netlify lo pone) o la fecha; sin ninguna, el contenido.
  if (firma(guardada) && firma(fresca)) return firma(guardada) !== firma(fresca)
  return (await guardada.clone().text()) !== (await fresca.clone().text())
}
const sirve = (r) => r.ok && r.type === 'basic' && !r.redirected

// LAS HUELLAS (1311, C4). El despliegue escribe huellas.txt (la versión de
// todo, doce cifras) y huellas.json (la huella de cada fichero de css/, js/
// y assets/), con herramientas/generar-huellas.mjs. Antes, cada fichero que
// se servía de la caché se volvía a preguntar por detrás: 25 o 30 peticiones
// por pantalla aunque no hubiera cambiado nada. Ahora se pregunta huellas.txt
// como mucho una vez por minuto; si es la misma de la generación activa, no
// se pregunta nada más. Si ha cambiado (un despliegue), se baja huellas.json
// y `renovar` copia sin preguntar lo que tiene la misma huella y pide solo lo
// que ha cambiado. Sin huellas (la web de antes, un fallo), todo como antes.
const HUELLAS_CADA_MS = 60000
let huellasVistas = null
let huellasMiradas = 0
let ultimoMapa = null
const llaveDeHuellas = (g) => `/__huellas-${g}`
const rutaDe = (req) => new URL(req.url || req, self.location.href).pathname
const esMapa = (m) => Boolean(m && typeof m.v === 'string' && m.f && typeof m.f === 'object')
async function huellasDeGeneracion(g) {
  try {
    const r = await (await caches.open(ESTADO)).match(llaveDeHuellas(g))
    const m = r ? await r.json() : null
    return esMapa(m) ? m : null
  } catch {
    return null
  }
}
function huellasDeLaRed() {
  if (huellasVistas && Date.now() - huellasMiradas < HUELLAS_CADA_MS) return huellasVistas
  huellasMiradas = Date.now()
  huellasVistas = (async () => {
    const r = await fetch('/huellas.txt', { cache: 'no-cache', credentials: 'same-origin' })
    if (!r.ok) return null
    const v = (await r.text()).trim()
    if (!/^[0-9a-f]{12}$/.test(v)) return null
    if (ultimoMapa?.v === v) return ultimoMapa
    const suyas = await huellasDeGeneracion(await genActiva())
    if (suyas?.v === v) return (ultimoMapa = suyas)
    const m = await (await fetch('/huellas.json', { cache: 'no-cache', credentials: 'same-origin' })).json()
    // El txt y el json se piden en dos veces: uno de otro despliegue no vale.
    return esMapa(m) && m.v === v ? (ultimoMapa = m) : null
  })().catch(() => null)
  return huellasVistas
}
// ¿Es esto lo que dice su huella? Sin mapa, o con un fichero que no está en
// él, sí: lo que no se sabe no se rechaza. Lo que no casa (la red aún sirve
// lo de antes, o ya lo de después) no se guarda: se pedirá cuando haga falta.
async function casaConHuella(req, r, mapa) {
  const h = mapa?.f?.[rutaDe(req)]
  if (!h) return true
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', await r.clone().arrayBuffer()))
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12) === h
}

// ¿Ha cambiado esto? Con la firma de lo guardado: un 304 es «no», sin bajar nada.
async function comoQuedaEn(req, guardada) {
  const cab = {}
  if (guardada.headers.get('etag')) cab['if-none-match'] = guardada.headers.get('etag')
  else if (guardada.headers.get('last-modified')) cab['if-modified-since'] = guardada.headers.get('last-modified')
  const r = await fetch(new Request(req.url, { headers: cab, cache: 'no-store', credentials: 'same-origin' }))
  if (r.status === 304) return guardada
  return sirve(r) ? r : null
}

function renovar(g, disparo, fresca, mapa = null) {
  if (renovando) return renovando
  const n = g + 1
  renovandoA = n
  renovando = (async () => {
    // Con las huellas de la generación de ahora y las nuevas, lo que no ha
    // cambiado se copia sin preguntar.
    const viejo = mapa ? await huellasDeGeneracion(g) : null
    const pares = [
      [await caches.open(ficheros(g)), await caches.open(ficheros(n))],
      [await caches.open(paginas(g)), await caches.open(paginas(n))],
    ]
    if (disparo) await pares[esFichero(new URL(disparo.url || disparo, self.location.href)) ? 0 : 1][1].put(disparo, fresca)
    let preguntadas = 0
    let sinRespuesta = 0
    for (const [vieja, nueva] of pares) {
      const claves = await vieja.keys()
      // De seis en seis, como un navegador por servidor.
      for (let i = 0; i < claves.length; i += 6) {
        await Promise.all(claves.slice(i, i + 6).map(async (req) => {
          if (await nueva.match(req)) return
          const guardada = await vieja.match(req)
          if (!guardada) return
          if (mapa && esFichero(new URL(req.url))) {
            const ruta = rutaDe(req)
            // Ya no está en la web: no pasa a la generación nueva.
            if (!mapa.f[ruta]) return
            if (viejo?.f?.[ruta] === mapa.f[ruta]) {
              await nueva.put(req, guardada)
              return
            }
          }
          preguntadas++
          const r = await comoQuedaEn(req, guardada).catch(() => null)
          // Lo que no se ha podido preguntar no entra: se pedirá a la red.
          if (!r) sinRespuesta++
          else if (await casaConHuella(req, r, mapa)) await nueva.put(req, r)
        }))
      }
    }
    // Si se ha ido la red a mitad, cambiar dejaría una caché medio vacía (y
    // sin nada para cuando no haya cobertura): se queda la de antes.
    if (sinRespuesta > preguntadas / 2) throw new Error('sin red para renovar')
    const estado = await caches.open(ESTADO)
    if (mapa) await estado.put(llaveDeHuellas(n), new Response(JSON.stringify(mapa)))
    await estado.put('/__generacion', new Response(String(n)))
    activa = Promise.resolve(n)
    fallos = 0
    // La de antes se queda para las pestañas que aún la usan; las anteriores, fuera.
    for (const k of await caches.keys()) {
      const m = DE_GENERACION.exec(k)
      if (m && Number(m[2]) < g) {
        await caches.delete(k)
        await estado.delete(llaveDeHuellas(Number(m[2])))
      }
    }
  })()
    .catch(async () => {
      if (++fallos >= 3) {
        fallos = 0
        await Promise.all([caches.delete(ficheros(g)), caches.delete(paginas(g)), caches.delete(ficheros(n)), caches.delete(paginas(n))]).catch(() => {})
      } else await Promise.all([caches.delete(ficheros(n)), caches.delete(paginas(n))]).catch(() => {})
    })
    .finally(() => {
      renovando = null
      renovandoA = 0
    })
  return renovando
}

// Pide a la red lo de la generación `g` y lo guarda donde toca: en la suya si
// es la activa (o la que se está llenando); en una vieja, no se escribe.
async function revisar(peticion, tipo, guardada, g) {
  const fresca = await fetch(peticion, { cache: 'no-cache' })
  // Una respuesta que viene de una redirección no sirve para una navegación.
  if (!sirve(fresca)) return fresca
  // Con copia, quien espera esto es la revisión por detrás: puede esperar a
  // que se llene la generación nueva.
  const actual = await genActiva()
  if (guardada && (await distintas(guardada, fresca))) {
    // Desde una generación ya pasada no se renueva: esa la renovó otra.
    if (g === actual) await renovar(g, peticion, fresca.clone())
    return fresca
  }
  if (g === actual || g === renovandoA) {
    // Un fichero que no casa con las huellas de su generación es de otro
    // despliegue: se usa, pero no se guarda en ella.
    if (tipo !== 'ficheros' || (await casaConHuella(peticion, fresca, await huellasDeGeneracion(g)))) {
      await (await caches.open(tipo === 'ficheros' ? ficheros(g) : paginas(g))).put(peticion, fresca.clone())
    }
  }
  return fresca
}

// Un fichero servido de la caché: ¿sigue al día? Con huellas, se mira la
// versión (una petición pequeña por minuto como mucho); sin ellas, el fichero.
async function alDia(req, guardada, g) {
  const mapa = await huellasDeLaRed()
  if (!mapa) return revisar(req, 'ficheros', guardada, g)
  // Una pestaña de una generación pasada: lo nuevo ya lo trajo otra.
  if (g !== (await genActiva())) return
  if ((await huellasDeGeneracion(g))?.v === mapa.v) return
  return renovar(g, null, null, mapa)
}

// Una página de la casa: la copia guardada ya, y la red por detrás (897).
// La petición de navegación no se puede volver a hacer con otras opciones
// («Cannot construct a Request with mode navigate and a RequestInit»), así
// que la revisión va por la dirección, que es también la llave.
async function paginaDeCasa(req, e) {
  const g = await genActiva()
  const guardada = await (await caches.open(paginas(g))).match(req.url)
  if (guardada) {
    apuntar(e.resultingClientId, g)
    e.waitUntil(revisar(req.url, 'paginas', guardada, g).catch(() => {}))
    return guardada
  }
  // De la red: si hay una renovación en marcha, esta página ya es del despliegue nuevo.
  const de = renovandoA || g
  apuntar(e.resultingClientId, de)
  return revisar(req.url, 'paginas', null, de).catch(async () => (await caches.match(PAGINA)) || Response.error())
}

async function paginaPeladaGuardada(url) {
  if (url.origin !== self.location.origin || !url.search) return null
  const pelada = new URL(url.pathname, url.origin)
  if (!esPaginaDeCache(pelada)) return null
  const c = await caches.open(paginas(await genActiva()))
  const sinHtml = pelada.href.replace(/\.html$/, '')
  return (await c.match(sinHtml)) || (await c.match(`${sinHtml}.html`)) || null
}

async function ficheroDeCasa(req, e) {
  const g = await genDelCliente(e.clientId)
  const guardada = await (await caches.open(ficheros(g))).match(req)
  if (guardada) {
    e.waitUntil(alDia(req, guardada, g).catch(() => {}))
    return guardada
  }
  return revisar(req, 'ficheros', null, g)
}

// ADELANTARSE (985): la página le pide al worker que baje una página de la
// casa (al poner el dedo en un enlace) o las secciones de la barra (en wifi,
// tras la primera visita), con sus hojas y sus módulos, y lo que importan esos
// módulos fijos, hasta MAX_PRECARGA ficheros. Lo que ya está guardado no se pide; lo
// que llega se guarda en la generación activa, y si cambia la generación a
// mitad, se para (lo bajado podría ser del despliegue de antes).
const MAX_PRECARGA = 120
const DE_HTML = /<(?:link|script)\b[^>]*?\b(?:href|src)="((?:\/)?(?:css|js)\/[^"?#]+)"/g
// Solo las importaciones fijas: las de `import()` son de lo que se abre al tocar.
const DE_MODULO = /(?:\bfrom\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+\.js)['"]/g

async function precargar(rutas) {
  const g = await genActiva()
  const pc = await caches.open(paginas(g))
  const fc = await caches.open(ficheros(g))
  const mapa = await huellasDeGeneracion(g)
  const vistos = new Set()
  const cola = []
  const pedir = async (url) => {
    const r = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => null)
    return r && sirve(r) ? r : null
  }
  for (const ruta of rutas.slice(0, 12)) {
    const url = new URL(ruta, self.location.origin)
    if (!esPaginaDeCache(url)) continue
    let pagina = await pc.match(url.href)
    if (!pagina) {
      const r = await pedir(url.href)
      if (!r || (await genActiva()) !== g) return
      await pc.put(url.href, r.clone())
      pagina = r
    }
    for (const m of (await pagina.text()).matchAll(DE_HTML)) cola.push(new URL(m[1], url).href)
  }
  while (cola.length && vistos.size < MAX_PRECARGA) {
    const href = cola.shift()
    if (vistos.has(href)) continue
    vistos.add(href)
    const u = new URL(href)
    if (!esFichero(u)) continue
    let r = await fc.match(href)
    if (!r) {
      r = await pedir(href)
      if (!r || (await genActiva()) !== g) return
      if (await casaConHuella(href, r, mapa)) await fc.put(href, r.clone())
    }
    if (u.pathname.endsWith('.js')) for (const m of (await r.text()).matchAll(DE_MODULO)) cola.push(new URL(m[1], u).href)
  }
}

self.addEventListener('message', (e) => {
  if (e.data?.tipo === 'precargar' && Array.isArray(e.data.paginas)) e.waitUntil(precargar(e.data.paginas).catch(() => {}))
})

// LAS PÁGINAS DE LEER (819, VE4): una guía o una noticia ya leída se abre
// aunque la red vaya mal. Red primero; si en dos segundos y medio no ha
// contestado y hay copia de la última vez, la copia (y la red sigue por
// detrás para la siguiente). Sin copia se espera a la red, como siempre: un
// fallo de red sin copia es la página «Sin conexión». El texto del artículo
// viene ya en el HTML (lo pinta meta-social en el servidor), así que la copia
// se lee. Se guardan las últimas MAX_LECTURA, no todas.
const LECTURA = 'pokedoc-lectura-1'
const MAX_LECTURA = 30
const ESPERA_LECTURA_MS = 2500
const esDeLeer = (url) => url.origin === self.location.origin && /^\/(guia|noticias)\/[^/]+$/.test(url.pathname)

async function guardarLectura(req, r) {
  // Una respuesta que viene de una redirección no sirve para una navegación.
  if (!r.ok || r.redirected) return
  const cache = await caches.open(LECTURA)
  await cache.put(req, r)
  const claves = await cache.keys()
  for (const k of claves.slice(0, Math.max(0, claves.length - MAX_LECTURA))) await cache.delete(k)
}

async function paginaDeLeer(req, e) {
  const red = fetch(req).then((r) => {
    e.waitUntil(guardarLectura(req, r.clone()).catch(() => {}))
    return r
  })
  const copia = await caches.match(req, { cacheName: LECTURA })
  if (!copia) return red.catch(async () => (await caches.match(PAGINA)) || Response.error())
  const tarde = new Promise((ok) => setTimeout(() => ok(null), ESPERA_LECTURA_MS))
  e.waitUntil(red.catch(() => {}))
  return (await Promise.race([red.catch(() => null), tarde])) || copia
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  // Compartir A PokeDoc desde otra app (1317, A7; `share_target` del
  // manifiesto): llega un POST a /compartir, que es una NAVEGACIÓN, así que va
  // antes que ellas. Una foto se guarda para que la lea el escáner; un enlace
  // o un texto se pasan por la dirección a la página /compartir.
  if (req.method === 'POST' && new URL(req.url).pathname === '/compartir') {
    e.respondWith(recibirCompartido(req))
    return
  }
  if (req.mode === 'navigate') {
    // El modo evento (794 como feria, 1029) es la única PÁGINA que se guarda:
    // se abre en un pabellón sin cobertura. Red primero, y la copia de la
    // última vez. Sus fotos las guarda la propia página (`pokedoc-evento-fotos`).
    if (new URL(req.url).pathname.replace(/\.html$/, '') === '/evento') {
      e.respondWith(
        fetch(req)
          .then(async (r) => { if (r.ok) await (await caches.open(CACHE)).put('/evento', r.clone()); return r })
          .catch(async () => (await caches.match('/evento')) || (await caches.match(PAGINA)) || Response.error())
      )
      return
    }
    if (esDeLeer(new URL(req.url))) {
      e.respondWith(paginaDeLeer(req, e))
      return
    }
    if (esPaginaDeCache(new URL(req.url))) {
      e.respondWith(paginaDeCasa(req, e))
      return
    }
    // Una página de la casa con su consulta (`/mi-coleccion?ver=quiero`) no
    // se guarda, pero sin red se abre la pelada guardada: la página lee la
    // consulta ella sola (1318: tu colección sin cobertura).
    e.respondWith(fetch(req).catch(async () => (await paginaPeladaGuardada(new URL(req.url))) || (await caches.match(PAGINA)) || Response.error()))
    return
  }
  if (req.method !== 'GET') return
  // Las fotos del modo evento (1029): imágenes de otro origen, guardadas a
  // ciegas por la página. Solo si la red no contesta se sirve la copia; lo
  // demás de fuera (la base, las fuentes) no se toca.
  if (req.destination === 'image' && new URL(req.url).origin !== self.location.origin) {
    e.respondWith(fetch(req).catch(async () => (await caches.match(req.url, { cacheName: FOTOS_EVENTO })) || Response.error()))
    return
  }
  if (!esFichero(new URL(req.url))) return
  e.respondWith(ficheroDeCasa(req, e).catch(() => fetch(req)))
})

async function recibirCompartido(req) {
  const a = (ruta) => Response.redirect(new URL(ruta, self.location.origin).href, 303)
  try {
    const datos = await req.formData()
    const foto = datos.getAll('foto').find((f) => f && typeof f === 'object' && /^image\//.test(f.type || ''))
    if (foto) {
      const c = await caches.open('pokedoc-compartido')
      await c.put('/__compartido/foto', new Response(foto, { headers: { 'content-type': foto.type } }))
      return a('/mi-coleccion?ver=buscar&compartida=1')
    }
    const q = new URLSearchParams()
    for (const k of ['url', 'text', 'title']) {
      const v = String(datos.get(k) || '').slice(0, 2000)
      if (v) q.set(k, v)
    }
    return a(`/compartir?${q}`)
  } catch {
    return a('/compartir')
  }
}

self.addEventListener('push', (e) => {
  // El cuerpo lo cifra la función de Netlify: { title, body, link }.
  let datos = {}
  try {
    datos = e.data ? e.data.json() : {}
  } catch {
    datos = { body: e.data ? e.data.text() : '' }
  }
  // El punto en el icono de la app (1317, A2): la página pone el número de
  // verdad al abrirse; aquí, solo que hay algo nuevo.
  if (self.navigator?.setAppBadge) self.navigator.setAppBadge().catch(() => {})
  e.waitUntil(
    (async () => {
      // Con esa conversación delante ya lo estás leyendo (1705). Safari obliga a enseñar siempre algo.
      if (datos.suena && !/^((?!chrom|android).)*safari/i.test(self.navigator?.userAgent || '')) {
        const c = new URL(datos.link || '/', self.location.origin).searchParams.get('c')
        const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        if (c && abiertas.some((v) => v.focused && new URL(v.url).searchParams.get('c') === c)) return
      }
      await self.registration.showNotification(datos.title || 'PokeDoc', {
        body: datos.body || '',
        icon: datos.foto || '/assets/app-icon-192.png',
        badge: '/assets/icon-192.png',
        data: { link: datos.link || '/' },
        // Dos avisos del mismo tipo no se apilan hasta el infinito. Los mensajes de una conversación tampoco, pero cada uno suena.
        tag: datos.tag || 'pokedoc',
        renotify: Boolean(datos.suena),
      })
    })()
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const destino = new URL(e.notification.data?.link || '/', self.location.origin).href
  e.waitUntil(
    (async () => {
      // Si ya hay una pestaña de PokeDoc, se reutiliza; si no, se abre.
      const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const nuestra = abiertas.find((c) => new URL(c.url).origin === self.location.origin)
      if (nuestra) {
        await nuestra.navigate(destino)
        return nuestra.focus()
      }
      return self.clients.openWindow(destino)
    })()
  )
})
