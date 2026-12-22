// EL MARCO DE LA APP (tanda 1628). PINGU, con la app en un móvil viejo: «le doy a
// algo y es como que carga; parece que es una web». Y lo era: cada toque tiraba la
// pantalla entera y volvía a leer y arrancar unos cien ficheros. Aquí hay una sola
// página que no se va nunca (assets/app/marco.html) y las pantallas viven dentro,
// cada una en su tarjeta:
//
// · Las secciones de la barra se quedan VIVAS detrás: cambiar es enseñar otra, sin
//   cargar nada. Se preparan solas, una a una, cuando el móvil está quieto.
// · Lo que abres (una guía, un tema) entra encima desde la derecha en el mismo toque;
//   al volver, lo de debajo sigue como estaba: posición, filtros, lo escrito.
// · Lo que se quedó viejo se renueva POR DETRÁS y se cambia cuando está pintado.
//
// Las páginas son las de la web, sin tocar: cada una va en un iframe del mismo
// origen y js/app-temprano.js le cambia lo justo (el historial, abrir enlaces, cuándo
// está a la vista). Lo que era «una vez por arranque» y se repetía en cada página
// —el «atrás», los enlaces que abren la app, las actualizaciones— vive ahora aquí.
import { claveDePagina, SECCION_DE, seccionesDeLaBarra, cubrePagina, SIN_BURBUJA } from './barra-movil.js'

import { mover, llevar } from './app-deslizar.js'
import { previaDe, previaHtml, ponerFondos } from './app-previa.js'
import { Fotos, admiteFoto, claveDeFoto, ponerFoto, quitarFoto, retratar } from './app-foto.js'

export const VIEJA = 10 * 60 * 1000
const PILA_MAX = 8
const ENTRA = { duration: 330, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }

// ── Lo puro ──
// ¿La dirección es la portada de una parte de la sección (/foro, /meta) o algo de
// dentro (/tema/x)? `null`: de dentro.
// `conCuenta`: con ella, Colección es la tuya, y el catálogo (/cartas) es algo que se abre encima
// (1657: entrar en una carta desde Buscar dejaba la sección sin su menú).
export function seccionDeLaRaiz(url, secciones, origen = 'https://pokedoc.es', conCuenta = false) {
  let u
  try { u = new URL(url, origen) } catch { return null }
  // /usuario/x, /tiendas/x, /foro/x: de dentro, aunque empiecen como una parte.
  if (u.pathname.replace(/\/+$/, '').split('/').filter(Boolean).length > 1) return null
  // Una parte abierta como pantalla suya (1646/1647: `&parte=1`) va encima, no en su sitio.
  if (u.searchParams.get('parte') === '1') return null
  const clave = claveDePagina(u.href, origen)
  if (SIN_BURBUJA.includes(clave)) return null // se abren encima (1638)
  if (conCuenta && clave === 'cartas') return null
  const s = secciones.find((x) => x.enlaces.some((e) => cubrePagina(e.href, clave)))
  if (s) return s.nombre
  return clave === 'cartas' ? 'Colección' : null
}
// La misma pantalla escrita de dos maneras (/foro y /foro.html) es una.
export function claveDeParte(url, origen = 'https://pokedoc.es') {
  const u = new URL(url, origen)
  u.searchParams.delete('escanear') // pide algo, no es otra pantalla (1635)
  return claveDePagina(u.href, origen) + u.search
}
// Lo que se ha hecho en una pantalla y deja viejas a las demás. Las funciones de la
// base que solo leen (la mayoría) y los latidos no cuentan.
const ESCRIBEN = /poner|proponer|deshacer|problema|valorar|cancelar|borrar|enviar|guardar|publicar|responder|editar|inscribir|_dar_|quitar|reportar|resolver|escribir|vender|comprar|apartar|_voy$|checkin|reclamar|cerrar_|crear|_abrir$|_cambio$|quedo|recoger|desglosar/
export function ensucia(metodo, ruta) {
  if (metodo === 'GET' || metodo === 'HEAD') return false
  const rpc = ruta.match(/\/rpc\/([a-z0-9_]+)/)
  if (rpc) return ESCRIBEN.test(rpc[1])
  return !/\/(page_views|client_errors|busquedas|tienda_vistas|push_subscriptions|user_notifications)\b/.test(ruta)
}

// A tirones: un tercio de los cuadros tardan más del doble de lo suyo (60 por segundo).
export const aTirones = (veces) => veces.length >= 4 && veces.filter((v) => v > 34).length >= veces.length / 3

let cuantas = 0
export class Marco {
  constructor({ win = window, escenario, quieto = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches } = {}) {
    this.win = win
    this.doc = win.document
    this.escenario = escenario
    this.quieto = quieto
    this.secciones = []
    this.pestanas = new Map() // nombre → { raices: Map(clave → tarjeta), raiz, pila: [] }
    this.activa = null
    this.recorrido = [] // por dónde se ha pasado, para «atrás»: nombres de pestaña
    this.arriba = 0
    this.ultimoToque = 0
    this.reiniciarAlAbrir = false
    this.escribio = Number(win.localStorage?.getItem?.('pd-app-escribio')) || 0
    this.poca = (win.navigator.deviceMemory || 4) <= 2
    try { this.ligera = win.localStorage.getItem('pd-app-ligera') === '1' || (win.Capacitor?.getPlatform?.() === 'android' && (win.navigator.deviceMemory || 8) <= 4) } catch { this.ligera = false }
    if (this.ligera) win.document.documentElement?.classList?.add('app-ligera')
    // Cuántas partes se guardan vivas (1643: eran 4 y 9): son cinco secciones con cuatro partes (19 con las de Inicio, 1658).
    this.tope = this.poca ? 5 : this.ligera ? 7 : 19
    this.fotos = null // las pone arrancar()
  }
  get conCuenta() { return Boolean(this.destinos?.get('Colección')?.startsWith('/mi-coleccion')) || (this.haySesion() && !this.deTienda) }
  haySesion() { try { return Object.keys(this.win.localStorage).some((k) => /^sb-.*-auth-token$/.test(k)) } catch { return false } }

