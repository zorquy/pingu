// LAS PANTALLAS, EN MODO APP (tanda 1631; PINGU, 2026-12-22: «una app más
// sencilla», con las quince maquetas delante). La página es la misma de la web;
// aquí se recoloca lo que lleva: el nombre en la barra, lo de crear en un botón
// redondo siempre en el mismo sitio y lo demás en la barra o fuera. Los botones
// de la barra no hacen nada suyo: PULSAN el de la página, que sigue ahí sin
// verse, así que un cambio en la web vale también aquí.
//
// Solo se baja dentro de la app (lo pide app-nativa.js). El CSS, en app-nativa.css.
import { icons } from './icons.js'
import { claveDePagina } from './barra-movil.js'
import { repiteElTitulo } from './app-titulo.js'

const tarjetaDe = (win) => { try { return win.frameElement?.__tj || null } catch { return null } }

// Por página: `crear` (el botón redondo), `lupa` (el buscador de la sección, que
// sale por la lupa de la barra) y `barra` (otros, con su icono, o `texto`).
export const PANTALLAS = {
  __proto__: null,
  aprender: { crear: { sel: '.ap-escribir', icono: 'edit' }, lupa: '#apLupa', barra: [{ ir: '/guardados', icono: 'bookmark', nombre: 'Guardados' }] },
  cursos: { fuera: '.ap-escribir' },
  foro: { crear: { sel: '#foroEscribir, #btnNuevoTema', icono: 'edit' }, lupa: '#foroLupa', barra: [{ ir: '/mensajes', icono: 'mail', nombre: 'Mensajes', punto: '#navMsgBadge' }, { sel: '#btnMarcarLeido', icono: 'checkCircle' }] },
  sala: { crear: { sel: '#btnNuevoTema', icono: 'edit' }, barra: [{ alterna: 'app-buscando', icono: 'search', nombre: 'Buscar en el foro', campo: '#foroBuscadorTexto' }, { sel: '#btnMarcarLeido', icono: 'checkCircle' }] },
  guia: { barra: [{ sel: '#btnSave', icono: 'bookmark', sigue: true }], fuera: '#btnCompartir' },
  noticia: { barra: [{ sel: '#btnSave', icono: 'bookmark', sigue: true }], fuera: '#btnCompartir' },
  noticias: { crear: { sel: '#noticiasEscribir a', icono: 'edit' }, barra: [{ ir: '/novedades', icono: 'sparkles', nombre: 'Novedades de PokeDoc' }] },
  mazos: { crear: { sel: '.mz-cabecera a.btn-primary', icono: 'plus' }, barra: [{ ir: '/laboratorio', icono: 'zap', nombre: 'Probar una mano' }, { sel: '#mzImportar', icono: 'upload' }] },
  torneos: { crear: { sel: '#btnNuevoTorneo', icono: 'plus' }, barra: [{ alterna: 'app-filtros', icono: 'moreHorizontal', nombre: 'Filtrar los torneos' }] },
  avisos: { barra: [{ alterna: 'app-filtros', icono: 'moreHorizontal', nombre: 'Filtrar los avisos' }, { sel: '#avLeerTodo', texto: 'Leído todo' }] },
  perfil: { barra: [{ abre: 'codigo', icono: 'qr', nombre: 'Tu código' }, { ir: '/ajustes', icono: 'settings', nombre: 'Ajustes' }], fuera: '' },
  index: { barra: [{ ir: '/avisos', icono: 'bell', nombre: 'Avisos', punto: '#navBellBadge' }] },
  'mi-coleccion': { lupa: '.mc-pestania[data-pestania="buscar"]', crear: { sel: '#mcAlbNuevoArriba', icono: 'plus' } },
  mensajes: { barra: [{ sel: '.msg-nueva', icono: 'edit' }] },
  glosario: { lupa: '#glosarioLupa' },
}
// Un código QR dibujado: solo lo usa la app, así que no va en js/icons.js.
const ICONO_QR = (t) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M14 21h.01M21 17v4h-4"/></svg>`
const ABRE = { codigo: () => Promise.all([import('./app-codigo.js'), import('./hoja.js').then((h) => h.hojaInyectada('css/app-codigo.css'))]).then(([m]) => m.abrirMiCodigo()).catch(() => {}) }
// El nombre que va en la barra donde la web pone de dónde vienes.
// Sin prototipo: hay una página que se llama `constructor`, y un objeto normal
// contesta con su función (el título ponía «function Object()», 1637).
export const NOMBRES = { __proto__: null, evento: 'Tus listas', buscar: 'Buscar', mensajes: 'Mensajes', avisos: 'Avisos', ajustes: 'Ajustes', guardados: 'Guardados', noticias: 'Noticias', lanzamientos: 'Próximos', novedades: 'Novedades', 'editor-guia': 'Escribir una guía', constructor: 'Tu mazo' }

