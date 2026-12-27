import { icons, icon } from '../icons.js'
import { escapeHtml } from '../html.js'
import { vestirHoja } from './iconos-filtro.js'

export const BOTONES_DE_FILTRO = {
  orden: { texto: 'Ordenar', titulo: 'Ordenar', grupos: ['orden'] },
  mostrar: { texto: 'Mostrar', titulo: 'Mostrar', grupos: ['mostrar', 'idioma'], icono: 'checkCircle' },
  rareza: { texto: 'Rareza', titulo: 'Rareza', grupos: ['rareza'], icono: 'star' },
  tipo: { texto: 'Tipo', titulo: 'Tipo', grupos: ['tipo', 'energia', 'fase', 'entrenador'], icono: 'droplet' },
  version: { texto: 'Versión', titulo: 'Versión', grupos: ['version'], icono: 'layers' },
  precio: { texto: 'Precio', titulo: 'Precio', grupos: ['precio'], icono: 'coins' },
  idioma: { texto: 'Idioma', titulo: 'Idioma', grupos: ['idioma'], icono: 'globe' },
  expansion: { texto: 'Expansión', titulo: 'Expansión', grupos: ['expansion', 'serie', 'set'], icono: 'package' },
  mas: { texto: 'Más', titulo: 'Más filtros', grupos: ['estado', 'ilustrador', 'gradeo', 'notas'], icono: 'moreHorizontal' },
}

export const FLECHA = {
  desc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  asc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
}
export const BAJAR = '<svg class="mc-boton-v" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'

export function puestosEn(grupos) {
  let n = 0
  for (const g of grupos) {
    if (g.dataset.hoja === 'orden') continue
    const contados = new Set()
    for (const b of g.querySelectorAll('[aria-checked="true"], [aria-pressed="true"]')) {
      if (b.closest('.mc-precio-atajos, .mc-columna-sets-lista') || b.matches('[data-valor=""]')) continue
      const deUna = b.getAttribute('role') === 'radio' || g.dataset.hoja === 'mostrar'
      // El primero de varios es «Todas»; uno suelto («Para cambio», 1711) sí cuenta.
      if (deUna && b.parentElement?.firstElementChild === b && b.parentElement.childElementCount > 1) continue
      contados.add(b)
    }
    n += contados.size
    if ([...g.querySelectorAll('input[type="number"]')].some((i) => i.value)) n += 1
    if (!g.querySelector('[data-valor]')) for (const s of g.querySelectorAll('select:not([multiple])')) if (s.value) n += 1
  }
  return n
}

const enPc = () => window.matchMedia?.('(min-width: 901px)').matches
const HOJAS = new WeakMap()