  // ── Las tarjetas ──
  // `aplazada`: su página no arranca hasta que se le diga; mientras, tiene su foto (1657).
  crear(url, { preparada = false, conEspera = true, de = this.activa, aplazada = false } = {}) {
    const el = this.doc.createElement('div')
    el.className = 'tj'
    el.innerHTML = conEspera ? '<div class="tj-espera"><button type="button" class="tj-volver" aria-label="Volver"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><i></i><i></i><i></i><i></i></div>' : ''
    const f = this.doc.createElement('iframe')
    f.setAttribute('allow', 'camera; clipboard-write; fullscreen; autoplay')
    // `de`: la sección a la que pertenece, la que se marca en su barra.
    const t = { id: ++cuantas, el, f, url, de, marco: this, preparada, visible: false, lista: false, sucia: false, historial: [], nacida: Date.now(), vistaEn: 0, alEstarLista: [], cargas: 0, aplazada }
    f.__tj = t
    f.title = 'PokeDoc'
    if (!aplazada) f.src = url
    el.append(f)
    el.querySelector('.tj-volver')?.addEventListener('click', () => this.volver())
    this.escenario.append(el)
    // Si algo fallara dentro, que no se quede la espera para siempre.
    const deTope = () => { t.tope = this.win.setTimeout(() => this.estaLista(t), 6000) }
    if (!aplazada) deTope()
    t.arrancar = () => {
      if (!t.aplazada || t.quitada) return
      t.aplazada = t.sucia = false
      t.nacida = Date.now()
      f.src = url
      deTope()
      void this.cuandoLlena(t, 8000).then(() => quitarFoto(t))
    }
    f.addEventListener('load', () => { if (t.aplazada) return; t.cargas++; this.estaLista(t) })
    return t
  }
  // La avisa la propia página (app-temprano.js) al pintar por primera vez.
  estaLista(t) {
    if (t.lista || !t.f.isConnected) return
    t.lista = true
    this.win.clearTimeout(t.tope)
    t.el.classList.add('lista')
    // La avisa ella (app-pantallas.js) cuando está vestida; por si algo fallara, no se la espera más.
    this.win.setTimeout(() => t.el.classList.add('vestida'), 1800)
    for (const f of t.alEstarLista.splice(0)) f()
  }
  // «Llena» (1643) es más que «lista»: ha pintado y ya no quedan huecos grises a la vista.
  estaLlena(t) {
    if (t.llena) return true
    if (!t.lista) return false
    try {
      const d = t.f.contentDocument
      // A medio vestir (1657) no cuenta: se veía la de la web y luego la de la app.
      if (!d.documentElement.classList.contains('app-vestida')) return false
      const m = d.querySelector('main')
      const alto = this.win.innerHeight || 800
      const hueco = [...d.querySelectorAll('main .skeleton, main [aria-busy="true"]')].some((x) => { const r = x.getBoundingClientRect(); return r.height > 6 && r.width > 6 && r.top < alto && r.bottom > 0 })
      t.llena = Boolean(m) && !hueco && m.innerText.trim().length > 20
    } catch { t.llena = true }
    return t.llena
  }
  async cuandoLlena(t, tope) {
    const fin = Date.now() + tope
    while (!t.quitada && !this.estaLlena(t) && Date.now() < fin) await new Promise((ok) => this.win.setTimeout(ok, 40))
  }
  cuandoLista(t) { return t.lista ? Promise.resolve() : new Promise((ok) => t.alEstarLista.push(ok)) }
  quitar(t) {
    if (!t) return
    this.win.clearTimeout(t.sueno)
    this.win.clearTimeout(t.tope)
    t.quitada = true
    t.el.remove()
  }
  avisar(t, tipo, extra) {
    try {
      const w = t.f.contentWindow
      const e = tipo === 'pageshow' || tipo === 'pagehide' ? new w.PageTransitionEvent(tipo, { persisted: true }) : new w.Event(tipo)
      ;(extra || w.document).dispatchEvent(e)
    } catch {}
  }
  enseñar(t) {
    this.win.clearTimeout(t.sueno)
    this.retratarLuego(t)
    t.el.classList.add('ve')
    if (t.visible) return
    t.visible = true
    if (t.preparada) { t.preparada = false; this.avisar(t, 'prerenderingchange') }
    this.avisar(t, 'visibilitychange')
    if (t.dormida) { t.dormida = false; this.avisar(t, 'pageshow', t.f.contentWindow) }
    if (t.sucia || Date.now() - t.nacida > VIEJA) this.win.setTimeout(() => void this.renovar(t), 700)
  }
  esconder(t) {
    t.el.classList.remove('ve')
    if (!t.visible) return
    t.visible = false
    t.desmarcar?.()
    t.desmarcar = null
    this.avisar(t, 'visibilitychange')
    // Al rato se duerme como una página en la caché de «atrás» (vivo.js cierra ahí su
    // conexión en directo): seis secciones no son seis conexiones.
    t.sueno = this.win.setTimeout(() => { t.dormida = true; this.avisar(t, 'pagehide', t.f.contentWindow) }, 20000)
  }

