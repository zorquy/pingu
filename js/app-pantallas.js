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

// Por página: `crear` (el botón redondo), `lupa` (el buscador de la sección, que
// sale por la lupa de la barra) y `barra` (otros, con su icono, o `texto`).
export const PANTALLAS = {
  aprender: { crear: { sel: '.ap-escribir', icono: 'edit' }, lupa: '#apLupa' },
  cursos: { fuera: '.ap-escribir' },
  foro: { crear: { sel: '#foroEscribir, #btnNuevoTema', icono: 'edit' }, lupa: '#foroLupa', barra: [{ sel: '#btnMarcarLeido', icono: 'checkCircle' }] },
  noticias: { crear: { sel: '#noticiasEscribir a', icono: 'edit' } },
  mazos: { crear: { sel: '.mz-cabecera a.btn-primary', icono: 'plus' }, barra: [{ sel: '#mzImportar', icono: 'upload' }] },
  torneos: { crear: { sel: '#btnNuevoTorneo', icono: 'plus' } },
  avisos: { barra: [{ sel: '#avLeerTodo', texto: 'Leído todo' }] },
  mensajes: { barra: [{ sel: '.msg-nueva', icono: 'edit' }] },
}
// El nombre que va en la barra donde la web pone de dónde vienes.
export const NOMBRES = { buscar: 'Buscar', mensajes: 'Mensajes', avisos: 'Avisos', ajustes: 'Ajustes', guardados: 'Guardados' }

// Se puede pulsar de verdad: ni escondido por la página (sin permiso) ni apagado.
function sirve(el) {
  return Boolean(el) && !el.closest('[hidden], .hidden') && !el.disabled
}
const nombreDe = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim()

export function montarPantalla(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const clave = claveDePagina(win.location.pathname)
  const que = PANTALLAS[clave] || {}
  const inner = doc.querySelector('.nav-inner')
  const derecha = doc.querySelector('.nav-right')
  const puestos = new Map() // selector → { copia, original }

  const pulsar = (sel) => () => {
    const o = [...doc.querySelectorAll(sel)].find(sirve)
    if (o) o.click()
  }
  const copiar = (d, clase) => {
    const o = [...doc.querySelectorAll(d.sel)].find(sirve)
    const p = puestos.get(d.sel)
    if (!o) { if (p) { p.remove(); puestos.delete(d.sel); if (clase === 'app-crear') raiz.classList.remove('app-con-crear') } return }
    o.classList.add('app-mudado')
    if (p) return
    const b = doc.createElement('button')
    b.type = 'button'
    b.className = clase
    b.setAttribute('aria-label', nombreDe(o))
    b.innerHTML = d.texto ? d.texto : icons[d.icono]?.(23) || ''
    if (d.texto) b.classList.add('app-barra-texto')
    b.addEventListener('click', pulsar(d.sel))
    puestos.set(d.sel, b)
    if (clase === 'app-crear') { doc.body.append(b); raiz.classList.add('app-con-crear') } else if (inner && derecha) inner.insertBefore(b, inner.querySelector(':scope > .bm-pastilla') || derecha)
  }
  const poner = () => {
    if (que.crear) copiar(que.crear, 'app-crear')
    for (const d of que.barra || []) copiar(d, 'app-barra-boton')
    for (const s of [que.lupa, que.fuera]) if (s) doc.querySelectorAll(s).forEach((x) => x.classList.add('app-mudado'))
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
    ob.observe(doc.getElementById('contenido') || doc.querySelector('main') || doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled'] })
  }
  // La lupa de la barra, donde hay algo propio que buscar, busca ahí.
  if (que.lupa) doc.querySelector('.bm-pastilla')?.addEventListener('click', (e) => {
    const o = doc.querySelector(que.lupa)
    if (!sirve(o)) return // sin ella, la de toda la web
    e.preventDefault()
    e.stopImmediatePropagation()
    o.click()
  }, true)

  // El nombre de la pantalla en la cabecera de detalle.
  const cab = () => doc.querySelector('.bm-cab-titulo')
  const nombrar = () => {
    const c = cab()
    if (!c) return
    const h1 = [...doc.querySelectorAll('main h1')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).find(Boolean)
    const n = NOMBRES[clave] || (clave === 'foro' ? h1 : '')
    if (n && c.dataset.nombre !== n) { c.dataset.nombre = n; c.classList.add('app-nombrada') }
    // «Compartir» unos ajustes o tus mensajes no es nada.
    if (NOMBRES[clave]) raiz.classList.add('app-sin-compartir')
    if (n) for (const h of doc.querySelectorAll('main :is(h1, h2.msg-titulo)')) h.classList.toggle('app-h1-repetido', repiteElTitulo(h.textContent, n))
  }
  nombrar()
  if (clave === 'foro' || NOMBRES[clave]) new win.MutationObserver(nombrar).observe(doc.querySelector('main') || doc.body, { childList: true, subtree: true, characterData: true })
}