const VISTAS_DEL_PANEL = { __proto__: null, estadisticas: 'Estadísticas', movimientos: 'Movimientos', ranking: 'Las que más valen', anadidas: 'Añadidas', colores: 'Tus colores', ilustradores: 'Tus ilustradores', carpetas: 'Álbum' }

// Se puede pulsar de verdad: ni escondido por la página (sin permiso) ni apagado.
function sirve(el) {
  return Boolean(el) && !el.closest('[hidden], .hidden') && !el.disabled
}
// Tocar una clase, aunque ya esté, despierta a quien vigila: solo si hace falta.
const ponerClase = (el, c, si = true) => { if (el.classList.contains(c) !== si) el.classList.toggle(c, si) }
const nombreDe = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()

export function montarPantalla(win) {
  const doc = win.document
  const raiz = doc.documentElement
  // /noticias/<slug> es una noticia abierta, no la lista (1644).
  const clave = /^\/noticias\/./.test(win.location.pathname) ? 'noticia' : claveDePagina(win.location.pathname)
  const enSala = clave === 'foro' && /^\/foro\/[^/]+/.test(win.location.pathname)
  const que = (enSala ? PANTALLAS.sala : PANTALLAS[clave]) || {}
  if (enSala) raiz.classList.add('app-sala')
  const inner = doc.querySelector('.nav-inner')
  const derecha = doc.querySelector('.nav-right')
  const puestos = new Map() // selector → { copia, original }
  // Lo que viste esta pantalla de app, módulo a módulo. Hasta que están todos, el marco no la
  // enseña (1657, `app-vestida`): se veía un instante la de la web, con su menú, y luego la otra.
  const vistiendo = []
  const trae = (p) => { vistiendo.push(p) }

  const pulsar = (sel) => () => {
    const o = [...doc.querySelectorAll(sel)].find(sirve)
    if (o) o.click()
  }
  const copiar = (d, clase) => {
    // Uno que solo enseña u oculta algo de la página (los filtros, el buscador de una sala).
    if (d.alterna) {
      if (puestos.has(d.alterna) || !inner || !derecha) return
      const b = doc.createElement('button')
      b.type = 'button'
      b.className = clase
      b.setAttribute('aria-label', d.nombre)
      b.setAttribute('aria-expanded', 'false')
      b.innerHTML = icons[d.icono]?.(23) || ''
      b.addEventListener('click', () => {
        const abre = raiz.classList.toggle(d.alterna)
        b.setAttribute('aria-expanded', String(abre))
        if (abre && d.campo) doc.querySelector(d.campo)?.focus()
      })
      puestos.set(d.alterna, b)
      inner.insertBefore(b, inner.querySelector(':scope > .bm-pastilla') || derecha)
      return
    }
    // Uno que abre algo que solo existe en la app (tu código, 1636).
    if (d.abre) {
      if (puestos.has(d.abre) || !inner || !derecha) return
      const b = doc.createElement('button')
      b.type = 'button'
      b.className = clase
      b.setAttribute('aria-label', d.nombre)
      b.innerHTML = ICONO_QR(22)
      b.addEventListener('click', () => void ABRE[d.abre]())
      puestos.set(d.abre, b)
      inner.insertBefore(b, inner.querySelector(':scope > .bm-pastilla') || derecha)
      return
    }
    // Uno que solo lleva a otra pantalla (la campana, Ajustes).
    if (d.ir) {
      if (puestos.has(d.ir) || !inner || !derecha) return
      const a = doc.createElement('a')
      a.href = d.ir
      a.className = clase
      a.setAttribute('aria-label', d.nombre)
      a.innerHTML = icons[d.icono]?.(23) || ''
      puestos.set(d.ir, a)
      inner.insertBefore(a, inner.querySelector(':scope > .bm-pastilla') || derecha)
      if (d.punto) {
        const mirar = () => { const n = doc.querySelector(d.punto); a.classList.toggle('con-punto', Boolean(n) && !n.classList.contains('hidden')) }
        new win.MutationObserver(mirar).observe(derecha, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true })
        mirar()
      }
      return
    }
    const o = [...doc.querySelectorAll(d.sel)].find(sirve)
    const p = puestos.get(d.sel)
    if (!o) { if (p) { p.remove(); puestos.delete(d.sel); if (clase === 'app-crear') ponerClase(raiz, 'app-con-crear', false) } return }
    ponerClase(o, 'app-mudado')
    // Uno con estado (Guardar): su nombre y si está puesto, al día.
    if (p && d.sigue) { const n = nombreDe(o); if (p.getAttribute('aria-label') !== n) p.setAttribute('aria-label', n); ponerClase(p, 'puesto', o.getAttribute('aria-pressed') === 'true' || /^(Guardad|Quitar)/.test(n)) }
    if (p) return
    const b = doc.createElement('button')
    b.type = 'button'
    b.className = clase
    b.setAttribute('aria-label', nombreDe(o))
    b.innerHTML = d.texto ? d.texto : icons[d.icono]?.(23) || ''
    if (d.texto) b.classList.add('app-barra-texto')
    b.addEventListener('click', pulsar(d.sel))
    puestos.set(d.sel, b)
    if (clase === 'app-crear') { doc.body.append(b); ponerClase(raiz, 'app-con-crear') } else if (inner && derecha) inner.insertBefore(b, inner.querySelector(':scope > .bm-pastilla') || derecha)
  }
  const poner = () => {
    if (que.crear) copiar(que.crear, 'app-crear')
    for (const d of que.barra || []) copiar(d, 'app-barra-boton')
    for (const s of [que.lupa, que.fuera]) if (s) doc.querySelectorAll(s).forEach((x) => ponerClase(x, 'app-mudado'))
  }
  if (que.crear || que.barra || que.fuera) {
    poner()
    // Lo de escribir o crear llega cuando se sabe quién eres.
    let toca = false
    const ob = new win.MutationObserver(() => {
      if (toca) return
      toca = true
      win.requestAnimationFrame(() => { toca = false; poner() })
    })
    ob.observe(doc.getElementById('contenido') || doc.querySelector('main') || doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled', 'aria-label'] })
  }
  // La lupa de la barra, donde hay algo propio que buscar, busca ahí.
  if (que.lupa) doc.querySelector('.bm-pastilla')?.addEventListener('click', (e) => {
    const o = doc.querySelector(que.lupa)
    if (!sirve(o)) return // sin ella, la de toda la web
    e.preventDefault()
    e.stopImmediatePropagation()
    o.click()
  }, true)

  // Las vistas del Panel, como pantallas suyas (1651): lo que enseñan es solo tuyo.
  const vista = clave === 'mi-coleccion' ? VISTAS_DEL_PANEL[raiz.dataset.parte] : ''
  // Lo de Gente que se abre desde Guías (1658).
  const deGuias = clave === 'usuarios' && raiz.hasAttribute('data-parte') ? (/peticiones/.test(win.location.hash) ? 'Pide una guía' : 'Quién las escribe') : ''
  if (vista) raiz.classList.add('app-vista', 'app-sin-compartir')
  // Un álbum abierto (1654), con sus botones abajo; y lo que buscas y lo que das.
  if (raiz.dataset.parte === 'carpetas') trae(import('./app-album.js').then((m) => m.montarAlbum(win)).catch(() => {}))
  if (doc.getElementById('mcQuieroPanel')) trae(import('./app-deseos.js').then((m) => m.montarDeseos(win)).catch(() => {}))
  // El nombre de la pantalla en la cabecera de detalle.
  const cab = () => doc.querySelector('.bm-cab-titulo')
  const nombrar = () => {
    const c = cab()
    if (!c) return
    const h1 = [...doc.querySelectorAll('main h1')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).find(Boolean)
    const n = NOMBRES[clave] || vista || deGuias || (clave === 'foro' || clave === 'usuario' ? h1 : raiz.classList.contains('mc-set-abierta') ? doc.getElementById('mcAlbumTitulo')?.textContent.trim() : '')
    if (!n && c.dataset.nombre && !NOMBRES[clave]) { delete c.dataset.nombre; c.classList.remove('app-nombrada') }
    if (n && c.dataset.nombre !== n) { c.dataset.nombre = n; c.classList.add('app-nombrada') }
    // «Compartir» unos ajustes o tus mensajes no es nada.
    // (tu perfil se comparte desde tu código, 1636)
    if (NOMBRES[clave] || clave === 'perfil') ponerClase(raiz, 'app-sin-compartir')
    if (n && clave !== 'usuario') for (const h of doc.querySelectorAll('main h1')) ponerClase(h, 'app-h1-repetido', repiteElTitulo(h.textContent, n))
  }
  // Una expansión abierta (1632): su nombre, la lupa y los tres puntos en la barra.
  if (doc.getElementById('mcArchivadorZona')) montarExpansion(win, nombrar)
  // Una sola ficha por carta (1639).
  if (doc.getElementById('mcEditor') || clave === 'carta') trae(import('./app-ficha.js').then((m) => m.montarFicha(win)).catch(() => {}))
  if (clave === 'mensajes') montarMensajes(win)
  if (clave === 'mensajes' && !new URLSearchParams(win.location.search).get('c')) trae(import('./app-filas.js').then((m) => m.montarFilasDeMensajes(win)).catch(() => {}))
  if (clave === 'avisos') trae(import('./app-filas.js').then((m) => m.montarFilasDeAvisos(win)).catch(() => {}))
  if (clave === 'avisos') trae(import('./app-avisos.js').then((m) => m.montarAvisosDeLaApp(win)).catch(() => {}))
  if (clave === 'index') trae(import('./app-inicio.js').then((m) => m.montarInicio(win)).catch(() => {}))
  if (clave === 'perfil') montarPerfil(win)
  // Lo que toca, en grande (1645).
  if (clave === 'retos') trae(import('./app-vistas.js').then((m) => m.montarRetos(win)).catch(() => {}))
  if (clave === 'buscar') trae(import('./app-vistas.js').then((m) => m.montarBuscar(win)).catch(() => {}))
  // La mesa de probar una mano se abre encima de varias páginas (el mazo, el laboratorio, un mazo del meta).
  const mesa = () => { if (raiz.classList.contains('lab-abierto')) import('./app-mano.js').then((m) => m.montarMano(win)).catch(() => {}) }
  new win.MutationObserver(mesa).observe(raiz, { attributes: true, attributeFilter: ['class'] })
  mesa()
  if (clave === 'glosario') trae(import('./app-vistas.js').then((m) => m.montarGlosario(win)).catch(() => {}))
  if (['foro', 'usuarios', 'mensajes', 'mi-coleccion'].includes(clave)) trae(import('./app-pestanas.js').then((m) => m.montarPestanas(win)).catch(() => {}))
  if (clave === 'constructor') trae(import('./app-mazo.js').then((m) => m.montarMazo(win)).catch(() => {}))
  if (clave === 'editor-guia') trae(import('./app-escribir.js').then((m) => m.montarEscribir(win)).catch(() => {}))
  if (enSala) trae(import('./app-tema-nuevo.js').then((m) => m.montarTemaNuevo(win)).catch(() => {}))
  if (doc.getElementById('eventoGrande')) trae(import('./app-evento.js').then((m) => m.montarEvento(win)).catch(() => {}))
  // Lo primero, lo que importa; lo demás, en filas (1647).
  const LISTAS = { usuarios: 'montarGente', mazos: 'montarMazos', 'mis-partidas': 'montarPartidas', torneos: 'montarTorneos' }
  // Cambiar y comprar (1659). Proponer se abre desde Cambios, Mensajes y un perfil.
  if (['mi-coleccion', 'mensajes', 'usuario', 'evento'].includes(clave)) trae(import('./app-tratos.js').then((m) => m.montarPropuesta(win)).catch(() => {}))
  if (clave === 'usuario' || clave === 'tiendas') trae(import('./app-tratos.js').then((m) => { m.montarTienda(win); m.montarCruceDePerfil(win) }).catch(() => {}))
  if (clave === 'curso') trae(import('./app-cartas.js').then((m) => m.montarCurso(win)).catch(() => {}))
  if (clave === 'repeticiones') trae(import('./app-cartas.js').then((m) => m.montarRepeticion(win)).catch(() => {}))
  if (clave === 'ilustrador') trae(import('./app-cartas.js').then((m) => m.montarIlustrador(win)).catch(() => {}))
  if (clave === 'aprender') trae(import('./app-listas.js').then((m) => m.montarGuias(win)).catch(() => {}))
  if (LISTAS[clave]) trae(import('./app-listas.js').then((m) => m[LISTAS[clave]](win)).catch(() => {}))
  if (clave === 'lanzamientos') trae(import('./app-vistas.js').then((m) => m.montarLanzamientos(win)).catch(() => {}))
  if (clave === 'torneo') trae(import('./app-vistas.js').then((m) => m.montarTorneo(win)).catch(() => {}))
  if (['perfil', 'usuario'].includes(clave)) { ponerClase(raiz, 'app-de-otro', clave === 'usuario'); trae(import('./app-vistas.js').then((m) => m.montarPartesDelPerfil(win)).catch(() => {})) }
  if (clave === 'mi-coleccion') trae(import('./app-vistas.js').then((m) => m.montarCruces(win)).catch(() => {}))
  if (doc.getElementById('mcPdxMandos')) trae(import('./app-tocar.js').then((m) => m.montarDex(win)).catch(() => {}))
  if (clave === 'guia' || clave === 'noticia') montarGuia(win)
  if (clave === 'meta') montarMeta(win)
  if (clave === 'buscar') { raiz.classList.add('app-busca'); const c = doc.getElementById('searchInput'); if (c && !c.value) c.focus() }
  if (['perfil', 'usuario', 'guia', 'noticia'].includes(clave)) raiz.classList.add('app-flota')
  nombrar()
  if (['foro', 'usuario'].includes(clave) || NOMBRES[clave]) new win.MutationObserver(nombrar).observe(doc.querySelector('main') || doc.body, { childList: true, subtree: true, characterData: true })
  const vestida = () => win.requestAnimationFrame(() => { raiz.classList.add('app-vestida'); tarjetaDe(win)?.el.classList.add('vestida') })
  void Promise.race([Promise.all(vistiendo), new Promise((ok) => win.setTimeout(ok, 1500))]).then(vestida, vestida)
}