  // ── La foto de cada pantalla (1657, js/app-foto.js) ──
  puedeFoto(t) {
    const u = new URL(t.url, this.win.location.origin)
    // Con el candado puesto, lo que vale tu colección no se guarda en ningún sitio.
    return Boolean(this.fotos) && admiteFoto(u.pathname) && !(this.cerrojo?.puesto && /^\/($|index|mi-coleccion|perfil)/.test(u.pathname))
  }
  hayFoto(url) { return this.puedeFoto({ url }) && Boolean(this.fotos.de(url)) }
  // Enseñarla. La página de verdad no arranca hasta que la foto se ve: a la vez, en un móvil
  // justo, se estorbaban y tardaban las dos.
  conFoto(t, { yArrancar = true } = {}) {
    if (this.estaLlena(t)) return false
    if (!t.foto && t.aplazada && this.hayFoto(t.url)) ponerFoto(this, t, this.fotos.de(t.url))
    if (yArrancar && t.aplazada) {
      const ya = () => this.win.requestAnimationFrame(() => this.win.requestAnimationFrame(() => t.arrancar()))
      if (!t.foto || t.fotoLista) ya()
      else { t.alFoto = ya; this.win.setTimeout(ya, 500) }
    }
    return Boolean(t.foto)
  }
  // Se hace con la pantalla llena, arriba del todo y el móvil quieto.
  retratarLuego(t) {
    if (!this.puedeFoto(t)) return
    this.win.clearTimeout(t.relojFoto)
    t.relojFoto = this.win.setTimeout(async () => {
      await this.reposo(1200)
      if (t.quitada || !t.visible || !this.estaLlena(t)) return
      try {
        const w = t.f.contentWindow
        if (w.scrollY > 4 || w.document.querySelector('dialog[open], [aria-modal="true"]:not(.hidden)')) return
        // La dirección de ahora: una pantalla puede haber cambiado de vista por dentro.
        const url = w.location.pathname + w.location.search
        if (claveDeFoto(url) !== claveDeFoto(t.url) && this.aqui?.raiz !== t) return
        this.fotos.poner(claveDeFoto(url) === claveDeFoto(t.url) ? t.url : url, retratar(w.document))
      } catch { /* sin foto, como siempre */ }
    }, 1500)
  }

  // ── Dónde estamos ──
  pestana(nombre) {
    if (!this.pestanas.has(nombre)) this.pestanas.set(nombre, { nombre, raices: new Map(), raiz: null, pila: [] })
    return this.pestanas.get(nombre)
  }
  get aqui() { return this.pestanas.get(this.activa) }
  get tarjeta() { const p = this.aqui; return p?.pila.at(-1) || p?.raiz || null }

  // ── Moverse ──
  async animar(el, de, a) {
    if (this.quieto || !el.animate) return
    el.classList.add('mueve')
    const parar = this.contarCuadros()
    await el.animate([{ transform: de }, { transform: a }], { ...ENTRA, fill: 'both' }).finished.catch(() => {})
    parar()
  }
  // EL MODO LIGERO (1653): si tres pantallas entran a tirones, fuera cristales y borrosos. Se
  // apunta para la próxima vez (js/app-temprano.js) y se pone ya en las que están vivas.
  contarCuadros() {
    if (this.ligera || !this.win.requestAnimationFrame) return () => {}
    const veces = []
    let antes = 0
    let sigue = true
    const paso = (t) => { if (antes) veces.push(t - antes); antes = t; if (sigue) this.win.requestAnimationFrame(paso) }
    this.win.requestAnimationFrame(paso)
    return () => { sigue = false; if (aTirones(veces) && (this.tirones = (this.tirones || 0) + 1) >= 3) this.aligerar() }
  }
  aligerar() {
    this.ligera = true
    try { this.win.localStorage.setItem('pd-app-ligera', '1') } catch { /* sin memoria: la próxima vez se vuelve a ver */ }
    this.doc.documentElement.classList.add('app-ligera')
    for (const p of this.pestanas.values()) for (const t of [...p.raices.values(), ...p.pila]) { try { t.f.contentDocument?.documentElement.classList.add('app-ligera') } catch { /* de otro sitio */ } }
  }
  soltar(el) { for (const x of el.getAnimations?.() || []) x.cancel(); el.classList.remove('mueve', 'encima') }

