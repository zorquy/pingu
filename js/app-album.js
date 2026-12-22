// UN ÁLBUM ABIERTO (tanda 1654, solo en la app). Era una tapa pequeña, un anillo, una fila de
// siete botones y el binder a media pantalla. Aquí manda la página del álbum a todo lo ancho:
// arriba el nombre y cuánto te falta, abajo los tres botones que se usan y «Más», y se pasa
// de página arrastrándola. Cada botón PULSA el de la página, que sigue ahí sin verse.
import { icons } from './icons.js'
import { vigilar, poner } from './app-vistas.js'

// «10 de 12 · te faltan 2, unos 11,50 €», con lo que ya dice la página.
export function fraseDelAlbum(cuenta, falta) {
  const c = String(cuenta || '').replace(/\s+/g, ' ').trim()
  const f = String(falta || '').replace(/\s+/g, ' ').trim()
  if (/^Lo tienes completo/.test(f)) return `${c} · completo`
  const n = /Te faltan (\d+)/.exec(f)?.[1]
  const euros = /unos ([\d.,]+ €)/.exec(f)?.[1]
  if (n) return `${c} · te ${n === '1' ? 'falta 1' : `faltan ${n}`}${euros ? `, unos ${euros}` : ''}`
  return /^\d+$/.test(c) ? `${c} ${c === '1' ? 'carta' : 'cartas'}` : c
}

// En la barra caben tres; el resto, en «Más». Por orden de lo que más se usa.
const BOTONES = [
  { id: 'mcAlbBuscarAbrir', nombre: 'Añadir', icono: 'plus' },
  { id: 'mcAlbLlenar', nombre: 'Sugerir', icono: 'palette' },
  { id: 'mcAlbOrdenar', nombre: 'Ordenar', icono: 'arrowLeftRight' },
  { id: 'mcAlbQue', nombre: '', icono: 'refreshCw' },
  { id: 'mcAlbAjustes', nombre: 'Personalizar', icono: 'edit' },
]
const sirve = (b) => Boolean(b) && !b.classList.contains('hidden') && !b.disabled

export function montarAlbum(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const $ = (id) => doc.getElementById(id)
  const detalle = $('mcAlbumesDetalle')
  const archivador = $('mcAlbArchivador')
  if (!detalle || !archivador) return
  raiz.classList.add('app-album')

  const linea = doc.createElement('p')
  linea.className = 'app-alb-linea'
  $('mcAlbCabecera')?.after(linea)

  const hoja = doc.createElement('dialog')
  hoja.className = 'app-mazo-hoja app-alb-hoja'
  hoja.setAttribute('aria-label', 'Más de este álbum')
  hoja.append(...['mcAlbQue', 'mcAlbAjustes', 'mcAlbSeleccionar', 'mcAlbGris'].map($).filter(Boolean), ...($('mcAlbMenu')?.querySelector('.mc-menu')?.children || []))
  doc.body.append(hoja)
  hoja.addEventListener('click', (e) => { if (e.target === hoja || e.target.closest('button')) hoja.close() })

  const barra = doc.createElement('div')
  barra.className = 'app-alb-barra'
  barra.setAttribute('role', 'toolbar')
  barra.setAttribute('aria-label', 'Este álbum')
  doc.body.append(barra)
  barra.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.de) $(b.dataset.de)?.click()
    else { hoja.showModal(); doc.activeElement?.blur?.() }
  })

  let abierto = false
  let pintado = ''
  const mirar = () => {
    const visto = !detalle.classList.contains('hidden')
    // Borrarlo, o salir de él, es volver a donde estabas.
    if (abierto && !visto) { abierto = false; win.history.back(); return }
    abierto = abierto || visto
    if (!visto) return
    const texto = fraseDelAlbum($('mcAlbProgreso')?.querySelector('.mc-alb-cuenta strong')?.textContent, $('mcAlbFalta')?.textContent)
    if (linea.textContent !== texto) linea.textContent = texto
    const mio = !$('mcAlbHerramientas')?.classList.contains('hidden')
    poner(barra, 'hidden', !mio || !$('mcAlbSel')?.classList.contains('hidden'))
    poner(raiz, 'app-alb-mio', mio)
    const tres = BOTONES.filter((b) => sirve($(b.id))).slice(0, 3)
    const html = tres.map((b, i) => `<button type="button" data-de="${b.id}"${i ? '' : ' class="principal"'}>${icons[b.icono]?.(22) || ''}<span>${b.nombre || $('mcAlbQueTexto')?.textContent || ''}</span></button>`).join('') +
      `<button type="button">${icons.moreHorizontal(22)}<span>Más</span></button>`
    if (html !== pintado) { pintado = html; barra.innerHTML = html }
    for (const b of BOTONES) if ($(b.id)) poner($(b.id), 'app-en-barra', tres.includes(b))
  }
  vigilar(win, detalle, mirar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'disabled'] })
  vigilar(win, hoja, mirar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] })

  arrastrarHojas(win, archivador)
}

// La página sigue al dedo; quien la pasa es la página (su `touchend`), que la vuelve a pintar.
// Si no se pasa, vuelve a su sitio.
function arrastrarHojas(win, archivador) {
  const doc = win.document
  const pliego = () => archivador.querySelector('.mc-archivador')
  let g = null
  archivador.addEventListener('touchstart', (e) => {
    const t = e.touches[0]
    g = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, dx: 0, tira: false, p: pliego() } : null
  }, { passive: true })
  archivador.addEventListener('touchmove', (e) => {
    if (!g?.p || doc.body.classList.contains('mc-arrastrando-carta') || !doc.getElementById('mcAlbSel')?.classList.contains('hidden')) { g = null; return }
    const dx = e.touches[0].clientX - g.x
    const dy = e.touches[0].clientY - g.y
    if (!g.tira) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return }
      if (Math.abs(dx) < 10) return
      g.tira = true
    }
    // Sin más páginas por ahí, cede un poco y ya.
    const hay = !doc.getElementById(dx < 0 ? 'mcAlbSiguiente' : 'mcAlbAnterior')?.hidden
    g.dx = hay ? dx : dx * 0.16
    g.p.style.transform = `translateX(${Math.round(g.dx)}px)`
  }, { passive: true })
  const soltar = () => {
    const x = g
    g = null
    if (!x?.tira) return
    if (pliego() !== x.p) { try { win.navigator.vibrate?.(8) } catch { /* sin vibración */ } return }
    x.p.style.transform = ''
    x.p.animate?.([{ transform: `translateX(${Math.round(x.dx)}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  }
  for (const t of ['touchend', 'touchcancel']) archivador.addEventListener(t, soltar, { passive: true })
}