// UNA EXPANSIÓN (1632): el buscador sale al tocar la lupa y «Seleccionar», la vista y
// apilar viven en los tres puntos. Se mudan los botones de verdad, no copias.
function montarExpansion(win, nombrar) {
  const doc = win.document
  const raiz = doc.documentElement
  const inner = doc.querySelector('.nav-inner')
  const menu = doc.querySelector('#mcAlbumMenu .mc-menu')
  if (!inner || !menu) return
  const lupa = doc.createElement('button')
  lupa.type = 'button'
  lupa.className = 'app-barra-boton app-lupa-set'
  lupa.setAttribute('aria-label', 'Buscar en la expansión')
  lupa.innerHTML = icons.search(22)
  lupa.addEventListener('click', () => {
    const abre = raiz.classList.toggle('app-buscando')
    const campo = doc.getElementById('mcAlbumBuscar')
    if (abre) campo?.focus()
    else if (campo?.value) { campo.value = ''; campo.dispatchEvent(new win.Event('input', { bubbles: true })) }
  })
  inner.append(lupa, menu.parentElement)
  for (const id of ['mcVistaVariantes', 'mcAlbumVista', 'mcMarcarAbrir']) {
    const b = doc.getElementById(id)
    if (b) { b.classList.add('app-en-menu'); menu.append(b) }
  }
  menu.addEventListener('click', (e) => { if (e.target.closest('.app-en-menu')) menu.parentElement.open = false })
  // Todas, las que tienes y las que te faltan, a la vista (1639): pulsan las de la hoja.
  const filtros = doc.getElementById('mcAlbumFiltros')
  if (filtros) {
    const rapidos = doc.createElement('span')
    rapidos.className = 'app-rapidos'
    const de = [['mcAlbumTodas', 'Todas'], ['mcAlbumSoloTengo', 'Tengo'], ['mcAlbumSoloFaltan', 'Me faltan']].map(([id, texto]) => [doc.getElementById(id), texto]).filter(([o]) => o)
    for (const [o, texto] of de) {
      const b = doc.createElement('button')
      b.type = 'button'
      b.className = 'mc-boton-filtro'
      b.textContent = texto
      const copiar = () => { const puesto = o.getAttribute('aria-pressed') === 'true'; b.setAttribute('aria-pressed', String(puesto)); b.classList.toggle('puesto', puesto); b.hidden = Boolean(o.closest('.hidden')) }
      b.addEventListener('click', () => o.click())
      new win.MutationObserver(copiar).observe(o, { attributes: true, attributeFilter: ['aria-pressed'] })
      new win.MutationObserver(copiar).observe(o.closest('[data-hoja]') || o, { attributes: true, attributeFilter: ['class'] })
      copiar()
      rapidos.append(b)
    }
    filtros.append(rapidos)
  }
  // El nombre sube a la barra cuando el logo ya no se ve.
  const mirar = () => ponerClase(raiz, 'app-set-bajado', win.scrollY > 90)
  win.addEventListener('scroll', mirar, { passive: true })
  mirar()
  new win.MutationObserver(() => { nombrar(); mirar(); if (!raiz.classList.contains('mc-set-abierta')) ponerClase(raiz, 'app-buscando', false) }).observe(raiz, { attributes: true, attributeFilter: ['class'] })
  new win.MutationObserver(nombrar).observe(doc.querySelector('.mc-album-nombre') || menu, { childList: true, subtree: true, characterData: true })
}