  // Entrar en algo: encima y desde la derecha.
  entrar(url) {
    const p = this.aqui
    const debajo = this.tarjeta
    // Si se empezó a cargar al apoyar el dedo, es esa.
    const t = this.tibia?.url === url ? this.tibia : this.crear(url, { aplazada: this.hayFoto(url) })
    if (this.tibia && this.tibia !== t) this.quitar(this.tibia)
    this.tibia = null
    p.pila.push(t)
    if (!this.conFoto(t)) this.ponerPrevia(t)
    // Muchas pantallas apiladas pesan: la más vieja se suelta y, si se vuelve hasta
    // ella, se abre otra vez.
    if (p.pila.length > (this.poca ? 4 : PILA_MAX)) this.quitar(p.pila.shift())
    this.orden()
    t.el.classList.add('encima')
    this.enseñar(t)
    void Promise.all([this.animar(t.el, 'translateX(100%)', 'translateX(0)'), debajo && this.animar(debajo.el, 'translateX(0)', 'translateX(-26%)')]).then(() => {
      this.soltar(t.el)
      if (debajo) { if (this.tarjeta !== debajo) this.esconder(debajo); this.soltar(debajo.el) }
    })
    return t
  }
  // Con lo que se sabe de la fila tocada (1644, js/app-previa.js), hasta que la página está llena.
  ponerPrevia(t) {
    const a = this.enlace
    this.enlace = null
    if (this.estaLlena(t)) return
    let p = null
    try { p = a?.isConnected && new URL(a.href).pathname === new URL(t.url, this.win.location.origin).pathname ? previaDe(a, a.href) : null } catch {}
    const sitio = t.el.querySelector('.tj-espera')
    if (!p || !sitio) return
    for (const i of sitio.querySelectorAll('i')) i.remove()
    sitio.insertAdjacentHTML('beforeend', previaHtml(p))
    ponerFondos(sitio, p)
    t.el.classList.add('con-previa')
    void this.cuandoLlena(t, 2600).then(() => t.el.classList.add('hecha'))
  }
  // El dedo está sobre un enlace y no se mueve: se empieza ya. Entre apoyarlo y
  // soltarlo pasan 100 ms, y con lo que tarda en entrar, casi siempre llega pintada.
  calentar(url) {
    const u = new URL(url, this.win.location.origin)
    const destino = u.pathname + u.search + u.hash
    if (this.tibia?.url === destino || seccionDeLaRaiz(u.href, this.secciones, this.win.location.origin, this.conCuenta)) return
    this.enfriar()
    this.tibia = this.crear(destino, { preparada: true, aplazada: this.hayFoto(destino) })
    this.conFoto(this.tibia)
    this.win.clearTimeout(this.relojTibia)
    this.relojTibia = this.win.setTimeout(() => this.enfriar(), 2500)
  }
  enfriar() {
    if (this.tibia) this.quitar(this.tibia)
    this.tibia = null
  }
  // Salir de lo de arriba. `desde`: por dónde lo lleva ya el dedo.
  salir({ desde = 0 } = {}) {
    const p = this.aqui
    const t = p.pila.pop()
    if (!t) return false
    const debajo = this.tarjeta
    if (debajo) this.enseñar(debajo)
    t.el.classList.add('encima')
    t.visible = false
    const ancho = this.win.innerWidth || 1
    void Promise.all([this.animar(t.el, `translateX(${desde}px)`, 'translateX(100%)'), debajo && this.animar(debajo.el, `translateX(${-26 * (1 - desde / ancho)}%)`, 'translateX(0)')]).then(() => {
      this.quitar(t)
      if (debajo) this.soltar(debajo.el)
    })
    return true
  }
  // Cambiar de sección, o de parte dentro de ella: sin deslizar, al momento.
  irA(nombre, url = null, { recordar = true } = {}) {
    const antes = this.tarjeta
    const p = this.pestana(nombre)
    if (nombre !== this.activa) {
      // «Atrás» deshace un salto por un enlace; ir de una sección a otra con la barra
      // no se deshace (es lo de Android): desde cualquiera, a Inicio, y de ahí, fuera.
      if (recordar && url && this.activa) this.recorrido.push(this.activa)
      else this.recorrido = []
      this.activa = nombre
    } else if (!url && p.pila.length) {
      // Tocar la sección en la que estás te saca a su lista.
      for (const t of p.pila.splice(0, p.pila.length - 1)) this.quitar(t)
      return void this.salir()
    }
    if (url) {
      const clave = claveDeParte(url)
      for (const t of p.pila.splice(0)) { if (t !== antes) this.quitar(t); else antes.sobra = true }
      let t = p.raices.get(clave)
      if (!t) { t = this.crear(url, { conEspera: false, aplazada: this.hayFoto(url) }); p.raices.set(clave, t) } else { p.raices.delete(clave); p.raices.set(clave, t) }
      p.raiz = t
      this.recortar()
    } else if (!p.raiz) {
      const destino = this.destinoDe(nombre)
      p.raiz = this.crear(destino, { conEspera: false, aplazada: this.hayFoto(destino) })
      p.raices.set(claveDeParte(destino), p.raiz)
    }
    const t = this.tarjeta
    if (t === antes) return
    this.orden()
    this.enseñar(t)
    const fuera = () => { if (antes && this.tarjeta !== antes) { this.esconder(antes); if (antes.sobra) this.quitar(antes) } }
    // Lo que se estuviera preparando por detrás, fuera: el móvil es para lo que has tocado.
    this.dejarDePreparar(t)
    // Con foto (1657), en el mismo toque.
    if (this.conFoto(t) || !antes || this.estaLlena(t)) return fuera()
    // LA PRIMERA VEZ (1643): se enseñaba la nueva vacía y se rellenaba a la vista (PINGU:
    // «como que te la traes; queda feo»). Ahora la de antes sigue ahí, con la parte tocada ya
    // marcada, y la nueva aparece hecha. Si tarda, una línea arriba lo dice.
    this.marcarYa(antes, t.url)
    t.el.style.opacity = '0'
    t.el.style.pointerEvents = 'none'
    const linea = this.win.setTimeout(() => this.escenario.classList.add('trae'), 260)
    void this.cuandoLlena(t, 1800).then(async () => {
      this.win.clearTimeout(linea)
      this.escenario.classList.remove('trae')
      t.el.style.opacity = t.el.style.pointerEvents = ''
      if (this.tarjeta === t && !this.quieto && t.el.animate) await t.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' }).finished.catch(() => {})
      fuera()
    })
  }
  // La sección y la parte tocadas se marcan al momento en la página que se deja; al esconderla
  // vuelve a lo suyo, que sigue viva y se verá otra vez.
  marcarYa(antes, url) {
    try {
      const d = antes.f.contentDocument
      const clave = claveDePagina(url, this.win.location.origin)
      const cambios = []
      for (const [sel, casa] of [['.bm-burbuja > a, .mc-pestanias > :is(a, button)', (a) => a.tagName === 'A' && cubrePagina(a.getAttribute('href'), clave)], ['.bm > a', (a) => nombreDe(a) === this.activa]]) {
        const L = [...d.querySelectorAll(sel)]
        if (!L.some(casa)) continue
        for (const a of L) {
          const si = casa(a)
          cambios.push([a, a.getAttribute('aria-current'), a.classList.contains('activa')])
          if (si) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current')
          a.classList.toggle('activa', si && a.classList.contains('mc-pestania'))
        }
      }
      antes.desmarcar = () => { for (const [a, c, act] of cambios) { if (c) a.setAttribute('aria-current', c); else a.removeAttribute('aria-current'); a.classList.toggle('activa', act) } }
    } catch {}
  }
  // Las partes que se guardan vivas, con un tope: las que hace más que no se ven, fuera.
  recortar() {
    const vivas = [...this.pestanas.values()].flatMap((p) => [...p.raices].map(([k, t]) => ({ p, k, t }))).filter((x) => !x.t.aplazada)
    let sobran = vivas.length - this.tope
    for (const { p, k, t } of vivas.sort((a, b) => a.t.vistaEn - b.t.vistaEn || a.t.id - b.t.id)) {
      if (sobran <= 0) break
      if (t === p.raiz || t.visible) continue
      p.raices.delete(k)
      this.quitar(t)
      sobran--
    }
  }
  orden() {
    const t = this.tarjeta
    for (const p of this.pestanas.values()) for (const x of [...p.raices.values(), ...p.pila]) x.el.style.zIndex = '1'
    ;(this.aqui?.pila || []).forEach((x, i) => { x.el.style.zIndex = String(3 + i) })
    if (t) { t.el.style.zIndex = '20'; t.vistaEn = Date.now() }
  }

