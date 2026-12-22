// TU MAZO, EN LA APP (tanda 1652). Las cartas mandan: cuatro por fila con su número, y se toca
// una para cambiar cuántas llevas (la ventana de la página). Buscar es una hoja aparte y lo que
// no se usa a cada rato va en los tres puntos. Se MUDAN las piezas de constructor.html: lo que
// hacen, y el guardado, siguen en js/constructor.js.
import { icons, icon } from './icons.js'
import { vigilar, poner } from './app-vistas.js'

// «33 Pokémon · 9 Entrenador · 0 Energía» → [33, 9, 0]
export const cifrasDelReparto = (texto) => { const n = (String(texto || '').match(/\d+/g) || []).slice(0, 3).map(Number); return n.length === 3 ? n : [0, 0, 0] }
// Lo que falta o sobra para 60, dicho en dos palabras.
export const comoVa = (n) => (n === 60 ? '60 de 60' : n < 60 ? `${n} de 60 · faltan ${60 - n}` : `${n} de 60 · sobran ${n - 60}`)
// «Faltan 18 cartas para llegar a 60» ya se dice arriba: no es una cosa más por revisar.
export const soloFaltan = (problemas) => problemas.length === 1 && /para llegar a 60|se pasa|sobran/i.test(problemas[0])