// TU PERFIL (1632): el banner y la foto se cambian desde «Editar», no con dos botones
// encima. Pulsan los de siempre, que siguen en la página sin verse.
function montarPerfil(win) {
  const doc = win.document
  doc.getElementById('btnEditProfile')?.addEventListener('click', () => win.setTimeout(() => {
    const caja = doc.getElementById('profileModalContent')
    if (!caja || caja.querySelector('.app-editar-fotos')) return
    const f = doc.createElement('div')
    f.className = 'app-editar-fotos'
    for (const [id, texto] of [['btnEditAvatar', 'Cambiar foto'], ['btnEditBanner', 'Cambiar banner']]) {
      const o = doc.getElementById(id)
      if (!o) continue
      const b = doc.createElement('button')
      b.type = 'button'
      b.className = 'btn-secondary'
      b.innerHTML = `${icons.image?.(17) || ''}${texto}`
      b.addEventListener('click', () => o.click())
      f.append(b)
    }
    caja.prepend(f)
  }, 60))
}

// UN MENSAJE (1633): borrar y denunciar salen al mantenerlo pulsado, no debajo de cada uno.
function montarMensajes(win) {
  const doc = win.document
  let espera = 0
  const soltar = () => win.clearTimeout(espera)
  doc.addEventListener('touchstart', (e) => {
    const b = e.target.closest('.msg-burbuja')
    if (!e.target.closest('.msg-meta')) doc.querySelectorAll('.msg-burbuja.app-tocada').forEach((x) => { if (x !== b) x.classList.remove('app-tocada') })
    soltar()
    if (b) espera = win.setTimeout(() => { b.classList.add('app-tocada'); win.navigator.vibrate?.(10) }, 420)
  }, { passive: true })
  for (const t of ['touchend', 'touchmove', 'touchcancel']) doc.addEventListener(t, soltar, { passive: true })
}