// Lo de la hoja, una vez por hoja: abrir un trozo, cerrar y dejarla como era.
function hojaDe(panel) {
  if (HOJAS.has(panel)) return HOJAS.get(panel)
  const cuerpoDe = () => panel.querySelector('.mc-hoja-grupos, #mcPdxGrupos') || panel.querySelector('.mc-panel-cuerpo')
  const titulo = panel.querySelector('.mc-panel-cabecera h2')
  const tituloDeSiempre = titulo?.textContent || 'Filtros'
  const hoja = { abierto: null, filas: new Set() }
  const gruposDe = (id) => [...cuerpoDe().querySelectorAll(':scope > [data-hoja]')].filter((g) => BOTONES_DE_FILTRO[id].grupos.includes(g.dataset.hoja))
  const visible = (g) => !g.classList.contains('hidden') && !g.hidden
  hoja.gruposDe = gruposDe
  hoja.visible = visible
  // Mostrar e Idioma con su dibujo (1521): cada vez que la hoja se repinta.
  hoja.actualizarTodas = () => {
    vestirHoja(panel)
    for (const f of hoja.filas) if (f.caja.isConnected) f.actualizar(); else hoja.filas.delete(f)
  }

  hoja.colocar = (chip) => {
    const r = chip.getBoundingClientRect()
    const ancho = panel.offsetWidth || 340
    panel.style.top = `${Math.round(r.bottom + 8)}px`
    panel.style.left = `${Math.round(Math.max(16, Math.min(r.left, window.innerWidth - ancho - 16)))}px`
  }
  hoja.abrir = (id, chip, fila) => {
    if (panel.open) panel.close()
    fila.preparar?.()
    vestirHoja(panel)
    hoja.abierto = { id, chip }
    panel.dataset.boton = id
    const suyos = BOTONES_DE_FILTRO[id].grupos
    for (const g of cuerpoDe().querySelectorAll(':scope > [data-hoja]')) g.classList.toggle('mc-fuera-del-boton', !suyos.includes(g.dataset.hoja))
    // Con un solo grupo, su rótulo repetiría el título de la hoja.
    panel.toggleAttribute('data-unico', gruposDe(id).filter(visible).length === 1)
    if (titulo) titulo.textContent = BOTONES_DE_FILTRO[id].titulo
    chip.setAttribute('aria-expanded', 'true')
    if (enPc()) {
      panel.classList.add('mc-panel-pop')
      panel.show()
      hoja.colocar(chip)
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
    for (const g of panel.querySelectorAll('.mc-fuera-del-boton')) g.classList.remove('mc-fuera-del-boton')
    if (titulo) titulo.textContent = tituloDeSiempre
    hoja.abierto?.chip.setAttribute('aria-expanded', 'false')
    hoja.abierto = null
    hoja.actualizarTodas()
  })
  // Lo que se toca dentro cambia la cuenta de su botón al momento.
  for (const ev of ['click', 'input', 'change']) panel.addEventListener(ev, () => requestAnimationFrame(hoja.actualizarTodas))
  const esPop = () => panel.open && panel.classList.contains('mc-panel-pop')
  document.addEventListener('pointerdown', (e) => {
    if (!esPop() || panel.contains(e.target) || hoja.abierto?.chip.contains(e.target)) return
    panel.close()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !esPop()) return
    e.preventDefault()
    const chip = hoja.abierto?.chip
    panel.close()
    chip?.focus()
  }, true)
  window.addEventListener('scroll', () => {
    if (!esPop() || !hoja.abierto) return
    const r = hoja.abierto.chip.getBoundingClientRect()
    if (r.bottom < 0 || r.top > window.innerHeight) panel.close()
    else hoja.colocar(hoja.abierto.chip)
  }, { passive: true })
  HOJAS.set(panel, hoja)
  return hoja
}