  // ── Lo que piden las páginas ──
  // Un enlace, o un location.href de su código.
  abrir(url, de = this.tarjeta, { forma = null, nombre = null } = {}) {
    const u = new URL(url, this.win.location.origin)
    const destino = u.pathname + u.search + u.hash
    if (this.reiniciarAlAbrir) return this.reiniciar(destino)
    if (forma === 'pestana') return this.irA(nombre)
    const raiz = seccionDeLaRaiz(u.href, this.secciones, this.win.location.origin, this.conCuenta)
    if (raiz) {
      // Una parte que ya está viva no vuelve a cargar: lo que pide la dirección (abrir el
      // escáner desde un atajo, la entrada o una foto) se le dice (1635).
      const viva = u.searchParams.has('escanear') && this.pestana(raiz).raices.get(claveDeParte(destino))
      this.irA(raiz, destino)
      if (viva) void this.cuandoLista(viva).then(() => viva.f.contentDocument.dispatchEvent(new viva.f.contentWindow.Event('pokedoc:escanear', { cancelable: true })))
      return
    }
    // Dos toques seguidos no abren dos veces lo mismo.
    if (this.ultimaAbierta?.destino === destino && Date.now() - this.ultimaAbierta.en < 700) return
    this.ultimaAbierta = { destino, en: Date.now() }
    this.entrar(destino)
  }
  // `history.back()` de una página, el botón «‹» o el «atrás» de Android.
  volver() {
    const t = this.tarjeta
    if (t?.historial.length) return this.retroceder(t)
    if (this.aqui?.pila.length) return this.salir()
    const antes = this.recorrido.pop() || (this.activa !== 'Inicio' && this.pestanas.has('Inicio') ? 'Inicio' : null)
    if (!antes) return false
    const resto = this.recorrido
    this.irA(antes, null, { recordar: false })
    this.recorrido = resto
    return true
  }
  retroceder(t) {
    const p = t.historial.pop()
    const w = t.f.contentWindow
    if (p.dura) { w.location.replace(p.url); return true }
    w.PokeDocApp.retroceder(p)
    return true
  }
  // En una página ha cambiado algo de verdad: las demás se renuevan al enseñarlas.
  ensuciar(de) {
    this.escribio = Date.now()
    try { this.win.localStorage.setItem('pd-app-escribio', String(this.escribio)) } catch {}
    for (const p of this.pestanas.values()) for (const t of [...p.raices.values(), ...p.pila]) if (t !== de) t.sucia = true
  }
  ensucia(metodo, ruta) { return ensucia(metodo, ruta) }
  tocan() { this.ultimoToque = Date.now() }
  // Se pintó con lo de la última vez y ha llegado otra cosa: a renovar, sin prisa.
  hayOtra(t) {
    t.sucia = true
    if (t.visible) void this.renovar(t)
  }