// UNA GUÍA (1634): abajo, por dónde vas (el índice de la página, que se abre hacia arriba) y su curso.
function montarGuia(win) {
  const doc = win.document
  const raiz = doc.documentElement
  let vigila = null
  const poner = () => {
    // Al llegar al final (1641): el curso, a lo ancho y sin el índice al lado.
    const fin = doc.querySelector('.gf')
    if (fin && !vigila && win.IntersectionObserver) {
      vigila = new win.IntersectionObserver((v) => { const x = v[v.length - 1]; ponerClase(raiz, 'app-al-final', x.isIntersecting || x.boundingClientRect.top < 0) }, { rootMargin: '0px 0px -20% 0px' })
      vigila.observe(fin)
    }
    const o = doc.querySelector('.guia-ir-al-curso')
    if (!o || doc.querySelector('.app-curso')) return
    const a = doc.createElement('a')
    a.className = 'btn-primary app-curso'
    a.href = o.getAttribute('href')
    a.innerHTML = `${icons.graduationCap?.(20) || icons.zap(20)}<span><i>Hacer el </i>curso</span>`
    a.setAttribute('aria-label', 'Hacer el curso')
    doc.body.append(a)
    raiz.classList.add('app-con-curso')
  }
  poner()
  new win.MutationObserver(poner).observe(doc.getElementById('articleMain') || doc.body, { childList: true, subtree: true })
}

// META (1641): qué, de dónde y de cuándo, en una línea de menús. Eran tres filas de botones.
// El de los días es el de la página; los otros dos pulsan sus botones.
function montarMeta(win) {
  const doc = win.document
  const caja = doc.querySelector('.meta-filtros-cab')
  const dias = doc.getElementById('metaPeriodoMenu')
  if (!caja || !dias) return
  const fila = doc.createElement('div')
  fila.className = 'app-menus'
  for (const [id, nombre] of [['metaVer', 'Ver el meta'], ['metaFuente', 'De qué torneos']]) {
    const de = doc.getElementById(id)
    if (!de) continue
    const s = doc.createElement('select')
    s.setAttribute('aria-label', nombre)
    const copiar = () => {
      const B = [...de.querySelectorAll('button')]
      s.replaceChildren(...B.map((b, i) => new win.Option(b.textContent.trim().replace('Todos', 'Todos los torneos'), i, false, b.getAttribute('aria-pressed') === 'true')))
    }
    s.addEventListener('change', () => de.querySelectorAll('button')[Number(s.value)]?.click())
    new win.MutationObserver(copiar).observe(de, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] })
    copiar()
    fila.append(s)
  }
  fila.append(dias)
  caja.before(fila)
}
