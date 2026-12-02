// LA FILA DE FILTROS, COMO DEX (tanda 1512). PINGU, con Dex delante: «los
// botones son más finos, más pequeños… y después los filtros desplazables
// hacia un lado». Cada botón (Ordenar, Mostrar, Rareza, Tipo, Versión,
// Precio) abre la MISMA hoja de Filtros de la pantalla enseñando solo sus
// grupos (`data-hoja`, los de hoja-filtros.js): en el móvil, la hoja de
// abajo de siempre; en el PC, un desplegable colgado del botón (`show()`, sin
// modal: la rejilla se ve cambiar mientras tocas). La rueda de la fila la
// sigue abriendo entera, con «Limpiar».
//
// La pieza no sabe de cartas: los grupos y lo que hay puesto los lee del
// propio panel (lo marcado lleva `aria-checked`/`aria-pressed`, como en
// segmentado.js), y el rótulo de Ordenar se lo da la pantalla.
import { icons } from '../icons.js'
import { escapeHtml } from '../html.js'

export const BOTONES_DE_FILTRO = {
  orden: { texto: 'Ordenar', titulo: 'Ordenar', grupos: ['orden'] },
  mostrar: { texto: 'Mostrar', titulo: 'Mostrar', grupos: ['mostrar', 'idioma'], icono: 'checkCircle' },
  rareza: { texto: 'Rareza', titulo: 'Rareza', grupos: ['rareza'], icono: 'star' },
  tipo: { texto: 'Tipo', titulo: 'Tipo', grupos: ['tipo', 'energia', 'fase', 'entrenador'], icono: 'droplet' },
  version: { texto: 'Versión', titulo: 'Versión', grupos: ['version'], icono: 'layers' },
  precio: { texto: 'Precio', titulo: 'Precio', grupos: ['precio'], icono: 'coins' },
}

const FLECHA = {
  desc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  asc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
}
const BAJAR = '<svg class="mc-boton-v" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'

// Cuántas cosas hay puestas en unos grupos: lo marcado que no es «todas»
// (la opción vacía) ni el primero de Mostrar («Todas»), y un precio escrito.
// Ordenar no cuenta: ordenar no esconde ninguna carta.
export function puestosEn(grupos) {
  let n = 0
  for (const g of grupos) {
    if (g.dataset.hoja === 'orden') continue
    n += g.querySelectorAll('[aria-checked="true"][data-valor]:not([data-valor=""])').length
    n += [...g.querySelectorAll('[aria-pressed="true"]')].filter((b) => b.parentElement?.firstElementChild !== b && !b.closest('.mc-precio-atajos')).length
    if ([...g.querySelectorAll('input[type="number"]')].some((i) => i.value)) n += 1
  }
  return n
}

const enPc = () => window.matchMedia?.('(min-width: 901px)').matches

