// LA FILA DE FILTROS, COMO DEX (tanda 1512; para toda lista de cartas desde
// la 1513). PINGU, con Dex delante: «los botones son más finos, más
// pequeños… y después los filtros desplazables hacia un lado». Cada botón
// (Ordenar, Mostrar, Rareza, Tipo, Versión, Precio) abre la MISMA hoja de
// Filtros de la pantalla enseñando solo sus grupos (`data-hoja`, los de
// hoja-filtros.js): en el móvil, la hoja de abajo de siempre; en el PC, un
// desplegable colgado del botón (`show()`, sin modal: la rejilla se ve
// cambiar mientras tocas).
//
// SIN RUEDA (tanda 1523, PINGU: «la rueda es los filtros, pero ya los tenemos
// a la derecha, cada uno individualizados… que todos los filtros sean del
// mismo tamaño, con iconos, y cada uno hace una cosa»): lo que solo se abría
// desde la hoja entera tiene su botón («Expansión», «Más») y, con algo
// puesto, la fila acaba en «Limpiar». Los mandos que no abren nada (la
// vista, Apilar, Seleccionar) son de la MISMA pieza, `.mc-boton-filtro`, y
// cambian al tocarlos.
//
// La pieza no sabe de cartas: los grupos y lo que hay puesto los lee del
// propio panel (lo marcado lleva `aria-checked`/`aria-pressed`), y el rótulo
// de Ordenar se lo da la pantalla. Una hoja puede tener VARIAS filas (la de la
// Pokédex y la de un Pokémon, que se repinta entera): lo de la hoja se engancha
// una vez y cada fila nueva solo engancha sus botones.
import { icons } from '../icons.js'
import { escapeHtml } from '../html.js'
import { vestirHoja } from './iconos-filtro.js'

export const BOTONES_DE_FILTRO = {
  orden: { texto: 'Ordenar', titulo: 'Ordenar', grupos: ['orden'] },
  mostrar: { texto: 'Mostrar', titulo: 'Mostrar', grupos: ['mostrar', 'idioma'], icono: 'checkCircle' },
  rareza: { texto: 'Rareza', titulo: 'Rareza', grupos: ['rareza'], icono: 'star' },
  tipo: { texto: 'Tipo', titulo: 'Tipo', grupos: ['tipo', 'energia', 'fase', 'entrenador'], icono: 'droplet' },
  version: { texto: 'Versión', titulo: 'Versión', grupos: ['version'], icono: 'layers' },
  precio: { texto: 'Precio', titulo: 'Precio', grupos: ['precio'], icono: 'coins' },
  // Los que vivían solo en la hoja entera de la rueda (1523).
  // En Cartas el idioma va suelto (1523): allí no hay «Mostrar» que lo lleve.
  idioma: { texto: 'Idioma', titulo: 'Idioma', grupos: ['idioma'], icono: 'globe' },
  expansion: { texto: 'Expansión', titulo: 'Expansión', grupos: ['expansion', 'serie', 'set'], icono: 'package' },
  mas: { texto: 'Más', titulo: 'Más filtros', grupos: ['estado', 'ilustrador', 'gradeo', 'notas'], icono: 'moreHorizontal' },
}

export const FLECHA = {
  desc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  asc: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
}
export const BAJAR = '<svg class="mc-boton-v" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'

// Cuántas cosas hay puestas en unos grupos: lo marcado que no es «todas».
// En un grupo de UNA respuesta (radios, y Mostrar) la primera es «Todas» o
// «Cualquiera» y no cuenta; la opción vacía de un select hecho botones
// (`data-valor=""`), tampoco; y un precio escrito cuenta uno. Ordenar no
// cuenta: ordenar no esconde ninguna carta. Desde la 1523, un desplegable de
// una respuesta (la expansión, la serie) cuenta si no está en «todas», y la
// lista de expansiones de la columna del PC no cuenta (es el mismo filtro).
export function puestosEn(grupos) {
  let n = 0
  for (const g of grupos) {
    if (g.dataset.hoja === 'orden') continue
    const contados = new Set()
    for (const b of g.querySelectorAll('[aria-checked="true"], [aria-pressed="true"]')) {
      if (b.closest('.mc-precio-atajos, .mc-columna-sets-lista') || b.matches('[data-valor=""]')) continue
      const deUna = b.getAttribute('role') === 'radio' || g.dataset.hoja === 'mostrar'
      if (deUna && b.parentElement?.firstElementChild === b) continue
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
  // El desplegable del PC se cierra al tocar fuera y con Esc (el foco vuelve a
  // su botón), como un «⋯» (la 1400); en CAPTURA y marcado como hecho, porque
  // Esc también es «subir un nivel» en Mi colección (salir de la expansión).
  // Y sigue a su botón si la página se mueve, o se cierra si se va de la vista.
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

// `limpiar` (1523): con algo puesto, la fila acaba en «Limpiar». `true` pulsa
// el «Limpiar» de la hoja; una función, lo que la pantalla haga (Cartas y
// una expansión quitan también lo escrito en su buscador). Con `buscador`,
// lo escrito también hace salir «Limpiar»: es la ✕ que había en la barra, y
// sin ella no quedaba cómo borrarlo de un toque.
export function montarFilaDeFiltros({ caja, panel, botones, rotuloDeOrden = null, preparar = null, limpiar = true, buscador = null }) {
  if (!caja || !panel) return { actualizar() {} }
  if (caja.__fila) return caja.__fila
  const hoja = hojaDe(panel)

  caja.innerHTML = botones
    .map((id) => {
      const b = BOTONES_DE_FILTRO[id]
      const icono = id === 'orden' ? `<span class="mc-boton-ico" data-flecha>${FLECHA.desc}</span>` : `<span class="mc-boton-ico">${icons[b.icono]?.(15) || ''}</span>`
      return `<button type="button" class="mc-boton-filtro" data-boton="${id}" aria-haspopup="dialog" aria-expanded="false">${icono}<span class="mc-boton-txt">${escapeHtml(b.texto)}</span><b class="mc-boton-cuenta" hidden></b>${BAJAR}</button>`
    })
    .join('') + (limpiar ? `<button type="button" class="mc-boton-filtro mc-boton-limpiar" data-limpiar hidden><span class="mc-boton-ico">${icons.x(15)}</span><span class="mc-boton-txt">Limpiar</span></button>` : '')

  // `preparar` pinta los grupos que la pantalla mete en la hoja al abrirla
  // (Cartas, Buscar): sin ellos el botón no sabría si tiene algo que enseñar.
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
    const chip = e.target.closest('[data-boton]')
    if (!chip) return
    // En la columna del PC ancho (Cartas, filtros-columna.js) la hoja ya está
    // a la vista: el botón lleva hasta su grupo en vez de abrir otra cosa.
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