  // ── Renovar por detrás ──
  // La página de siempre, cargada otra vez sin que se vea, en la misma posición; y se
  // cambia cuando está pintada. Nunca con algo abierto, a medio escribir o en marcha.
  ocupada(t) {
    try {
      const d = t.f.contentDocument
      if (d.querySelector('dialog[open], [aria-modal="true"]:not(.hidden), video')) return true
      if (/^\/(curso|laboratorio|constructor|repeticiones|mensajes|auth|onboarding|carta-del-dia|mas-caro|quien-es|ordena-precio|que-expansion|parejas|nueve)/.test(t.f.contentWindow.location.pathname)) return true
      return [...d.querySelectorAll('textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), [contenteditable="true"]')].some((c) => (c.value ?? c.textContent ?? '').trim())
    } catch { return true }
  }
  async renovar(t) {
    if (t.renovando || t.quitada) return
    t.renovando = true
    // Sin prisa: con el móvil quieto, que lo primero es lo que estás haciendo.
    await this.reposo(1500)
    if (t.quitada || !t.visible || !t.lista || this.win.navigator.onLine === false || this.ocupada(t)) { t.renovando = false; return }
    const w = t.f.contentWindow
    const n = this.crear(w.location.pathname + w.location.search + w.location.hash, { preparada: true, conEspera: false, de: t.de })
    n.historial = t.historial
    // Esta viene a por lo de ahora: nada de copias.
    n.fresca = true
    await this.cuandoLista(n)
    // Que llegue lo que pinta con los datos, y a la altura en la que estabas.
    for (let i = 0; i < 25; i++) {
      await new Promise((ok) => this.win.setTimeout(ok, 160))
      if (n.quitada || t.quitada) break
      const d = n.f.contentDocument?.documentElement
      if (i > 5 && d && d.scrollHeight >= Math.min(w.document.documentElement.scrollHeight * 0.9, w.scrollY + w.innerHeight)) break
    }
    // Y que no se cambie debajo del dedo.
    for (let i = 0; i < 40 && Date.now() - this.ultimoToque < 900; i++) await new Promise((ok) => this.win.setTimeout(ok, 250))
    t.renovando = false
    if (t.quitada || !t.visible || this.ocupada(t)) return this.quitar(n)
    const p = [...this.pestanas.values()].find((x) => x.raiz === t || x.pila.includes(t) || [...x.raices.values()].includes(t))
    if (!p) return this.quitar(n)
    n.f.contentWindow.scrollTo({ top: w.scrollY, behavior: 'instant' })
    for (const [k, x] of p.raices) if (x === t) p.raices.set(k, n)
    if (p.raiz === t) p.raiz = n
    const i = p.pila.indexOf(t)
    if (i >= 0) p.pila[i] = n
    n.el.style.zIndex = t.el.style.zIndex
    this.orden()
    this.enseñar(n)
    this.win.requestAnimationFrame(() => this.win.requestAnimationFrame(() => this.quitar(t)))
  }

  // Ha entrado o salido alguien: lo de la otra persona, fuera; y se empieza de cero.
  cambioDeCuenta() {
    this.reiniciarAlAbrir = true
    this.fotos?.olvidar()
    this.win.clearTimeout(this.relojCuenta)
    // Si la página que lo ha hecho no va a ningún sitio (entrar desde una hoja), aquí mismo.
    this.relojCuenta = this.win.setTimeout(() => { if (this.reiniciarAlAbrir) this.reiniciar('/') }, 2500)
  }
  reiniciar(destino = '/') {
    this.reiniciarAlAbrir = false
    this.win.clearTimeout(this.relojCuenta)
    const viejas = [...this.pestanas.values()].flatMap((p) => [...p.raices.values(), ...p.pila])
    this.pestanas.clear()
    this.recorrido = []
    this.destinos = null
    this.empezar(destino)
    void this.cuandoLista(this.tarjeta).then(() => { for (const t of viejas) this.quitar(t) })
  }

