// LO QUE LA APP NECESITA ANTES QUE NADA (tanda 1626). Un script de los de antes,
// no un módulo: la cabecera de cada página lo escribe dentro de la app
// (CLASE_MOVIL, generar-barra-movil.mjs) y corre antes que cualquier otro. Lo que
// iba en app-nativa.js llegaba tarde: ese módulo se baja cuando app.js ya está en
// marcha, y en el iPhone las primeras peticiones de la página a una función
// (/.netlify/…) se iban a capacitor://pokedoc.es, que no tiene funciones.
//
// Dos cosas: la red del iPhone y las copias para cuando no hay conexión. En el
// navegador no se baja nunca.
;(function (win) {
  var WEB = 'https://pokedoc.es'
  var HOST = 'pokedoc.es'
  var cap = win.Capacitor
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return
  var original = win.fetch.bind(win)

  // ── EL IPHONE: la página es capacitor://pokedoc.es ──
  // Lo que en Android va a la red solo (las funciones de Netlify, /sprite/…) aquí
  // hay que mandarlo a https://pokedoc.es, por CapacitorHttp (sin CORS).
  var tabla = null
  function rutasDeRed() {
    return (tabla = tabla || original('/rutas.json').then(function (r) { return r.json() })
      .then(function (t) { return t.filter(function (x) { return x.red }).map(function (x) { return x.de }) })
      .catch(function () { return [] }))
  }
  function esDeRed(ruta, red) {
    if (ruta.indexOf('/.netlify/') === 0) return true
    var b = ruta.split('/').filter(Boolean)
    return (red || []).some(function (patron) {
      var a = patron.split('/').filter(Boolean)
      for (var i = 0; i < a.length; i++) {
        if (a[i] === '*') return true
        if (i >= b.length || (a[i][0] !== ':' && a[i] !== b[i])) return false
      }
      return a.length === b.length
    })
  }
  async function porLaRed(url, entrada, opciones) {
    var pide = typeof entrada === 'object' && 'method' in entrada ? entrada : {}
    var metodo = String(opciones.method || pide.method || 'GET').toUpperCase()
    var cabeceras = {}
    new win.Headers(opciones.headers || pide.headers || {}).forEach(function (v, k) { cabeceras[k] = v })
    var cuerpo = opciones.body != null ? opciones.body : /^(GET|HEAD)$/.test(metodo) ? null : pide.body ? pide : null
    var datos = cuerpo == null ? undefined : typeof cuerpo === 'string' ? cuerpo : await (cuerpo.text ? cuerpo.text() : new win.Response(cuerpo).text())
    var r = await cap.Plugins.CapacitorHttp.request({ url: WEB + url.pathname + url.search, method: metodo, headers: cabeceras, data: datos, responseType: 'text' })
    return new win.Response(/^(204|205|304)$/.test(r.status) ? null : typeof r.data === 'string' ? r.data : JSON.stringify(r.data), { status: r.status, headers: r.headers })
  }

  // ── SIN CONEXIÓN: lo último que cargó ──
  // La web va dentro de la app, pero los datos no: sin cobertura cada pantalla
  // salía con un error. Se guarda la última respuesta de cada LECTURA a la base
  // (GET a /rest/v1/), por persona, y solo se usa si la red falla. Nada de lo que
  // escribe ni de las funciones de la base (POST): repetir una respuesta vieja de
  // «añade esto» sería mentir. Mi colección tiene además la suya (745, sin-red.js).
  var BD = 'pokedoc-app'
  var TOPE = 500 * 1024
  var CUANTAS = 300
  var bd = null
  function abrir() {
    return (bd = bd || new Promise(function (ok) {
      try {
        var p = win.indexedDB.open(BD, 1)
        p.onupgradeneeded = function () { p.result.createObjectStore('copias').createIndex('en', 'en') }
        p.onsuccess = function () { ok(p.result) }
        p.onerror = p.onblocked = function () { ok(null) }
      } catch (e) { ok(null) }
    }))
  }
  async function enBD(modo, hacer) {
    var db = await abrir()
    if (!db) return null
    return new Promise(function (ok) {
      try {
        var tx = db.transaction('copias', modo)
        var p = hacer(tx.objectStore('copias'))
        tx.oncomplete = function () { ok(p ? p.result : null) }
        tx.onerror = tx.onabort = function () { ok(null) }
      } catch (e) { ok(null) }
    })
  }
  // De quién es la petición: sin esto, quien entrara después en el mismo móvil
  // vería lo del anterior.
  function deQuien(cabeceras) {
    try {
      var t = (cabeceras.get('authorization') || '').split('.')[1]
      return JSON.parse(atob(t.replace(/-/g, '+').replace(/_/g, '/'))).sub || 'nadie'
    } catch (e) { return 'nadie' }
  }
  function claveDe(url, cabeceras) {
    return [deQuien(cabeceras), url.pathname + url.search, cabeceras.get('accept') || '', cabeceras.get('range') || '', cabeceras.get('prefer') || ''].join('|')
  }
  function guardar(clave, r) {
    return r.text().then(function (cuerpo) {
      if (cuerpo.length > TOPE) return null
      return enBD('readwrite', function (s) { s.put({ cuerpo: cuerpo, tipo: r.headers.get('content-type'), rango: r.headers.get('content-range'), en: Date.now() }, clave); return s.count() })
    }).then(function (n) {
      if (!(n > CUANTAS)) return null
      // Las más viejas, fuera, de cincuenta en cincuenta.
      var quedan = n - CUANTAS + 50
      return enBD('readwrite', function (s) {
        var c = s.index('en').openCursor()
        c.onsuccess = function () { if (c.result && quedan-- > 0) { c.result.delete(); c.result.continue() } }
      })
    }).catch(function () {})
  }
  async function conCopia(entrada, opciones, url) {
    var cabeceras = new win.Headers(opciones.headers || (typeof entrada === 'object' && entrada.headers) || {})
    var clave = claveDe(url, cabeceras)
    try {
      var r = await original(entrada, opciones)
      if (r.ok) guardar(clave, r.clone())
      return r
    } catch (err) {
      // Lo que cortó la propia página (cambiar de filtro deprisa) no es falta de red.
      if (err && err.name === 'AbortError') throw err
      var c = await enBD('readonly', function (s) { return s.get(clave) })
      if (!c) throw err
      win.dispatchEvent(new win.CustomEvent('pd-copia', { detail: { en: c.en } }))
      var h = { 'content-type': c.tipo || 'application/json' }
      if (c.rango) h['content-range'] = c.rango
      return new win.Response(c.cuerpo, { status: 200, headers: h })
    }
  }

  var ios = cap.getPlatform && cap.getPlatform() === 'ios'
  win.fetch = async function (entrada, opciones) {
    opciones = opciones || {}
    var url
    try { url = new URL(typeof entrada === 'string' ? entrada : entrada.url || String(entrada), win.location.href) } catch (e) { return original(entrada, opciones) }
    if (ios && url.hostname === HOST && cap.Plugins.CapacitorHttp && esDeRed(url.pathname, await rutasDeRed())) return porLaRed(url, entrada, opciones)
    var metodo = String(opciones.method || (typeof entrada === 'object' && entrada.method) || 'GET').toUpperCase()
    if (metodo === 'GET' && /\.supabase\.co$/.test(url.hostname) && url.pathname.indexOf('/rest/v1/') === 0) return conCopia(entrada, opciones, url)
    return original(entrada, opciones)
  }

  win.PokeDocApp = {
    esDeRed: esDeRed,
    // Al cerrar sesión (olvidarCopias, sin-red.js): lo de esta persona, fuera del móvil.
    olvidar: function () { return enBD('readwrite', function (s) { s.clear() }) },
  }
})(window)
