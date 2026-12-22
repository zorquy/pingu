// ABRIR AL MOMENTO (tanda 1644, solo en la app). Al tocar una fila ya se sabe casi todo lo que
// se va a ver arriba: el título, su dibujo o su foto, quién lo escribe. La pantalla entra con
// eso puesto en su sitio y la página de verdad la tapa cuando está llena, en vez de enseñar
// unas franjas grises. Las medidas son las de css/app-nativa.css: si allí se mueve un título,
// aquí también (lo vigila la prueba 1644).
import { claveDePagina } from './barra-movil.js'
import { escapeHtml } from './html.js'

const texto = (e) => (e?.textContent || '').replace(/\s+/g, ' ').trim()
const fondoDe = (win, e) => {
  if (!e) return ''
  const c = win.getComputedStyle(e)
  return `${c.backgroundImage !== 'none' ? `${c.backgroundImage} center / cover no-repeat` : ''}${/rgba?\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor) ? '' : `${c.backgroundImage !== 'none' ? ', ' : ''}${c.backgroundColor}`}`
}
// La foto de un `<img>` que ya está pintado, o la de su fondo.
const fotoDe = (win, e) => (e?.tagName === 'IMG' ? (e.naturalWidth ? e.currentSrc || e.src : '') : e ? win.getComputedStyle(e).backgroundImage.match(/url\("?([^")]+)/)?.[1] || '' : '')

// Lo que se sabe de lo que hay detrás de un enlace. Null si no da para nada.
export function previaDe(a, url) {
  const win = a?.ownerDocument?.defaultView
  if (!win) return null
  const ruta = new URL(url, win.location.origin).pathname
  const clave = /^\/noticias\/./.test(ruta) ? 'noticia' : claveDePagina(url, win.location.origin)
  const titulo = texto(a.querySelector('strong, h2, h3, .guia-portada-titulo, .foro-tema-titulo, .noticia-fila-titulo, b')) || (a.children.length ? '' : texto(a))
  if (clave === 'guia' || clave === 'noticia') {
    const arte = a.querySelector('.guia-fila-arte, .noticia-portada, .guia-portada-foto, .noticia-fila-foto, img') || (a.matches('.guia-portada') ? a : null)
    const foto = fotoDe(win, arte)
    // Por dentro la guía lleva el color de su tema, no el de la fila (articulo-cabecera.js).
    let color = arte
    if (!foto && arte?.dataset.arte) { color = win.document.createElement('span'); color.className = `guia-arte arte-${arte.dataset.arte}`; color.hidden = true; arte.after(color) }
    const fondo = foto ? '' : fondoDe(win, color)
    if (color !== arte) color.remove()
    return titulo ? { tipo: 'lectura', titulo, foto, fondo } : null
  }
  if (clave === 'tema') return titulo ? { tipo: 'tema', titulo } : null
  if (clave === 'usuario' && /^\/usuario\/./.test(ruta)) {
    const cara = a.querySelector('.mini-avatar, [class*="cara"], [class*="avatar"]') || (/avatar|cara/.test(a.className) ? a : null)
    const nombre = texto(a.querySelector('[class*="nombre"], strong')) || (!cara && titulo) || decodeURIComponent(ruta.split('/')[2])
    return { tipo: 'persona', titulo: nombre, inicial: texto(cara).slice(0, 1), fondo: fondoDe(win, cara) }
  }
  if (clave === 'carta') {
    const foto = fotoDe(win, a.querySelector('img'))
    const nombre = (a.getAttribute('aria-label') || a.querySelector('img')?.alt || '').split(/[(,:]/)[0].trim()
    return foto ? { tipo: 'carta', titulo: nombre, foto } : null
  }
  return null
}

const RAYAS = (anchos) => `<div class="pv-rayas">${anchos.map((w) => `<i style="width:${w}%"></i>`).join('')}</div>`
const enCss = (u) => String(u).replace(/["\\\n]/g, (c) => encodeURIComponent(c))
export function previaHtml(p) {
  const t = escapeHtml(p.titulo)
  if (p.tipo === 'lectura') return `<div class="pv pv-lectura${p.foto ? ' con-foto' : ''}"><div class="pv-arte"></div><h1>${t}</h1>${RAYAS([94, 88, 91, 62])}${RAYAS([92, 95, 70])}</div>`
  if (p.tipo === 'tema') return `<div class="pv pv-tema"><h1>${t}</h1>${RAYAS([38])}${RAYAS([90, 94, 56])}${RAYAS([88, 40])}</div>`
  if (p.tipo === 'persona') return `<div class="pv pv-persona"><div class="pv-arte"></div><b class="pv-cara">${escapeHtml(p.inicial || '')}</b><h1>${t}</h1>${RAYAS([46])}</div>`
  return `<div class="pv pv-carta"><div class="pv-arte"></div><img src="${escapeHtml(p.foto)}" alt=""><h1>${t}</h1></div>`
}
// Los fondos van por JS: son de otra página y no pueden ir en un atributo sin escapar.
export function ponerFondos(el, p) {
  const arte = el.querySelector('.pv-arte')
  const valor = p.foto ? `url("${enCss(p.foto)}") center ${p.tipo === 'carta' ? '30%' : 'center'} / cover no-repeat` : p.fondo
  if (arte && valor && p.tipo !== 'persona') arte.style.background = valor
  if (p.tipo === 'persona' && p.fondo) el.querySelector('.pv-cara').style.background = p.fondo
}