  // ── Arrancar ──
  empezar(destino = '/') {
    const raiz = this.secciones.length ? seccionDeLaRaiz(destino, this.secciones, undefined, this.conCuenta) : null
    const clave = claveDePagina(destino)
    const nombre = raiz || Object.keys(SECCION_DE).find((n) => SECCION_DE[n].includes(clave)) || 'Inicio'
    const p = this.pestana(nombre)
    this.activa = nombre
    const t = this.crear(destino, { conEspera: false, aplazada: this.hayFoto(destino) })
    p.raiz = t
    p.raices.set(claveDeParte(destino), t)
    this.orden()
    this.enseñar(t)
    this.conFoto(t)
    void this.cuandoLista(t).then(() => this.leerSecciones(t)).then(() => this.preparar())
    return t
  }
  // Las secciones y a dónde lleva cada una, de la barra de la propia página: con
  // cuenta, sin ella y de tienda no es la misma.
  async leerSecciones(t) {
    for (let i = 0; i < 20; i++) {
      const d = t.f.contentDocument
      const s = d ? seccionesDeLaBarra(d) : []
      if (s.length) this.secciones = s
      const barra = d?.querySelectorAll('.bm > a[href]:not([data-ver])')
      if (barra?.length) this.destinos = new Map([...barra].map((a) => [nombreDe(a), a.getAttribute('href')]))
      this.deTienda = Boolean(d?.body?.dataset.tienda)
      // La barra nace como si no hubiera cuenta (Colección → /cartas) hasta que se sabe quién
      // eres: en un móvil lento se leía antes de tiempo.
      const aMedias = this.haySesion() && !this.deTienda && this.destinos?.get('Colección') === '/cartas'
      if (s.length && this.destinos && i > 2 && !aMedias) return
      await new Promise((ok) => this.win.setTimeout(ok, 250))
    }
  }
  // Las demás secciones, por detrás y de una en una, con el móvil quieto: así la
  // primera vez que se tocan también están.
  //
  // Y desde la 1643, todas las PARTES (Eventos, Cursos, Mazos…), no solo la primera de cada
  // sección: primero las de donde estás.
  // A dónde lleva una sección, aunque aún no se haya leído la barra entera.
  destinoDe(nombre) {
    const d = this.destinos?.get(nombre) || '/'
    return nombre === 'Colección' && d === '/cartas' && this.conCuenta ? '/mi-coleccion' : d
  }
  dejarDePreparar(salvo) {
    const t = this.preparando
    if (!t || t === salvo || t.visible || this.estaLlena(t)) return
    this.preparando = null
    for (const p of this.pestanas.values()) {
      for (const [k, x] of p.raices) if (x === t) p.raices.delete(k)
      if (p.raiz === t) p.raiz = null
    }
    this.quitar(t)
  }
  // Una pantalla por detrás, y a esperar a que acabe. En un móvil justo (1657) había quince
  // seguidas y no quedaba nada para lo que estabas tocando: 22 de los primeros 24 segundos.
  async preparada(t) {
    this.preparando = t
    await this.cuandoLlena(t, this.ligera ? 9000 : 3000)
    if (this.preparando === t) this.preparando = null
  }
  async preparar() {
    const orden = ['Colección', 'Comunidad', 'Aprender', 'Jugar', 'Inicio'].slice(0, this.poca ? 3 : 5)
    const deAhora = this.destinos
    await this.colgarFotos(deAhora)
    if (!this.ligera) await this.prepararPartes(this.activa)
    for (const nombre of orden) {
      await this.reposo(this.ligera ? 2500 : 500)
      if (this.destinos !== deAhora) return
      const destino = deAhora && this.destinoDe(nombre)
      const p = this.pestana(nombre)
      if (!destino || (p.raiz && !p.raiz.aplazada)) continue
      if (!p.raiz) {
        p.raiz = this.crear(destino, { preparada: true, conEspera: false, de: nombre })
        p.raices.set(claveDeParte(destino), p.raiz)
      } else p.raiz.arrancar()
      this.orden()
      await this.preparada(p.raiz)
    }
    this.preparadas = true
    // Las demás partes, solo donde sobra móvil: en el resto está la foto.
    if (this.ligera) return
    for (const nombre of [this.activa, ...orden]) if (this.destinos === deAhora) await this.prepararPartes(nombre)
  }
  // Las fotos de las cinco secciones y de sus partes, ya puestas en su sitio (1657): son HTML
  // sin código, no cuestan casi nada, y el toque solo tiene que destaparlas.
  async colgarFotos(deAhora) {
    const L = [...this.destinos.keys()].map((n) => [n, this.destinoDe(n)])
    for (const s of this.secciones) for (const e of s.enlaces) if (!SIN_BURBUJA.includes(claveDePagina(e.href))) L.push([s.nombre, e.href])
    let quedan = this.poca ? 5 : this.ligera ? 10 : 18
    for (const [nombre, destino] of L) {
      if (quedan <= 0 || this.destinos !== deAhora) return
      const p = this.pestana(nombre)
      const clave = claveDeParte(destino)
      const esRaiz = destino === this.destinoDe(nombre)
      if (p.raices.has(clave) || (esRaiz && p.raiz) || !this.hayFoto(destino)) continue
      await this.reposo(300)
      if (p.raices.has(clave) || (esRaiz && p.raiz) || this.destinos !== deAhora) continue
      const t = this.crear(destino, { preparada: true, conEspera: false, de: nombre, aplazada: true })
      p.raices.set(clave, t)
      if (esRaiz) p.raiz = t
      this.orden()
      this.conFoto(t, { yArrancar: false })
      quedan--
    }
  }
  async prepararPartes(nombre) {
    const s = this.secciones.find((x) => x.nombre === nombre)
    if (!s || !this.pestana(nombre).raiz) return
    for (const e of s.enlaces) {
      const clave = claveDeParte(e.href)
      if (SIN_BURBUJA.includes(claveDePagina(e.href)) || claveDePagina(e.href) === 'index') continue
      const p = this.pestana(nombre)
      const falta = () => !p.raices.has(clave) || p.raices.get(clave).aplazada
      if (!falta()) continue
      await this.reposo(500)
      if ([...this.pestanas.values()].reduce((n, x) => n + [...x.raices.values()].filter((t) => !t.aplazada).length, 0) >= this.tope) return
      if (!falta()) continue
      const t = p.raices.get(clave) || this.crear(e.href, { preparada: true, conEspera: false, de: nombre })
      t.arrancar()
      t.vistaEn = 0
      p.raices.set(clave, t)
      this.orden()
      await this.preparada(t)
    }
  }
  async reposo(ms = 900) {
    do { await new Promise((ok) => this.win.setTimeout(ok, 300)) } while (Date.now() - this.ultimoToque < ms || this.escenario.querySelector('.mueve'))
    if (this.win.requestIdleCallback) await new Promise((ok) => this.win.requestIdleCallback(ok, { timeout: 2000 }))
  }

  // ── Deslizar entre partes (1638, js/app-deslizar.js) ──
  parte(url) {
    const p = this.aqui
    const u = new URL(url, this.win.location.origin)
    const destino = u.pathname + u.search + u.hash
    const clave = claveDeParte(destino)
    let t = p.raices.get(clave)
    if (!t) {
      t = this.crear(destino, { preparada: true })
      p.raices.set(clave, t)
      this.recortar()
    }
    t.arrancar()
    t.vistaEn = Date.now()
    return t
  }
  async prepararVecinas(urls) {
    if (this.poca || this.ligera) return
    const nombre = this.activa
    for (const u of urls) {
      await this.reposo()
      if (this.activa !== nombre || this.aqui.pila.length) return
      await this.cuandoLista(this.parte(u))
    }
  }
  // La de al lado se destapa encima, recortada; dentro de las dos se mueve el contenido.
  arrastrarParte(url, dx) {
    const t = this.tarjeta
    const v = this.parte(url)
    if (!t || v === t) return
    const ancho = this.win.innerWidth || 1
    v.el.classList.add('ve')
    v.el.style.zIndex = '21'
    v.el.style.clipPath = this.recorte(dx, ancho)
    try { mover(t.f.contentDocument, dx); mover(v.f.contentDocument, dx < 0 ? ancho + dx : dx - ancho) } catch {}
  }
  recorte(dx, ancho) { return dx < 0 ? `inset(0 0 0 ${Math.max(0, ancho + dx)}px)` : `inset(0 ${Math.max(0, ancho - dx)}px 0 0)` }
  async soltarParte(url, dx, vale) {
    const t = this.tarjeta
    const v = this.parte(url)
    if (!t || v === t) return
    const ancho = this.win.innerWidth || 1
    const s = dx < 0 ? -1 : 1
    const fin = vale ? s * ancho : 0
    try {
      await Promise.all([
        llevar(t.f.contentDocument, dx, fin),
        llevar(v.f.contentDocument, dx - s * ancho, fin - s * ancho),
        v.el.animate([{ clipPath: this.recorte(dx || s * 0.01, ancho) }, { clipPath: vale ? 'inset(0 0 0 0)' : this.recorte(s * 0.01, ancho) }], { duration: 260, easing: ENTRA.easing }).finished.catch(() => {}),
      ])
    } catch {}
    v.el.style.clipPath = ''
    v.el.style.zIndex = '1'
    if (vale && this.tarjeta === t) this.irA(this.activa, v.url, { recordar: false })
    else if (!v.visible) v.el.classList.remove('ve')
    try { mover(t.f.contentDocument, 0); mover(v.f.contentDocument, 0) } catch {}
  }