export function montarMazo(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const $ = (id) => doc.getElementById(id)
  const hero = $('cmHero')
  if (!hero) return
  raiz.classList.add('app-mazo')

  // ── Arriba ── El abanico, el nombre y cómo va.
  const abanico = doc.createElement('span')
  abanico.className = 'app-mazo-abanico'
  abanico.setAttribute('aria-hidden', 'true')
  const linea = doc.createElement('p')
  linea.className = 'app-mazo-linea'
  linea.innerHTML = '<span></span><small></small>'
  const cinta = doc.createElement('div')
  cinta.className = 'app-mazo-cinta'
  cinta.innerHTML = '<div aria-hidden="true"><i data-c="P"></i><i data-c="T"></i><i data-c="E"></i></div><p><span></span><span></span><span></span></p>'
  hero.prepend(abanico)
  hero.querySelector('.cm-hero-texto').append(linea)
  hero.append(cinta)
  if ($('cmSello')) hero.querySelector('.cm-hero-texto').append($('cmSello'), $('cmProblemas'))

  // ── Los tres puntos ── Todo lo de los dos menús y la vista, en una hoja.
  const hoja = doc.createElement('dialog')
  hoja.className = 'app-mazo-hoja'
  hoja.setAttribute('aria-label', 'Más de este mazo')
  hoja.append(...[$('cmMenuEstado'), $('cmMenuHerramientas')?.querySelector('.cm-ajustes'), doc.querySelector('.cm-vistas'), $('cmMenuCompartir'), $('cmMenuHerramientas')].filter(Boolean))
  doc.body.append(hoja)
  hoja.addEventListener('click', (e) => {
    if (e.target === hoja || e.target.closest('[data-accion], .cm-vista')) hoja.close()
  })
  const boton = (icono, nombre, hace) => {
    const b = doc.createElement('button')
    b.type = 'button'
    b.className = 'app-barra-boton'
    b.setAttribute('aria-label', nombre)
    b.innerHTML = icono
    b.addEventListener('click', hace)
    return b
  }
  const deshacer = boton(icon('<path d="M9 14 4 9l5-5"></path><path d="M4 9h10a6 6 0 0 1 0 12h-3"></path>', 22), 'Deshacer', () => $('cmDeshacer')?.click())
  const puntos = boton(icons.moreHorizontal(23), 'Más opciones', () => hoja.showModal())
  puntos.setAttribute('aria-haspopup', 'dialog')
  const inner = doc.querySelector('.nav-inner')
  vigilar(win, inner, () => { if (!puntos.isConnected || !deshacer.isConnected) inner.append(deshacer, puntos) })
  vigilar(win, $('cmDeshacer'), () => { deshacer.hidden = $('cmDeshacer').disabled }, { attributes: true, attributeFilter: ['disabled'] })

  // ── Buscar ── Una hoja a pantalla completa: «atrás» la cierra, no se sale del mazo.
  const buscar = doc.createElement('dialog')
  buscar.className = 'app-mazo-buscar'
  buscar.setAttribute('aria-label', 'Añadir cartas')
  buscar.innerHTML = `<header><button type="button" class="app-redondo" data-hace="cerrar" aria-label="Volver a tu mazo">${icons.chevronLeft?.(24) || '‹'}</button><h2>Añadir cartas</h2><button type="button" class="app-redondo" data-hace="filtros" aria-label="Más filtros" aria-expanded="false">${icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"></path><circle cx="16" cy="7" r="3"></circle><circle cx="8" cy="17" r="3"></circle>', 21)}</button></header>`
  const panel = doc.querySelector('.cm-panel-buscar')
  buscar.append(panel)
  const listo = doc.createElement('button')
  listo.type = 'button'
  listo.className = 'app-mazo-listo'
  buscar.append(listo)
  $('cmRejilla').append(buscar)
  import('./selector-chips.js').then((m) => m.chipsDeSelect($('cmCategoria'), 'Qué cartas')).catch(() => {})
  $('cmTexto').placeholder = 'Nombre de la carta'
  const abrir = () => { if (!buscar.open) buscar.show(); raiz.classList.add('app-mazo-buscando') }
  listo.addEventListener('click', () => buscar.close())
  buscar.querySelector('[data-hace="cerrar"]').addEventListener('click', () => buscar.close())
  buscar.addEventListener('close', () => { raiz.classList.remove('app-mazo-buscando'); if ($('cmRejilla').dataset.vista !== 'mazo') $('cmTabMazo')?.click() })
  buscar.querySelector('[data-hace="filtros"]').addEventListener('click', (e) => e.currentTarget.setAttribute('aria-expanded', String(buscar.classList.toggle('con-filtros'))))
  // Quien abría la pestaña «Buscar cartas» (el mazo vacío, la lupa) abre la hoja.
  vigilar(win, $('cmRejilla'), () => { if ($('cmRejilla').dataset.vista === 'buscar') abrir() }, { attributes: true, attributeFilter: ['data-vista'] })

  const anadir = doc.createElement('button')
  anadir.type = 'button'
  anadir.className = 'app-mazo-anadir'
  anadir.textContent = 'Añadir cartas'
  anadir.addEventListener('click', () => { abrir(); $('cmTabBuscar')?.click() })
  doc.querySelector('.cm-panel-mazo').append(anadir)

  // ── Al día ──
  let fotos = ''
  const pintar = () => {
    const n = Number($('cmTotal')?.querySelector('strong')?.textContent) || 0
    const pon = (el, t) => { if (el && el.textContent !== t) el.textContent = t }
    pon(linea.querySelector('span'), comoVa(n))
    pon(linea.querySelector('small'), [$('cmChapaFormato')?.textContent, $('cmChapaPublico')?.classList.contains('hidden') ? '' : $('cmChapaPublico')?.textContent.toLowerCase(), $('cmEstadoGuardado')?.textContent.toLowerCase()].filter(Boolean).join(' · '))
    pon(listo, n ? `Listo · ${n} de 60` : 'Listo')
    const r = cifrasDelReparto($('cmReparto')?.textContent)
    cinta.querySelectorAll('i').forEach((i, k) => { const f = `${r[k]} 1 0`; if (i.dataset.f !== f) { i.dataset.f = f; i.style.flex = f; i.hidden = !r[k] } })
    cinta.querySelectorAll('p span').forEach((s, k) => pon(s, `${r[k]} ${['Pokémon', 'Entrenador', 'Energía'][k]}`))
    poner(raiz, 'app-mazo-vacio', !n)
    poner($('cmSello'), 'app-mudado', soloFaltan([...$('cmProblemas').children].map((x) => x.textContent)))
    const src = [...doc.querySelectorAll('#cmMazo .cm-seccion:first-of-type .cm-carta img, #cmMazo .cm-seccion .cm-carta img')].map((i) => i.currentSrc || i.src).filter(Boolean)
    const tres = [...new Set(src)].slice(0, 3)
    if (tres.length && tres.join() !== fotos) { fotos = tres.join(); abanico.replaceChildren(...tres.map((u) => { const i = new win.Image(245, 342); i.alt = ''; i.src = u; i.addEventListener('error', () => i.remove()); return i })) }
    if (!n) { fotos = ''; abanico.replaceChildren() }
  }
  vigilar(win, doc.querySelector('.cm-panel-mazo'), pintar, { childList: true, subtree: true, characterData: true })
  vigilar(win, $('cmMenuEstado') || hero, pintar, { childList: true, subtree: true, characterData: true })
}