export function montarFilaDeFiltros({ caja, panel, botones, rotuloDeOrden = null, preparar = null, limpiar = true, buscador = null }) {
  if (!caja || !panel) return { actualizar() {} }
  if (caja.__fila) return caja.__fila
  const hoja = hojaDe(panel)
  // En la app (1639), un botón que abre la hoja entera en vez de seis que ruedan de lado.
  const enApp = document.documentElement.classList.contains('en-app')

  caja.innerHTML = (enApp ? `<button type="button" class="mc-boton-filtro mc-boton-todo" data-todo aria-haspopup="dialog"><span class="mc-boton-ico">${icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"></path><circle cx="16" cy="7" r="3"></circle><circle cx="8" cy="17" r="3"></circle>', 17)}</span><span class="mc-boton-txt">Filtrar</span><b class="mc-boton-cuenta" hidden></b></button>` : '') + botones
    .map((id) => {
      const b = BOTONES_DE_FILTRO[id]
      const icono = id === 'orden' ? `<span class="mc-boton-ico" data-flecha>${FLECHA.desc}</span>` : `<span class="mc-boton-ico">${icons[b.icono]?.(15) || ''}</span>`
      return `<button type="button" class="mc-boton-filtro" data-boton="${id}" aria-haspopup="dialog" aria-expanded="false">${icono}<span class="mc-boton-txt">${escapeHtml(b.texto)}</span><b class="mc-boton-cuenta" hidden></b>${BAJAR}</button>`
    })
    .join('') + (limpiar ? `<button type="button" class="mc-boton-filtro mc-boton-limpiar" data-limpiar hidden><span class="mc-boton-ico">${icons.x(15)}</span><span class="mc-boton-txt">Limpiar</span></button>` : '')

  function actualizar({ conPreparar = false } = {}) {
    if (conPreparar) preparar?.()
    let total = 0
    for (const chip of caja.querySelectorAll('[data-boton]')) {
      const id = chip.dataset.boton
      const grupos = hoja.gruposDe(id)
      // Un botón sin nada que enseñar (un set con una sola versión) no sale.
      chip.hidden = !grupos.some(hoja.visible)
      if (id === 'orden') {
        const r = rotuloDeOrden?.() || null
        if (r) {
          chip.querySelector('.mc-boton-txt').textContent = r.texto
          chip.querySelector('[data-flecha]').innerHTML = FLECHA[r.sentido] || FLECHA.desc
          chip.setAttribute('aria-label', `Ordenar: ${r.frase || r.texto}`)
        }
        continue
      }
      const n = puestosEn(grupos.filter(hoja.visible))
      total += n
      const cuenta = chip.querySelector('.mc-boton-cuenta')
      cuenta.textContent = n ? String(n) : ''
      cuenta.hidden = !n
      chip.classList.toggle('mc-boton-puesto', n > 0)
      chip.setAttribute('aria-label', n ? `${BOTONES_DE_FILTRO[id].texto}: ${n} puesto${n === 1 ? '' : 's'}` : BOTONES_DE_FILTRO[id].texto)
    }
    const todo = caja.querySelector('[data-todo]')
    if (todo) {
      todo.querySelector('b').textContent = total ? String(total) : ''
      todo.querySelector('b').hidden = !total
      todo.classList.toggle('mc-boton-puesto', total > 0)
      todo.setAttribute('aria-label', total ? `Filtrar: ${total} puesto${total === 1 ? '' : 's'}` : 'Filtrar')
    }
    const quitar = caja.querySelector('[data-limpiar]')
    if (quitar) {
      const escrito = Boolean(buscador?.value.trim())
      quitar.hidden = total === 0 && !escrito
      quitar.setAttribute('aria-label', total ? `Limpiar los filtros (${total})${escrito ? ' y lo escrito' : ''}` : 'Borrar lo escrito')
    }
  }
  const fila = { caja, preparar, actualizar }

  caja.addEventListener('click', (e) => {
    if (e.target.closest('[data-limpiar]')) {
      if (typeof limpiar === 'function') limpiar()
      else panel.querySelector('.mc-panel-limpiar')?.click()
      return requestAnimationFrame(hoja.actualizarTodas)
    }
    if (e.target.closest('[data-todo]')) {
      if (panel.open) panel.close()
      preparar?.()
      vestirHoja(panel)
      return panel.showModal()
    }
    const chip = e.target.closest('[data-boton]')
    if (!chip) return
    if (panel.open && !panel.matches(':modal') && !panel.classList.contains('mc-panel-pop')) {
      hoja.gruposDe(chip.dataset.boton).find(hoja.visible)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      return
    }
    // Pulsar el botón del que ya cuelga el desplegable lo cierra.
    if (hoja.abierto?.chip === chip && panel.open) return panel.close()
    hoja.abrir(chip.dataset.boton, chip, fila)
  })

  buscador?.addEventListener('input', () => actualizar())
  hoja.filas.add(fila)
  caja.__fila = fila
  actualizar({ conPreparar: true })
  vestirHoja(panel)
  fila.abrir = (id) => { const chip = caja.querySelector(`[data-boton="${id}"]`); if (chip) hoja.abrir(id, chip, fila) }
  return fila
}

// Apilar | Separar (1711): qué mitad se ha tocado. En el móvil el dedo cae en la franja de 44 px del botón, no en la mitad: se
// mira por dónde. Con el teclado no hay ninguna, y el botón alterna.
export function mitadTocada(e) {
  const boton = e.target.closest?.('.mc-dos')
  if (!boton || !e.detail) return null
  const separar = boton.querySelector('[data-mitad="separar"]')
  return separar && e.clientX >= separar.getBoundingClientRect().left ? 'separar' : 'apilar'
}
