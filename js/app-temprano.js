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
  // DENTRO DEL MARCO (1628, js/app-marco.js) la pantalla es un iframe: el puente con el
  // móvil solo existe en la página de fuera, así que se usa el suyo.
  var tj = null
  try { tj = (win.frameElement && win.frameElement.__tj) || null } catch (e) {}
  if (tj) win.Capacitor = win.parent.Capacitor
  var cap = win.Capacitor
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return
  var original = win.fetch.bind(win)

  // EL MODO LIGERO (1653, PINGU con un Motorola de hace años: «va un poco lento»). Los cristales
  // y los fondos borrosos los repinta la gráfica en cada cuadro: con poca memoria, o si el marco
  // ha visto que las pantallas entran a tirones (js/app-marco.js), van lisos.
  var ligera = false
  try { ligera = win.localStorage.getItem('pd-app-ligera') === '1' || (cap.getPlatform() === 'android' && (win.navigator.deviceMemory || 8) <= 4 && win.localStorage.getItem('pd-app-ligera') !== '0') } catch (e) {}
  if (ligera) win.document.documentElement.classList.add('app-ligera')

  // LEER, ESCRIBIR O JUGAR ES A PANTALLA COMPLETA (1631): sin la barra de abajo, desde
  // el primer pintado. Se vuelve con la flecha o deslizando.
  if (/^\/(tema|guia|noticia|noticias(?=\/.)|curso|carta-del-dia|quien-es|mas-caro|ordena-precio|que-expansion|parejas|editor-guia)(\.html|\/|$)/.test(win.location.pathname)) win.document.documentElement.classList.add('app-completa')
  // Tu código del modo evento (1656), igual.
  if (/^\/evento(\.html)?$/.test(win.location.pathname)) win.document.documentElement.classList.add('app-completa')
  // Una parte abierta como pantalla suya (`&parte=1`, 1647): con «‹» y sin burbuja, como un detalle.
  if (/[?&]parte=1(&|$)/.test(win.location.search)) { win.document.documentElement.setAttribute('data-detalle', ''); win.document.documentElement.setAttribute('data-parte', (/[?&]ver=([a-z]+)/.exec(win.location.search) || [])[1] || '') }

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
  // (GET a /rest/v1/ y las funciones que solo leen, LEEN), por persona. Nada de lo que
  // escribe: repetir una respuesta vieja de «añade esto» sería mentir. Mi colección tiene además la suya (745, sin-red.js).
  var BD = 'pokedoc-app'
  var TOPE = 1500 * 1024
  var CUANTAS = 400
  // Las funciones de la base que solo LEEN (van por POST): también se guardan. Con
  // nombre y apellidos: una que cuente o apunte algo no puede repetirse de memoria.
  var LEEN = /^(portada_\w+|foro_resumen|cambios_de|coleccion_por_set|carpetas_resumen|cifras_de_cursos|coleccion_quien_la_tiene(_todos)?|coleccion_seguidos_y_mis_deseos|ficha_de_persona|idiomas_de_set|intercambios_\w+|mercado_\w+|meta_resumen|pokedex_resumen|productos_por_expansion|reputacion_de|sobre_cifras|tiendas_(agenda|con_la_carta|con_mis_deseos|que_tienen|recien)|eventos_lista|evento_(lista|ficha|cruces)|retos_comunidad|course_leaderboard|logros_reparto|guide_author_stats|forum_poll_resultados)$/
  var CATALOGO = /\/rest\/v1\/(tcg_sets|tcg_cards)$|^\/\.netlify\/functions\/(sets|cartas-set)$/
  var FUNCIONES = /^\/\.netlify\/functions\/(sets|cartas-set|cambio|tcggo-historial|tcggo-versiones-ahora|tcggo-ventas-gradeadas)$/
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
  function deCopia(c) {
    var h = { 'content-type': c.tipo || 'application/json' }
    if (c.rango) h['content-range'] = c.rango
    return new win.Response(c.cuerpo, { status: 200, headers: h })
  }
  // ENSEÑAR YA LO DE LA ÚLTIMA VEZ (1628). Una pantalla que ya habías visto se pinta con
  // lo que tenía, al momento, y a la vez se pregunta: si ha cambiado algo de verdad, el
  // marco la renueva por detrás. Solo mientras la pantalla está naciendo y sin haber
  // tocado nada, y nunca con algo guardado antes de lo último que escribiste tú.
  var naci = Date.now()
  var toco = false
  // Cuándo se ha tocado esta pantalla: lo que se guarda solo al abrirla (la racha, los
  // avisos leídos) no es algo que hayas hecho tú.
  var tocado = 0
  if (tj) win.addEventListener('pointerdown', function () { toco = true; tocado = Date.now() }, { capture: true, passive: true })
  var SIN_COPIA = /^\/(mensajes|torneo|torneos|tienda|auth|onboarding|ajustes|curso|laboratorio|constructor|repeticiones|evento)(\/|\.html|$)/
  var naciendo = function () { return tj && !tj.fresca && !toco && Date.now() - naci < 8000 && !SIN_COPIA.test(win.location.pathname) }
  // Lo que cambia solo (visitas, última vez) no es motivo para repintar.
  var loQueImporta = function (t) { return t.replace(/"(\w*(views?|visitas|lecturas|vistas)\w*|updated_at|last_seen\w*|ultima_vez\w*|en_linea\w*|checked_at|tcggo_updated|tp_updated|dado_en|ahora)":("[^"]*"|[^,}\]]*)/g, '') }
  async function conCopia(entrada, opciones, url, pedir) {
    pedir = pedir || function () { return original(entrada, opciones) }
    var cabeceras = new win.Headers(opciones.headers || (typeof entrada === 'object' && entrada.headers) || {})
    var clave = claveDe(url, cabeceras) + (typeof opciones.body === 'string' ? '|' + opciones.body : '')
    // El catálogo (expansiones y cartas) es de todos y casi no cambia: lo que ya se abrió
    // una vez sale siempre de la copia, que se pone al día por detrás.
    var catalogo = CATALOGO.test(url.pathname)
    if (catalogo || naciendo()) {
      var ya = await enBD('readonly', function (s) { return s.get(clave) })
      if (ya && (catalogo || ya.en > tj.marco.escribio) && Date.now() - ya.en < 7 * 864e5) {
        pedir().then(async function (r) {
          if (!r.ok) return
          var cuerpo = await r.clone().text()
          guardar(clave, r)
          if (!catalogo && loQueImporta(cuerpo) !== loQueImporta(ya.cuerpo)) tj.marco.hayOtra(tj)
        }).catch(function () { win.dispatchEvent(new win.CustomEvent('pd-copia', { detail: { en: ya.en } })) })
        return deCopia(ya)
      }
    }
    try {
      var r = await pedir()
      if (r.ok) guardar(clave, r.clone())
      return r
    } catch (err) {
      // Lo que cortó la propia página (cambiar de filtro deprisa) no es falta de red.
      if (err && err.name === 'AbortError') throw err
      var c = await enBD('readonly', function (s) { return s.get(clave) })
      if (!c) throw err
      win.dispatchEvent(new win.CustomEvent('pd-copia', { detail: { en: c.en } }))
      return deCopia(c)
    }
  }

  // ── UNA PANTALLA DEL MARCO ──
  // La página no sabe que vive en una tarjeta: se le cambian las cuatro cosas que
  // haría distinto. Va aquí y no en un módulo porque tiene que estar antes de que la
  // página abra, vuelva o pregunte si se la ve.
  if (tj) (function () {
    var marco = tj.marco
    var doc = win.document
    var raiz = doc.documentElement
    raiz.classList.add('en-marco')
    // Con el candado echado (1635) lo que vale tu colección no se ve ni un instante.
    if (marco.cerrojo && marco.cerrojo.puesto && !marco.cerrojo.abierto) raiz.classList.add('app-cerrada')
    // Los márgenes de la hora y de la rayita: dentro de un iframe valen siempre 0.
    var margenes = marco.margenes || {}
    for (var lado in margenes) raiz.style.setProperty('--sa-' + lado, margenes[lado] + 'px')
    // ¿Se la ve? Preparada por detrás es lo mismo que «prerender» en Chrome, y la web ya
    // sabe estarse quieta ahí: ni cuenta visitas ni escribe hasta que se abre (985).
    var pon = function (k, f) { Object.defineProperty(doc, k, { configurable: true, get: f }) }
    pon('hidden', function () { return !tj.visible || win.parent.document.hidden })
    pon('visibilityState', function () { return doc.hidden ? 'hidden' : 'visible' })
    pon('prerendering', function () { return tj.preparada === true })
    win.parent.document.addEventListener('visibilitychange', function () { if (tj.visible && !tj.quitada) doc.dispatchEvent(new win.Event('visibilitychange')) })
    // El historial es de la tarjeta: «atrás» deshace lo de esta pantalla (un filtro, una
    // expansión) y, si no queda nada, saca la tarjeta.
    var h = win.history
    var poner = h.replaceState.bind(h)
    h.pushState = function (estado, titulo, url) {
      tj.historial.push({ url: win.location.href, estado: h.state, y: Math.round(win.scrollY) })
      poner(estado, '', url == null ? win.location.href : url)
    }
    h.back = function () { if (tj.visible) marco.volver() }
    h.go = function (n) { if (n === 0) win.location.reload(); else if (n < 0 && tj.visible) marco.volver() }
    Object.defineProperty(h, 'length', { configurable: true, get: function () { return 1 + tj.historial.length + (marco.aqui && marco.aqui.pila.length ? 1 : 0) + marco.recorrido.length } })
    win.__retroceder = function (p) {
      poner(p.estado, '', p.url)
      win.dispatchEvent(new win.PopStateEvent('popstate', { state: p.estado }))
      // La lista se repinta después: se insiste hasta que mida lo que medía.
      var veces = 0
      var subir = function () {
        if (raiz.scrollHeight - win.innerHeight >= p.y - 4) return win.scrollTo({ top: p.y, behavior: 'instant' })
        if (++veces < 15) win.setTimeout(subir, 100)
      }
      subir()
    }
    // Ir a otra página no se lleva esta: la abre el marco. Con la Navigation API se ve
    // también el location.href del código; sin ella (iPhone antes de iOS 26), los enlaces.
    var dentro = function (u) { return u.origin === win.location.origin && !/^\/(admin|\.netlify)(\/|$)|\.(pdf|zip|xml|csv|txt|apk)$/i.test(u.pathname) }
    if (win.navigation && win.navigation.addEventListener) {
      win.navigation.addEventListener('navigate', function (e) {
        if (!tj.visible || !e.cancelable || e.hashChange || e.downloadRequest !== null || e.formData || e.navigationType !== 'push' || e.destination.sameDocument) return
        var u = new URL(e.destination.url)
        if (!dentro(u)) return
        e.preventDefault()
        marco.abrir(u.href, tj)
      })
    } else {
      win.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]')
        if (!a || e.defaultPrevented || e.button || a.target === '_blank' || a.hasAttribute('download')) return
        var u = new URL(a.href, win.location.href)
        if (!dentro(u) || (u.pathname === win.location.pathname && u.search === win.location.search && u.hash)) return
        e.preventDefault()
        marco.abrir(u.href, tj)
      })
      // Y si el código se la ha llevado por su cuenta, «atrás» vuelve a la de antes.
      if (tj.cargas && tj.ultima && tj.ultima !== win.location.href) tj.historial.push({ url: tj.ultima, dura: true, y: 0 })
    }
    win.addEventListener('pagehide', function () { tj.ultima = win.location.href })
    // Tocar una sección de la barra: antes que nadie (barra-movil.js la marcaría y se iría).
    win.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.bm > a[href]')
      if (!a || a.dataset.ver) return
      var nombre = (a.querySelector('span') || a).textContent.replace(/\d+\+?$/, '').trim()
      if (nombre === marco.activa && !marco.aqui.pila.length) return
      e.preventDefault()
      e.stopImmediatePropagation()
      marco.abrir(a.href, tj, { forma: 'pestana', nombre: nombre })
    }, true)
    // El enlace tocado: de él sale lo que se enseña mientras llega la página (1644).
    win.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) marco.enlace = a }, true)
    var dedo = 0
    win.addEventListener('touchstart', function (e) {
      marco.tocan()
      win.clearTimeout(dedo)
      var a = tj.visible && e.touches.length === 1 && e.target.closest && e.target.closest('a[href]')
      if (!a || a.closest('.bm') || a.target === '_blank' || a.hasAttribute('download') || a.dataset.carta) return
      var u = new URL(a.href, win.location.href)
      if (dentro(u) && u.pathname !== win.location.pathname && !/^\/auth/.test(u.pathname)) dedo = win.setTimeout(function () { marco.calentar(u.href) }, 45)
    }, { capture: true, passive: true })
    win.addEventListener('touchmove', function () { if (dedo) { win.clearTimeout(dedo); dedo = 0; if (marco.tibia) marco.enfriar() } }, { capture: true, passive: true })
    win.addEventListener('scroll', function () { if (tj.visible) marco.tocan() }, { capture: true, passive: true })
    // La sección marcada abajo es en la que estás, aunque lo abierto sea de otra (una guía
    // desde Inicio).
    var marcar = function () {
      doc.querySelectorAll('.bm > a[href]').forEach(function (a) {
        var n = (a.querySelector('span') || a).textContent.replace(/\d+\+?$/, '').trim()
        if (a.dataset.ver || !marco.aqui) return
        var si = n === (tj.de || marco.activa)
        if (si !== a.hasAttribute('aria-current')) { if (si) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') }
      })
    }
    tj.marcar = marcar
    // «Ya se ve algo»: en cuanto está el HTML y se ha pintado una vez.
    var lista = function () { marcar(); win.setTimeout(marcar, 700); var ya = function () { marco.estaLista(tj) }; win.requestAnimationFrame(function () { win.requestAnimationFrame(ya) }); win.setTimeout(ya, 120) }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', lista)
    else lista()
  })()

  var ios = cap.getPlatform && cap.getPlatform() === 'ios'
  win.fetch = async function (entrada, opciones) {
    opciones = opciones || {}
    var url
    try { url = new URL(typeof entrada === 'string' ? entrada : entrada.url || String(entrada), win.location.href) } catch (e) { return original(entrada, opciones) }
    if (ios && url.hostname === HOST && cap.Plugins.CapacitorHttp && esDeRed(url.pathname, await rutasDeRed())) {
      var porRed = function () { return porLaRed(url, entrada, opciones) }
      return FUNCIONES.test(url.pathname) && !opciones.body ? conCopia(entrada, opciones, url, porRed) : porRed()
    }
    var metodo = String(opciones.method || (typeof entrada === 'object' && entrada.method) || 'GET').toUpperCase()
    if (metodo === 'GET' && url.origin === win.location.origin && FUNCIONES.test(url.pathname)) return conCopia(entrada, opciones, url)
    var deLaBase = /\.supabase\.co$/.test(url.hostname) && url.pathname.indexOf('/rest/v1/') === 0
    var rpc = deLaBase && metodo === 'POST' && url.pathname.match(/\/rpc\/([a-z0-9_]+)$/)
    if (deLaBase && (metodo === 'GET' || (rpc && LEEN.test(rpc[1]) && typeof opciones.body === 'string'))) return conCopia(entrada, opciones, url)
    var r = await original(entrada, opciones)
    // Algo que has hecho tú aquí deja viejas a las demás pantallas vivas (1628).
    if (tj && deLaBase && r.ok && Date.now() - tocado < 8000 && win.parent.PokeDocMarco && win.parent.PokeDocMarco.ensucia(metodo, url.pathname)) tj.marco.ensuciar(tj)
    return r
  }

  win.PokeDocApp = {
    retroceder: function (p) { win.__retroceder(p) },
    esDeRed: esDeRed,
    // Al cerrar sesión (olvidarCopias, sin-red.js): lo de esta persona, fuera del móvil.
    olvidar: function () { return enBD('readwrite', function (s) { s.clear() }) },
  }
})(window)