export function montarFilaDeFiltros({ caja, panel, botones, rotuloDeOrden = null }) {
  if (!caja || !panel || caja.dataset.montada) return { actualizar() {} }
  caja.dataset.montada = '1'
  const cuerpo = panel.querySelector('.mc-panel-cuerpo')
  const titulo = panel.querySelector('.mc-panel-cabecera h2')
  const tituloDeSiempre = titulo?.textContent || 'Filtros'
  let abierto = null

  caja.innerHTML = botones
    .map((id) => {
      const b = BOTONES_DE_FILTRO[id]
      const icono = id === 'orden' ? `<span class="mc-boton-ico" data-flecha>${FLECHA.desc}</span>` : `<span class="mc-boton-ico">${icons[b.icono]?.(15) || ''}</span>`
      return `<button type="button" class="mc-boton-filtro" data-boton="${id}" aria-haspopup="dialog" aria-expanded="false">${icono}<span class="mc-boton-txt">${escapeHtml(b.texto)}</span><b class="mc-boton-cuenta" hidden></b>${BAJAR}</button>`
    })
    .join('')

  const gruposDe = (id) => [...cuerpo.querySelectorAll(':scope > [data-hoja]')].filter((g) => BOTONES_DE_FILTRO[id].grupos.includes(g.dataset.hoja))
  const visible = (g) => !g.classList.contains('hidden') && !g.hidden

  function actualizar() {
    for (const chip of caja.querySelectorAll('[data-boton]')) {
      const id = chip.dataset.boton
      const grupos = gruposDe(id)
      // Un botón sin nada que enseñar (un set con una sola versión) no sale.
      chip.hidden = !grupos.some(visible)
      if (id === 'orden') {
        const r = rotuloDeOrden?.() || null
        if (r) {
          chip.querySelector('.mc-boton-txt').textContent = r.texto
          chip.querySelector('[data-flecha]').innerHTML = FLECHA[r.sentido] || FLECHA.desc
          chip.setAttribute('aria-label', `Ordenar: ${r.frase || r.texto}`)
        }
        continue
      }
      const n = puestosEn(grupos.filter(visible))
      const cuenta = chip.querySelector('.mc-boton-cuenta')
      cuenta.textContent = n ? String(n) : ''
      cuenta.hidden = !n
      chip.classList.toggle('mc-boton-puesto', n > 0)
      chip.setAttribute('aria-label', n ? `${BOTONES_DE_FILTRO[id].texto}: ${n} puesto${n === 1 ? '' : 's'}` : BOTONES_DE_FILTRO[id].texto)
    }
  }

  function colocar(chip) {
    const r = chip.getBoundingClientRect()
    const ancho = panel.offsetWidth || 340
    panel.style.top = `${Math.round(r.bottom + 8)}px`
    panel.style.left = `${Math.round(Math.max(16, Math.min(r.left, window.innerWidth - ancho - 16)))}px`
  }

  function abrir(id, chip) {
    if (panel.open) panel.close()
    abierto = { id, chip }
    panel.dataset.boton = id
    const suyos = BOTONES_DE_FILTRO[id].grupos
    for (const g of cuerpo.querySelectorAll(':scope > [data-hoja]')) g.classList.toggle('mc-fuera-del-boton', !suyos.includes(g.dataset.hoja))
    // Con un solo grupo, su rótulo repetiría el título de la hoja.
    panel.toggleAttribute('data-unico', gruposDe(id).filter(visible).length === 1)
    if (titulo) titulo.textContent = BOTONES_DE_FILTRO[id].titulo
    chip.setAttribute('aria-expanded', 'true')
    if (enPc()) {
      panel.classList.add('mc-panel-pop')
      panel.show()
      colocar(chip)
    } else {
      panel.showModal()
    }
  }

  // Al cerrarse, por donde sea, vuelve a ser la hoja entera de siempre.
  panel.addEventListener('close', () => {
    panel.classList.remove('mc-panel-pop')
    panel.style.top = panel.style.left = ''
    delete panel.dataset.boton
    panel.removeAttribute('data-unico')
    for (const g of cuerpo.querySelectorAll('.mc-fuera-del-boton')) g.classList.remove('mc-fuera-del-boton')
    if (titulo) titulo.textContent = tituloDeSiempre
    abierto?.chip.setAttribute('aria-expanded', 'false')
    abierto = null
    actualizar()
  })
  // Lo que se toca dentro cambia la cuenta de su botón al momento.
  panel.addEventListener('click', () => requestAnimationFrame(actualizar))
  panel.addEventListener('input', () => requestAnimationFrame(actualizar))
  panel.addEventListener('change', () => requestAnimationFrame(actualizar))

  caja.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-boton]')
    if (!chip) return
    // Pulsar el botón del que ya cuelga el desplegable lo cierra.
    if (abierto?.chip === chip && panel.open) return panel.close()
    abrir(chip.dataset.boton, chip)
  })
  // El desplegable del PC se cierra al tocar fuera y con Esc (el foco vuelve
  // a su botón), como un «⋯» (la 1400); y sigue a su botón si la página se
  // mueve, o se cierra si el botón se va de la vista.
  document.addEventListener('pointerdown', (e) => {
    if (!panel.open || !panel.classList.contains('mc-panel-pop')) return
    if (panel.contains(e.target) || abierto?.chip.contains(e.target)) return
    panel.close()
  })
  // En captura y marcado como hecho: Esc también es «subir un nivel» en Mi
  // colección (salir de la expansión), y con el desplegable abierto solo
  // debe cerrarlo.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !panel.open || !panel.classList.contains('mc-panel-pop')) return
    e.preventDefault()
    const chip = abierto?.chip
    panel.close()
    chip?.focus()
  }, true)
  window.addEventListener('scroll', () => {
    if (!panel.open || !panel.classList.contains('mc-panel-pop') || !abierto) return
    const r = abierto.chip.getBoundingClientRect()
    if (r.bottom < 0 || r.top > window.innerHeight) panel.close()
    else colocar(abierto.chip)
  }, { passive: true })

  actualizar()
  return { actualizar, abrir: (id) => { const chip = caja.querySelector(`[data-boton="${id}"]`); if (chip) abrir(id, chip) } }
}