  // ── El dedo desde el borde (iPhone): la de arriba se va con él y se ve la de abajo ──
  arrastrar(dx) {
    const t = this.aqui?.pila.at(-1)
    if (!t) return false
    if (!this.arrastrada) {
      this.arrastrada = t
      this.debajo = this.aqui.pila.at(-2) || this.aqui.raiz
      t.el.classList.add('mueve', 'encima')
      if (this.debajo) this.debajo.el.classList.add('ve', 'mueve')
    }
    const ancho = this.win.innerWidth || 1
    t.el.style.transform = `translateX(${Math.max(0, dx)}px)`
    if (this.debajo) this.debajo.el.style.transform = `translateX(${-26 * (1 - Math.max(0, dx) / ancho)}%)`
    return true
  }
  async soltarArrastre(dx, vuelve) {
    const t = this.arrastrada
    if (!t) return
    const debajo = this.debajo
    this.arrastrada = null
    this.debajo = null
    const limpio = () => { t.el.style.transform = ''; if (debajo) debajo.el.style.transform = '' }
    if (vuelve) { this.salir({ desde: Math.max(0, dx) }); return limpio() }
    const ancho = this.win.innerWidth || 1
    const fin = Promise.all([this.animar(t.el, `translateX(${dx}px)`, 'translateX(0)'), debajo && this.animar(debajo.el, `translateX(${-26 * (1 - dx / ancho)}%)`, 'translateX(-26%)')])
    limpio()
    await fin
    this.soltar(t.el)
    if (debajo) { this.soltar(debajo.el); if (!debajo.visible) debajo.el.classList.remove('ve') }
  }
}
export const nombreDe = (a) => (a?.querySelector('span')?.textContent || a?.textContent || '').replace(/\d+\+?$/, '').trim()

// ── La app de verdad ──
async function arrancar(win) {
  const doc = win.document
  const marco = new Marco({ win, escenario: doc.getElementById('escenario') })
  win.PokeDocMarco = marco
  // Lo que tapan la hora y los botones se sabe ANTES de la primera pantalla: si no, la
  // barra de arriba nacería debajo de la hora y bajaría de golpe.
  const pedir = win.Capacitor?.getPlatform?.() === 'android' && win.Capacitor.Plugins?.PokeDoc?.margenes
  if (pedir) marco.margenes = await Promise.race([pedir().catch(() => null), new Promise((ok) => win.setTimeout(ok, 250, null))])
  // El candado (1635, js/app-cerrojo.js): las páginas lo miran antes de pintar.
  try { marco.cerrojo = { puesto: win.localStorage.getItem('pd-app-cerrojo') === '1', abierto: false } } catch {}
  // Las fotos de la última vez, antes de la primera pantalla: Inicio sale con la suya.
  const deQuien = () => { try { const k = Object.keys(win.localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); return JSON.parse(win.localStorage.getItem(k))?.user?.id || '' } catch { return '' } }
  const version = await Promise.race([win.fetch('/version-app.txt').then((r) => (r.ok ? r.text() : '')).catch(() => ''), new Promise((ok) => win.setTimeout(ok, 200, ''))])
  marco.fotos = new Fotos(win, { quien: deQuien, version: version.trim().slice(0, 40) })
  await Promise.race([marco.fotos.abrir(), new Promise((ok) => win.setTimeout(ok, 250))])
  marco.pedirCuenta = (que) => import('./app-entrada.js').then((m) => m.pedirCuentaParaGuardar(marco, que, win)).catch(() => {})
  marco.empezar('/')
  // La primera vez y sin cuenta, la entrada encima mientras Inicio carga (1635).
  let vista = '1'
  try { vista = win.localStorage.getItem('pd-app-entrada') } catch {}
  if (!vista) void import('./app-entrada.js').then((m) => m.montarEntrada(marco, win)).catch(() => {})
  // Lo que no hace falta para la primera pantalla, después.
  const app = await import('./app-nativa.js')
  app.montarAppDelMarco(marco, win)
  // Entrar o salir se ve en la sesión guardada: el aviso llega a las demás páginas del
  // mismo origen, también a esta.
  const quien = (v) => { try { return JSON.parse(v)?.user?.id || null } catch { return null } }
  win.addEventListener('storage', (e) => {
    if (e.key && /^sb-.*-auth-token$/.test(e.key) && quien(e.oldValue) !== quien(e.newValue)) {
      if (!quien(e.newValue)) void import('./app-recordatorios.js').then((m) => m.olvidar(win)).catch(() => {})
      marco.cambioDeCuenta()
    }
  })
}
if (typeof document !== 'undefined' && document.documentElement.classList.contains('marco')) void arrancar(window)
