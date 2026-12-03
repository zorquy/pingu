import { showToast } from './toast.js'
import { icons } from './icons.js'
import { deckAttrValue, hydrateDecks } from './cards-block.js'
import { idDeYoutube, hydrateVideos } from './video-youtube.js'
import { openCardPicker } from './card-picker.js'
import {
  sanitizeRichText,
  COLORES_TEXTO,
  COLORES_FONDO,
  anchuraPorcentaje,
  columnasParaCartas,
  COLUMNAS_MAX,
  repartirEnSpoiler,
} from './richtext-format.js'

export { sanitizeRichText }

export function limpiarPegado(html) {
  if (typeof DOMParser === 'undefined') return sanitizeRichText(html)
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html')
  for (const d of [...doc.body.querySelectorAll('div')]) {
    if (d.querySelector('p, ul, ol, h1, h2, h3, h4, blockquote, div, table, figure')) d.replaceWith(...d.childNodes)
  }
  const limpio = new DOMParser().parseFromString(sanitizeRichText(doc.body.innerHTML), 'text/html')
  for (const x of [...limpio.body.querySelectorAll('strong strong, b b, em em, i i, u u, s s')]) x.replaceWith(...x.childNodes)
  return limpio.body.innerHTML
}

const ACCIONES = [
  { cmd: 'formatBlock', arg: 'P', etiqueta: '¶', titulo: 'Párrafo' },
  { cmd: 'formatBlock', arg: 'H2', etiqueta: 'H2', titulo: 'Título' },
  { cmd: 'formatBlock', arg: 'H3', etiqueta: 'H3', titulo: 'Subtítulo' },
  { separador: true },
  { cmd: 'bold', etiqueta: '<b>B</b>', titulo: 'Negrita (Ctrl+B)' },
  { cmd: 'italic', etiqueta: '<i>I</i>', titulo: 'Cursiva (Ctrl+I)' },
  { cmd: 'underline', etiqueta: '<u>U</u>', titulo: 'Subrayado (Ctrl+U)' },
  { cmd: 'strikeThrough', etiqueta: '<s>S</s>', titulo: 'Tachado' },
  { separador: true },
  { color: 'texto', etiqueta: 'A', titulo: 'Color del texto' },
  { color: 'fondo', etiqueta: '▮', titulo: 'Resaltar' },
  { cmd: 'removeFormat', etiqueta: 'Tx', titulo: 'Limpiar formato' },
  { separador: true },
  { cmd: 'insertUnorderedList', etiqueta: '•', titulo: 'Lista' },
  { cmd: 'insertOrderedList', etiqueta: '1.', titulo: 'Lista numerada' },
  { cmd: 'formatBlock', arg: 'BLOCKQUOTE', etiqueta: '❝', titulo: 'Cita' },
  { separador: true },
  { cmd: 'justifyLeft', etiqueta: icons.alignLeft(15), titulo: 'Alinear a la izquierda' },
  { cmd: 'justifyCenter', etiqueta: icons.alignCenter(15), titulo: 'Centrar' },
  { cmd: 'justifyRight', etiqueta: icons.alignRight(15), titulo: 'Alinear a la derecha' },
  { separador: true },
  { enlace: true, etiqueta: icons.link(15), titulo: 'Insertar enlace' },
  { cmd: 'unlink', etiqueta: `${icons.link(15)}<span class="rte-tachadura">✕</span>`, titulo: 'Quitar enlace' },
  { separador: true },
  { spoiler: true, etiqueta: `${icons.eye(15)}<span class="rte-btn-palabra">Spoiler</span>`, titulo: 'Spoiler (texto plegado). También vale escribir [spoiler=Título]…[/spoiler]', clase: 'rte-btn-spoiler' },
]

// Lo que pone en la pestaña del spoiler mientras el autor no lo cambie.
export const SPOILER_RESUMEN = 'Spoiler'

const EMOJIS = [
  '😀', '😄', '😂', '🤣', '😊', '😉', '😍', '😎',
  '🤔', '😅', '🙃', '😇', '😴', '😢', '😭', '😡',
  '🤯', '😱', '🥳', '🤝', '👍', '👎', '👏', '🙏',
  '💪', '👀', '❤️', '💙', '💛', '💔', '🔥', '✨',
  '⭐', '⚡', '💧', '🌱', '🎉', '🏆', '🎯', '🎲',
]

function paletaHtml(tipo) {
  const colores = tipo === 'texto' ? COLORES_TEXTO : COLORES_FONDO
  const muestra = (c) =>
    tipo === 'texto'
      ? `<span class="rte-swatch-letra" style="color:${c.hex}">A</span>`
      : `<span class="rte-swatch-caja" style="background:${c.hex}"></span>`
  return `<div class="rte-paleta hidden" data-paleta="${tipo}">
    ${colores
      .map((c) => `<button type="button" data-color="${c.hex}" data-tipo="${tipo}" title="${c.nombre}">${muestra(c)}</button>`)
      .join('')}
  </div>`
}

function barraBloqueHtml() {
  const b = (accion, etiqueta, titulo) => `<button type="button" data-bloque="${accion}" title="${titulo}">${etiqueta}</button>`
  return `<div class="rte-blockbar hidden" data-blockbar>
    <span class="rte-blockbar-nombre" data-blockbar-nombre>Imagen</span>
    <span class="rte-blockbar-grupo" data-blockbar-ancho>
      <input type="range" min="10" max="100" step="5" value="100" data-bloque-ancho title="Anchura" />
      <span class="rte-blockbar-valor" data-bloque-valor>100%</span>
      ${b('ancho-25', '25%', 'Un cuarto de ancho')}
      ${b('ancho-50', '50%', 'Media anchura')}
      ${b('ancho-100', '100%', 'Ancho completo')}
    </span>
    <!-- Interruptor de "esto es una carta". El editor lo pone solo al
         insertar una imagen vertical, pero hace falta a mano para las
         imágenes de las guías que ya estaban escritas, y para las veces que
         se equivoque (un póster vertical no es una carta). -->
    <span class="rte-blockbar-grupo" data-blockbar-carta>
      ${b('carta', 'Tamaño carta', 'Tratarla como una carta: sale del tamaño de una carta y se junta con las de al lado')}
    </span>
    <span class="rte-blockbar-grupo">
      ${b('al-i', icons.alignLeft(14), 'A la izquierda, con el texto alrededor')}
      ${b('al-c', icons.alignCenter(14), 'Centrada')}
      ${b('al-d', icons.alignRight(14), 'A la derecha, con el texto alrededor')}
    </span>
    <!-- Poner varias imágenes en una FILA. Antes no se podía: una figura
         centrada es un bloque y se queda con la línea entera, así que
         cuatro cartas seguidas eran cuatro líneas aunque las hicieras
         pequeñas. -->
    <span class="rte-blockbar-grupo" data-blockbar-fila>
      ${b('fila-2', 'Fila de 2', 'Poner esta imagen y la siguiente en una fila de 2')}
      ${b('fila-3', '3', 'Esta y las 2 siguientes, en una fila de 3')}
      ${b('fila-4', '4', 'Esta y las 3 siguientes, en una fila de 4')}
      ${b('fila-no', 'Sacar de la fila', 'Deshacer la fila y dejar las imágenes sueltas')}
    </span>
    <span class="rte-blockbar-grupo" data-blockbar-pie>
      ${b('pie', 'Pie de foto', 'Añadir o editar el pie de foto')}
    </span>
    <span class="rte-blockbar-grupo">
      ${b('subir', '↑', 'Mover arriba')}
      ${b('bajar', '↓', 'Mover abajo')}
      ${b('borrar', '✕', 'Quitar')}
    </span>
  </div>`
}

export const CAJAS = [
  { tipo: 'consejo', nombre: 'Consejo' },
  { tipo: 'ojo', nombre: 'Ojo' },
  { tipo: 'dato', nombre: 'Dato' },
]

export function richTextToolbarHtml({ cajas = false } = {}) {
  const botones = ACCIONES.map((a, i) => {
    if (a.separador) return '<span class="rte-sep" aria-hidden="true"></span>'
    if (a.color) {
      return `<span class="rte-color-wrap">
        <button type="button" data-i="${i}" title="${a.titulo}" class="rte-color-btn">${a.etiqueta}</button>
        ${paletaHtml(a.color)}
      </span>`
    }
    return `<button type="button" data-i="${i}" title="${a.titulo}"${a.clase ? ` class="${a.clase}"` : ''}>${a.etiqueta}</button>`
  }).join('')

  return `<div class="rte-tools">
    ${botones}
    <span class="rte-color-wrap">
      <button type="button" data-action="emoji" title="Insertar un emoji">${icons.smile(15)}</button>
      <div class="rte-paleta rte-paleta-emojis hidden" data-paleta="emojis">
        ${EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}
      </div>
    </span>
    ${
      cajas
        ? `<span class="rte-color-wrap">
      <button type="button" data-action="caja" title="Caja: Consejo, Ojo o Dato">${icons.lightbulb(15)} Caja</button>
      <div class="rte-paleta rte-paleta-cajas hidden" data-paleta="cajas">
        ${CAJAS.map((c) => `<button type="button" class="rte-caja rte-caja-${c.tipo}" data-caja="${c.tipo}">${c.nombre}</button>`).join('')}
        <button type="button" class="rte-caja" data-caja="quitar">Quitar</button>
      </div>
    </span>`
        : ''
    }
    <span class="rte-sep" aria-hidden="true"></span>
    <button type="button" data-action="image" title="Insertar imágenes (puedes elegir varias de una vez)">${icons.image(15)} Imagen</button>
    <button type="button" data-action="cards" title="Insertar cartas del catálogo">${icons.layers(15)} Cartas</button>
    <button type="button" data-action="video" title="Insertar un vídeo de YouTube">${icons.gamepad(15)} Vídeo</button>
    <input type="file" accept="image/*" class="rte-image-input" multiple hidden />
  </div>
  ${barraBloqueHtml()}`
}

export function initRichTextEditor({ toolbarEl, surfaceEl, initialHtml, onChange, uploadImage, placeholder }) {
  surfaceEl.__rteSoltar?.()

  surfaceEl.innerHTML = sanitizeRichText(initialHtml)
  surfaceEl.setAttribute('contenteditable', 'true')

  const abrirSpoilers = () => surfaceEl.querySelectorAll('details').forEach((d) => (d.open = true))
  abrirSpoilers()
  vestirSpoilers()
  const impedirPlegado = (e) => {
    if (e.target?.tagName === 'DETAILS' && !e.target.open) e.target.open = true
  }
  surfaceEl.addEventListener('toggle', impedirPlegado, true)

  if (!surfaceEl.firstElementChild && !surfaceEl.textContent.trim()) {
    surfaceEl.innerHTML = '<p><br></p>'
  }

  const ordenSilenciosa = (cmd, arg) => {
    try {
      return document.execCommand(cmd, false, arg)
    } catch {
      return false
    }
  }
  ordenSilenciosa('defaultParagraphSeparator', 'p')
  ordenSilenciosa('enableObjectResizing', false)

  const NECESITAN_CSS = new Set(['justifyLeft', 'justifyCenter', 'justifyRight'])

  const superficieVacia = () => !surfaceEl.textContent.trim() && !surfaceEl.querySelector('img, tcg-deck, yt-video')

  const marcarVacia = () => surfaceEl.classList.toggle('rte-vacia', superficieVacia())
  if (placeholder) surfaceEl.dataset.placeholder = placeholder
  marcarVacia()

  const emit = () => {
    sanearEstructura()
    marcarVacia()
    apuntarHistorial()
    onChange(superficieVacia() ? '' : sanitizeRichText(surfaceEl.innerHTML))
  }

  let historial = [surfaceEl.innerHTML]
  let indiceHist = 0
  let ultimoApunte = 0
  let tecleando = false
  let cimaEsTecleo = false
  let restaurando = false

  const apuntarHistorial = () => {
    if (restaurando) return
    const html = surfaceEl.innerHTML
    if (html === historial[indiceHist]) return
    const ahora = Date.now()
    historial = historial.slice(0, indiceHist + 1)
    if (tecleando && cimaEsTecleo && ahora - ultimoApunte < 700) {
      historial[indiceHist] = html
    } else {
      historial.push(html)
      indiceHist++
      if (historial.length > 100) {
        historial.shift()
        indiceHist--
      }
    }
    cimaEsTecleo = tecleando
    ultimoApunte = ahora
  }

  const restaurarHistorial = (paso) => {
    const destino = indiceHist + paso
    if (destino < 0 || destino >= historial.length) return
    restaurando = true
    indiceHist = destino
    cimaEsTecleo = false
    surfaceEl.innerHTML = historial[destino]
    abrirSpoilers()
    vestirSpoilers()
    surfaceEl.querySelectorAll('img').forEach((i) => imagenesVistas.add(i))
    hydrateDecks(surfaceEl).catch(() => {})
    hydrateVideos(surfaceEl)
    deseleccionar()
    const r = document.createRange()
    r.selectNodeContents(surfaceEl)
    r.collapse(false)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
    restaurando = false
    marcarVacia()
    onChange(superficieVacia() ? '' : sanitizeRichText(surfaceEl.innerHTML))
  }

  surfaceEl.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return
    const tecla = (e.key || '').toLowerCase()
    if (tecla !== 'z' && tecla !== 'y') return
    e.preventDefault()
    restaurarHistorial(tecla === 'y' || e.shiftKey ? 1 : -1)
  })
  surfaceEl.addEventListener('beforeinput', (e) => {
    if (e.inputType === 'historyUndo') {
      e.preventDefault()
      restaurarHistorial(-1)
    } else if (e.inputType === 'historyRedo') {
      e.preventDefault()
      restaurarHistorial(1)
    }
  })

  let ultimoRango = null
  const recordarCursor = () => {
    const sel = document.getSelection()
    if (!sel || sel.rangeCount === 0) return
    const r = sel.getRangeAt(0)
    if (surfaceEl.contains(r.commonAncestorContainer)) ultimoRango = r.cloneRange()
  }
  document.addEventListener('selectionchange', recordarCursor)

  const devolverCursor = () => {
    surfaceEl.focus()
    if (!ultimoRango || !surfaceEl.contains(ultimoRango.commonAncestorContainer)) return false
    const sel = document.getSelection()
    sel.removeAllRanges()
    sel.addRange(ultimoRango)
    return true
  }

  const esContenedorDeBloques = (n) =>
    n === surfaceEl || (n?.tagName === 'DETAILS' && surfaceEl.contains(n))

  const bloqueDelCursor = () => {
    let n = ultimoRango?.commonAncestorContainer
    if (!n || !surfaceEl.contains(n)) return null
    if (n.nodeType === 3) n = n.parentNode
    while (n && n.parentNode && !esContenedorDeBloques(n.parentNode)) n = n.parentNode
    return n && esContenedorDeBloques(n.parentNode) ? n : null
  }

  // ── Barra principal ──
  const cerrarPaletas = () => toolbarEl.querySelectorAll('.rte-paleta').forEach((p) => p.classList.add('hidden'))

  toolbarEl.querySelectorAll('button[data-i]').forEach((btn) => {
    const accion = ACCIONES[Number(btn.dataset.i)]
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      if (accion.color) {
        const paleta = btn.parentElement.querySelector('.rte-paleta')
        const abierta = !paleta.classList.contains('hidden')
        cerrarPaletas()
        paleta.classList.toggle('hidden', abierta)
        return
      }
      cerrarPaletas()
      devolverCursor()
      if (accion.enlace) {
        ponerEnlace()
      } else if (accion.spoiler) {
        ponerSpoiler()
      } else {
        ordenSilenciosa('styleWithCSS', NECESITAN_CSS.has(accion.cmd))
        ordenSilenciosa(accion.cmd, accion.arg)
      }
      emit()
    })
  })

  toolbarEl.querySelectorAll('.rte-paleta button[data-color]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      cerrarPaletas()
      devolverCursor()
      ordenSilenciosa('styleWithCSS', true)
      if (btn.dataset.tipo === 'texto') ordenSilenciosa('foreColor', btn.dataset.color)
      else if (!ordenSilenciosa('hiliteColor', btn.dataset.color)) ordenSilenciosa('backColor', btn.dataset.color)
      emit()
    })
  })

  const btnCaja = toolbarEl.querySelector('[data-action="caja"]')
  if (btnCaja) {
    btnCaja.addEventListener('click', (e) => {
      e.preventDefault()
      const paleta = btnCaja.parentElement.querySelector('.rte-paleta-cajas')
      const abierta = !paleta.classList.contains('hidden')
      cerrarPaletas()
      paleta.classList.toggle('hidden', abierta)
    })
    const citaDelCursor = () => {
      const nodo = window.getSelection()?.anchorNode
      const el = nodo?.nodeType === 1 ? nodo : nodo?.parentElement
      const cita = el?.closest?.('blockquote')
      return cita && surfaceEl.contains(cita) ? cita : null
    }
    toolbarEl.querySelectorAll('[data-caja]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault()
        cerrarPaletas()
        devolverCursor()
        if (btn.dataset.caja === 'quitar') {
          if (citaDelCursor()) ordenSilenciosa('formatBlock', 'P')
        } else {
          if (!citaDelCursor()) ordenSilenciosa('formatBlock', 'BLOCKQUOTE')
          const cita = citaDelCursor()
          if (cita) cita.className = `caja-${btn.dataset.caja}`
        }
        emit()
      })
    })
  }

  const btnEmoji = toolbarEl.querySelector('[data-action="emoji"]')
  if (btnEmoji) {
    btnEmoji.addEventListener('click', (e) => {
      e.preventDefault()
      const paleta = btnEmoji.parentElement.querySelector('.rte-paleta-emojis')
      const abierta = !paleta.classList.contains('hidden')
      cerrarPaletas()
      paleta.classList.toggle('hidden', abierta)
    })
  }
  toolbarEl.querySelectorAll('.rte-paleta button[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      cerrarPaletas()
      devolverCursor()
      if (!ordenSilenciosa('insertText', btn.dataset.emoji)) {
        insertarNodoEnCursor(document.createTextNode(btn.dataset.emoji))
      }
      emit()
    })
  })

  const cerrarAlPincharFuera = (e) => {
    if (!toolbarEl.contains(e.target)) cerrarPaletas()
  }
  document.addEventListener('click', cerrarAlPincharFuera)

  surfaceEl.__rteSoltar = () => {
    document.removeEventListener('selectionchange', recordarCursor)
    document.removeEventListener('click', cerrarAlPincharFuera)
    surfaceEl.removeEventListener('toggle', impedirPlegado, true)
  }

  surfaceEl.addEventListener('click', (e) => {
    const resumen = e.target.closest?.('summary')
    if (resumen && surfaceEl.contains(resumen) && !e.target.closest('.rte-sp-quitar')) e.preventDefault()
  })
  surfaceEl.addEventListener('keydown', (e) => {
    if (e.key !== ' ') return
    const sel = document.getSelection()
    let n = sel?.anchorNode
    if (n && n.nodeType === 3) n = n.parentNode
    const resumen = n?.closest?.('summary')
    if (!resumen || !surfaceEl.contains(resumen)) return
    e.preventDefault()
    ordenSilenciosa('insertText', ' ')
  })

  surfaceEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return
    const sel = document.getSelection()
    let n = sel?.anchorNode
    if (n && n.nodeType === 3) n = n.parentNode
    const resumen = n?.closest?.('summary')
    if (!resumen || !surfaceEl.contains(resumen)) return
    e.preventDefault()
    const det = resumen.parentElement
    let cuerpo = resumen.nextElementSibling
    if (!cuerpo) {
      cuerpo = document.createElement('p')
      cuerpo.innerHTML = '<br>'
      det.appendChild(cuerpo)
    }
    const r = document.createRange()
    r.selectNodeContents(cuerpo)
    r.collapse(true)
    sel.removeAllRanges()
    sel.addRange(r)
  })

  function sanearEstructura() {
    let toco = false
    for (const det of [...surfaceEl.querySelectorAll('details')]) {
      if (det.closest('tcg-deck, yt-video')) continue
      const pestañas = [...det.children].filter((c) => c.tagName === 'SUMMARY')
      if (pestañas.length === 0) {
        det.replaceWith(...det.childNodes)
        toco = true
        continue
      }
      if (det.firstElementChild !== pestañas[0]) {
        det.prepend(pestañas[0])
        toco = true
      }
      // Un details con dos pestañas no es nada: las de más se vuelven párrafos.
      for (const extra of pestañas.slice(1)) {
        extra.querySelector(':scope > .rte-sp-quitar')?.remove()
        const p = document.createElement('p')
        p.append(...extra.childNodes)
        if (!p.textContent.trim() && !p.querySelector('img, tcg-deck, yt-video')) p.innerHTML = '<br>'
        extra.replaceWith(p)
        toco = true
      }
    }
    // Una pestaña huérfana (fuera de un details) tampoco es nada.
    for (const sum of [...surfaceEl.querySelectorAll('summary')]) {
      if (sum.parentElement?.tagName === 'DETAILS' || sum.closest('tcg-deck, yt-video')) continue
      sum.querySelector(':scope > .rte-sp-quitar')?.remove()
      const p = document.createElement('p')
      p.append(...sum.childNodes)
      if (!p.textContent.trim() && !p.querySelector('img, tcg-deck, yt-video')) p.innerHTML = '<br>'
      sum.replaceWith(p)
      toco = true
    }
    // Una fila sin figuras es un hueco; con una sola, un hueco al lado.
    for (const fila of [...surfaceEl.querySelectorAll('.rt-fila')]) {
      if (fila.closest('tcg-deck, yt-video')) continue
      const figs = fila.querySelectorAll(':scope > figure')
      if (figs.length === 0) {
        fila.remove()
        toco = true
      } else if (figs.length === 1) {
        figs[0].classList.add('rt-fig', 'rt-fig-c')
        fila.replaceWith(...fila.childNodes)
        toco = true
      }
    }
    for (const fig of [...surfaceEl.querySelectorAll('figure')]) {
      if (fig.closest('tcg-deck, yt-video')) continue
      if (fig.querySelector('img, tcg-deck, yt-video')) continue
      const p = document.createElement('p')
      const texto = fig.textContent.trim()
      if (texto) p.textContent = texto
      else p.innerHTML = '<br>'
      const sel = document.getSelection()
      const teniaElCursor = sel?.rangeCount ? fig.contains(sel.getRangeAt(0).startContainer) : false
      fig.replaceWith(p)
      if (teniaElCursor) ponerCursorAlFinalDe(p)
      toco = true
    }
    if (!surfaceEl.firstElementChild && !surfaceEl.textContent.trim()) {
      surfaceEl.innerHTML = '<p><br></p>'
      toco = true
    }
    const ultimo = surfaceEl.lastElementChild
    if (ultimo && esBloqueOpaco(ultimo)) {
      const p = document.createElement('p')
      p.innerHTML = '<br>'
      surfaceEl.appendChild(p)
      toco = true
    }
    vestirPiezas()
    if (toco) vestirSpoilers()
    return toco
  }

  const esBloqueOpaco = (el) =>
    !!el && (el.classList?.contains('rt-fila') || /^(FIGURE|TCG-DECK|YT-VIDEO|HR)$/.test(el.tagName))

  function vestirPiezas() {
    for (const pieza of surfaceEl.querySelectorAll('figure, .rt-fila')) {
      if (pieza.closest('tcg-deck, yt-video')) continue
      if (pieza.getAttribute('contenteditable') !== 'false') pieza.setAttribute('contenteditable', 'false')
    }
    for (const pie of surfaceEl.querySelectorAll('figure > figcaption')) {
      if (pie.getAttribute('contenteditable') !== 'true') pie.setAttribute('contenteditable', 'true')
    }
  }

  const imagenDeLaPieza = (pieza, cual = 'primera') => {
    if (!pieza) return null
    if (pieza.tagName === 'TCG-DECK') return pieza
    const imgs = [...pieza.querySelectorAll('img')]
    if (imgs.length === 0) return null
    return cual === 'ultima' ? imgs[imgs.length - 1] : imgs[0]
  }

  const encogerColumnas = (fila) => {
    if (!fila) return
    const figs = fila.querySelectorAll(':scope > figure').length
    const cols = parseInt(fila.getAttribute('data-cols'), 10) || figs
    if (figs >= 2 && cols > figs) fila.setAttribute('data-cols', String(figs))
  }

  const bloqueDe = (nodo) => {
    let n = nodo
    if (n.nodeType === 3) n = n.parentNode
    if (!n || esContenedorDeBloques(n)) return null
    while (n.parentNode && !esContenedorDeBloques(n.parentNode)) n = n.parentNode
    return esContenedorDeBloques(n.parentNode) ? n : null
  }

  const trozoVacio = (q) => q.toString() === '' && !q.cloneContents().querySelector('img, tcg-deck, yt-video, figure')
  const alPrincipioDe = (el, r) => {
    const q = document.createRange()
    q.selectNodeContents(el)
    q.setEnd(r.startContainer, r.startOffset)
    return trozoVacio(q)
  }
  const alFinalDe = (el, r) => {
    const q = document.createRange()
    q.selectNodeContents(el)
    q.setStart(r.startContainer, r.startOffset)
    return trozoVacio(q)
  }

  const ponerCursorAlFinalDe = (el) => {
    if (!el) return
    const r = document.createRange()
    const aspa = el.tagName === 'SUMMARY' ? el.querySelector(':scope > .rte-sp-quitar') : null
    if (aspa) r.setEnd(el, [...el.childNodes].indexOf(aspa))
    else {
      r.selectNodeContents(el)
    }
    r.collapse(false)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
    ultimoRango = r.cloneRange()
  }

  function borrarSeleccionAMano() {
    const sel = document.getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false
    const r = sel.getRangeAt(0)
    if (!surfaceEl.contains(r.commonAncestorContainer)) return false
    const piezas = [...surfaceEl.querySelectorAll('.rt-fila, figure, tcg-deck, yt-video')]
    if (!piezas.some((pieza) => r.intersectsNode(pieza))) return false
    r.deleteContents()
    r.collapse(true)
    sel.removeAllRanges()
    sel.addRange(r)
    sanearEstructura()
    if (!surfaceEl.contains(document.getSelection()?.anchorNode || null)) {
      ponerCursorEn(surfaceEl.querySelector('p') || surfaceEl.firstElementChild)
    }
    return true
  }

  surfaceEl.addEventListener('beforeinput', (e) => {
    if (!e.inputType?.startsWith('insert')) return
    borrarSeleccionAMano()
  })

  surfaceEl.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'a' || e.key === 'A')) {
      const s = document.getSelection()
      if (!s) return
      let donde = s.anchorNode
      if (donde?.nodeType === 3) donde = donde.parentNode
      if (donde?.closest?.('figcaption')) return
      e.preventDefault()
      const todo = document.createRange()
      todo.selectNodeContents(surfaceEl)
      s.removeAllRanges()
      s.addRange(todo)
      return
    }
    if (e.key !== 'Enter' && e.key !== 'Backspace' && e.key !== 'Delete') return
    if (e.isComposing || e.defaultPrevented) return
    const sel = document.getSelection()
    if (!sel || sel.rangeCount === 0) return
    if (!sel.isCollapsed && (e.key === 'Backspace' || e.key === 'Delete') && borrarSeleccionAMano()) {
      e.preventDefault()
      emit()
      return
    }
    if (!sel.isCollapsed && e.key !== 'Enter') return
    const r = sel.getRangeAt(0)
    if (!surfaceEl.contains(r.startContainer)) return

    let n = r.startContainer
    if (n.nodeType === 3) n = n.parentNode
    const sobreContenedor = esContenedorDeBloques(n) ? n : null
    const bloque = sobreContenedor ? null : bloqueDe(n)
    if (!sobreContenedor && !bloque) return
    const padre = bloque?.parentNode

    if (e.key === 'Enter') {
      if (e.ctrlKey || e.metaKey) return
      if (e.shiftKey && !sobreContenedor) return
      if (n.closest?.('summary')) return

      if (sobreContenedor || esBloqueOpaco(bloque)) {
        e.preventDefault()
        if (!sel.isCollapsed) r.deleteContents()
        const p = document.createElement('p')
        p.innerHTML = '<br>'
        if (bloque) {
          bloque.after(p)
        } else if (r.startContainer === sobreContenedor) {
          const hijos = sobreContenedor.childNodes
          let antes = hijos[Math.min(r.startOffset, hijos.length) - 1] || null
          if (sobreContenedor.tagName === 'DETAILS' && !antes) antes = sobreContenedor.firstElementChild
          if (antes) antes.after(p)
          else sobreContenedor.appendChild(p)
        } else if (r.startContainer.nodeType === 3 && r.startContainer.parentNode === sobreContenedor) {
          r.startContainer.after(p)
        } else {
          sobreContenedor.appendChild(p)
        }
        ponerCursorEn(p)
        emit()
        return
      }

      if (
        padre?.tagName === 'DETAILS' &&
        esParrafoVacio(bloque) &&
        !bloque.nextElementSibling &&
        bloque.previousElementSibling?.tagName !== 'SUMMARY'
      ) {
        e.preventDefault()
        padre.after(bloque)
        ponerCursorEn(bloque)
        emit()
        return
      }
      return
    }

    if (e.key === 'Backspace') {
      if (!bloque || !alPrincipioDe(bloque, r)) return
      // Al principio de la pestaña: no fundirla con lo de fuera.
      if (bloque.tagName === 'SUMMARY') {
        e.preventDefault()
        ponerCursorAlFinalDe(padre.previousElementSibling)
        return
      }
      if (padre?.tagName === 'DETAILS' && bloque.previousElementSibling?.tagName === 'SUMMARY') {
        e.preventDefault()
        const pestaña = bloque.previousElementSibling
        if (esParrafoVacio(bloque) && bloque.nextElementSibling) {
          bloque.remove()
          emit()
        }
        ponerCursorAlFinalDe(pestaña)
        return
      }
      const previo = bloque.previousElementSibling
      if (esBloqueOpaco(previo)) {
        e.preventDefault()
        const yaElegida = seleccionado && previo.contains(contenedor(seleccionado))
        if (yaElegida) {
          previo.remove()
          deseleccionar()
          emit()
          return
        }
        if (esParrafoVacio(bloque) && (bloque.nextElementSibling || bloque.previousElementSibling)) {
          bloque.remove()
          emit()
        }
        seleccionar(imagenDeLaPieza(previo, 'ultima') || previo)
        return
      }
      if (previo?.tagName === 'DETAILS') {
        e.preventDefault()
        if (esParrafoVacio(bloque) && bloque.nextElementSibling) {
          bloque.remove()
          emit()
        }
        const cuerpo = [...previo.children].filter((c) => c.tagName !== 'SUMMARY')
        ponerCursorAlFinalDe(cuerpo[cuerpo.length - 1] || previo.firstElementChild)
        return
      }
      return
    }

    // Supr: el espejo exacto del Backspace.
    if (!bloque || !alFinalDe(bloque, r)) return
    if (bloque.tagName === 'SUMMARY') {
      e.preventDefault()
      let cuerpo = bloque.nextElementSibling
      if (!cuerpo) {
        cuerpo = document.createElement('p')
        cuerpo.innerHTML = '<br>'
        padre.appendChild(cuerpo)
      }
      ponerCursorEn(cuerpo)
      return
    }
    if (padre?.tagName === 'DETAILS' && !bloque.nextElementSibling) {
      e.preventDefault()
      const fuera = padre.nextElementSibling
      if (fuera?.tagName === 'DETAILS') ponerCursorEn(fuera.querySelector(':scope > summary') || fuera)
      else if (fuera) ponerCursorEn(fuera)
      return
    }
    const siguiente = bloque.nextElementSibling
    if (esBloqueOpaco(siguiente)) {
      e.preventDefault()
      const yaElegida = seleccionado && siguiente.contains(contenedor(seleccionado))
      if (yaElegida) {
        siguiente.remove()
        deseleccionar()
        emit()
        return
      }
      seleccionar(imagenDeLaPieza(siguiente) || siguiente)
      return
    }
    if (siguiente?.tagName === 'DETAILS') {
      e.preventDefault()
      ponerCursorEn(siguiente.querySelector(':scope > summary') || siguiente)
    }
  })

  function ponerEnlace() {
    const sel = document.getSelection()
    const texto = sel && !sel.isCollapsed ? sel.toString().trim() : ''
    const sugerencia = /^https?:\/\//i.test(texto) ? texto : 'https://'
    const url = window.prompt('URL del enlace', sugerencia)
    if (!url || !/^https?:\/\//i.test(url)) return

    if (texto) {
      ordenSilenciosa('createLink', url)
      return
    }

    if (!sel || sel.rangeCount === 0) return
    const nodo = document.createTextNode(url)
    sel.getRangeAt(0).insertNode(nodo)
    const r = document.createRange()
    r.selectNode(nodo)
    sel.removeAllRanges()
    sel.addRange(r)
    ordenSilenciosa('createLink', url)
    sel.collapseToEnd()
  }

  function ponerSpoiler() {
    const sel = document.getSelection()
    const r = sel && sel.rangeCount ? sel.getRangeAt(0) : null
    const dentro = r && !sel.isCollapsed && surfaceEl.contains(r.commonAncestorContainer) ? r.extractContents() : null

    const det = document.createElement('details')
    det.open = true
    const sum = document.createElement('summary')
    sum.textContent = SPOILER_RESUMEN
    det.appendChild(sum)

    const envuelve = Boolean(dentro && (dentro.textContent.trim() || dentro.querySelector('img, tcg-deck, yt-video, hr')))
    if (envuelve) repartirEnSpoiler(det, dentro.childNodes)
    // Donde seguir escribiendo dentro: detrás de una pieza no se puede.
    let cuerpo = det.lastElementChild
    if (cuerpo === sum || esBloqueOpaco(cuerpo)) {
      cuerpo = document.createElement('p')
      cuerpo.innerHTML = '<br>'
      det.appendChild(cuerpo)
    }

    const bloque = bloqueDelCursor()
    let cola = null
    const particionable = bloque && /^(P|H2|H3)$/.test(bloque.tagName)
    if (particionable && r && bloque.contains(r.startContainer)) {
      const resto = document.createRange()
      resto.selectNodeContents(bloque)
      resto.setStart(r.startContainer, r.startOffset)
      const trozo = resto.extractContents()
      if (trozo.textContent.trim() || trozo.querySelector('img, tcg-deck, yt-video')) {
        cola = document.createElement(bloque.tagName.toLowerCase())
        cola.appendChild(trozo)
      }
    }

    if (bloque) bloque.after(det)
    else surfaceEl.appendChild(det)
    if (cola) det.after(cola)
    if (particionable && !bloque.textContent.trim() && !bloque.querySelector('img, tcg-deck, yt-video')) {
      bloque.remove()
    }

    if (!cola && !esParrafoVacio(det.nextElementSibling)) {
      const p = document.createElement('p')
      p.innerHTML = '<br>'
      det.after(p)
    }

    vestirSpoilers()
    if (envuelve) ponerCursorEn(cuerpo)
    else {
      const t = sum.firstChild
      const r2 = document.createRange()
      if (t && t.nodeType === 3) {
        r2.setStart(t, 0)
        r2.setEnd(t, t.data.length)
      } else r2.selectNodeContents(sum)
      const s2 = document.getSelection()
      s2.removeAllRanges()
      s2.addRange(r2)
    }
  }

  function vestirSpoilers() {
    surfaceEl.querySelectorAll('details > summary').forEach((sum) => {
      if (sum.querySelector('.rte-sp-quitar')) return
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'rte-sp-quitar'
      btn.setAttribute('contenteditable', 'false')
      btn.title = 'Borrar el spoiler y su contenido (Ctrl+Z lo recupera)'
      btn.setAttribute('aria-label', 'Borrar el spoiler')
      sum.appendChild(btn)
    })
  }

  surfaceEl.addEventListener('click', (e) => {
    const btn = e.target.closest?.('.rte-sp-quitar')
    if (!btn || !surfaceEl.contains(btn)) return
    e.preventDefault()
    const det = btn.closest('details')
    if (!det) return
    const vecino = det.nextElementSibling || det.previousElementSibling
    det.remove()
    surfaceEl.focus()
    if (vecino) ponerCursorEn(vecino)
    emit()
    if (!vecino) ponerCursorEn(surfaceEl.firstElementChild)
  })

  const fileInput = toolbarEl.querySelector('.rte-image-input')
  toolbarEl.querySelector('[data-action="image"]').addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', () => {
    const ficheros = [...fileInput.files]
    fileInput.value = ''
    subirYColocar(ficheros)
  })

  async function subirYColocar(ficheros) {
    if (ficheros.length === 0 || !uploadImage) return
    const fallos = []
    for (const file of ficheros) {
      try {
        await insertarImagen(await uploadImage(file))
      } catch (err) {
        fallos.push(err.message)
      }
    }
    if (fallos.length === 1) showToast('No se pudo subir la imagen: ' + fallos[0])
    else if (fallos.length > 1) showToast(`No se pudieron subir ${fallos.length} imágenes: ${fallos[0]}`)
  }

  surfaceEl.addEventListener('paste', (e) => {
    const ficheros = [...(e.clipboardData?.files || [])].filter((f) => (f.type || '').startsWith('image/'))
    if (ficheros.length > 0 && uploadImage) {
      e.preventDefault()
      subirYColocar(ficheros)
      return
    }
    const html = e.clipboardData?.getData('text/html')
    if (html) {
      e.preventDefault()
      const limpio = limpiarPegado(html)
      if (!ordenSilenciosa('insertHTML', limpio)) ordenSilenciosa('insertText', e.clipboardData.getData('text/plain'))
    }
    setTimeout(() => {
      repasarImagenesNuevas()
      vestirSpoilers()
    }, 0)
  })

  surfaceEl.addEventListener('drop', (e) => {
    const ficheros = [...(e.dataTransfer?.files || [])].filter((f) => (f.type || '').startsWith('image/'))
    if (ficheros.length === 0 || !uploadImage) return
    e.preventDefault()
    subirYColocar(ficheros)
  })

  const esFormaDeCarta = (m) => !!m && m.h >= m.w * 1.15 && m.h >= 200

  const CARTAS_POR_FILA_MAX = 8

  function medida(img) {
    if (img.complete && img.naturalWidth) return Promise.resolve({ w: img.naturalWidth, h: img.naturalHeight })
    return new Promise((resolve) => {
      let hecho = false
      const acabar = () => {
        if (hecho) return
        hecho = true
        resolve(img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null)
      }
      img.addEventListener('load', acabar, { once: true })
      img.addEventListener('error', acabar, { once: true })
      setTimeout(acabar, 4000)
    })
  }

  const esParrafoVacio = (el) =>
    !!el && el.tagName === 'P' && !el.textContent.trim() && !el.querySelector('img, tcg-deck, yt-video')

  const esFiguraDeCarta = (el) => !!el && el.tagName === 'FIGURE' && el.classList.contains('rt-fig-carta')

  function imagenesDeBloque(el) {
    if (!el || el.tagName !== 'P' || el.textContent.trim()) return []
    if (el.querySelector('tcg-deck, yt-video, figure')) return []
    return [...el.querySelectorAll('img')]
  }

  function desmontarParrafoDeImagenes(p) {
    const imgs = imagenesDeBloque(p)
    if (imgs.length === 0) return []
    const figuras = imgs.map((img) => {
      const fig = document.createElement('figure')
      fig.className = 'rt-fig rt-fig-c'
      if (esFormaDeCarta({ w: img.naturalWidth, h: img.naturalHeight })) fig.classList.add('rt-fig-carta')
      fig.appendChild(img)
      return fig
    })
    p.replaceWith(...figuras)
    return figuras
  }

  function filaDeCartasAbierta(el) {
    if (!el || !el.classList?.contains('rt-fila')) return null
    const figuras = [...el.querySelectorAll(':scope > figure')]
    if (figuras.length === 0 || figuras.length >= CARTAS_POR_FILA_MAX) return null
    return esFiguraDeCarta(figuras[figuras.length - 1]) ? el : null
  }

  function insertarNodoEnCursor(nodo) {
    devolverCursor()
    const sel = document.getSelection()
    const r = sel?.rangeCount ? sel.getRangeAt(0) : null
    if (!r || !surfaceEl.contains(r.commonAncestorContainer)) {
      surfaceEl.appendChild(nodo)
      return
    }
    r.deleteContents()
    r.insertNode(nodo)
    r.setStartAfter(nodo)
    r.collapse(true)
    sel.removeAllRanges()
    sel.addRange(r)
    ultimoRango = r.cloneRange()
  }

  function ponerCursorEn(el) {
    if (!el) return
    const r = document.createRange()
    r.selectNodeContents(el)
    r.collapse(true)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(r)
    ultimoRango = r.cloneRange()
  }

  async function insertarImagen(url) {
    const img = document.createElement('img')
    img.alt = ''
    img.src = url
    insertarNodoEnCursor(img)
    imagenesVistas.add(img)
    emit()
    const m = await medida(img)
    // Puede haberla borrado mientras cargaba.
    if (!img.isConnected || !surfaceEl.contains(img)) return
    if (esFormaDeCarta(m)) convertirEnCarta(img)
    emit()
  }

  function hacerCarta(img) {
    const fig = asegurarFigura(img)
    fig.classList.add('rt-fig-carta')
    fig.style.removeProperty('width')
    agruparConLaAnterior(fig)
    return fig
  }

  function convertirEnCarta(img) {
    const fig = hacerCarta(img)
    const caja = fig.closest('.rt-fila') || fig
    if (!esParrafoVacio(caja.nextElementSibling)) {
      const p = document.createElement('p')
      p.innerHTML = '<br>'
      caja.after(p)
    }
    ponerCursorEn(caja.nextElementSibling)
    seleccionar(img)
  }

  const imagenesVistas = new WeakSet()
  surfaceEl.querySelectorAll('img').forEach((img) => imagenesVistas.add(img))

  let repasando = false
  async function repasarImagenesNuevas() {
    if (repasando) return
    repasando = true
    let algo = false
    try {
      const nuevas = [...surfaceEl.querySelectorAll('img')].filter((img) => {
        if (imagenesVistas.has(img)) return false
        imagenesVistas.add(img)
        return !img.closest('tcg-deck, yt-video, figure')
      })
      for (const img of nuevas) {
        const m = await medida(img)
        if (!img.isConnected || !surfaceEl.contains(img)) continue
        if (!esFormaDeCarta(m)) continue
        hacerCarta(img)
        algo = true
      }
    } finally {
      repasando = false
    }
    if (algo) emit()
  }

  function agruparConLaAnterior(fig) {
    let anterior = fig.previousElementSibling
    while (esParrafoVacio(anterior)) anterior = anterior.previousElementSibling
    if (!anterior) return

    const fila = filaDeCartasAbierta(anterior)
    if (fila) {
      fila.appendChild(fig)
      recolocarColumnas(fila)
      return
    }
    if (!esFiguraDeCarta(anterior)) return

    const nueva = document.createElement('div')
    nueva.className = 'rt-fila'
    anterior.before(nueva)
    nueva.appendChild(anterior)
    nueva.appendChild(fig)
    recolocarColumnas(nueva)
  }

  const columnasAMano = new WeakSet()

  function recolocarColumnas(fila) {
    if (columnasAMano.has(fila)) return
    const cuantas = fila.querySelectorAll(':scope > figure').length
    fila.setAttribute('data-cols', String(Math.min(COLUMNAS_MAX, columnasParaCartas(cuantas))))
  }

  const btnVideo = toolbarEl.querySelector('[data-action="video"]')
  if (btnVideo) {
    btnVideo.addEventListener('click', () => {
      const donde = bloqueDelCursor()
      const pegado = window.prompt('Pega el enlace del vídeo de YouTube:')
      if (pegado === null) return
      const id = idDeYoutube(pegado)
      if (!id) {
        showToast('Ese enlace no parece de YouTube. Copia la dirección del vídeo y vuelve a intentarlo.')
        return
      }
      const bloque = document.createElement('yt-video')
      bloque.setAttribute('data-yt', id)
      bloque.setAttribute('contenteditable', 'false')
      if (donde) donde.after(bloque)
      else surfaceEl.appendChild(bloque)

      const p = document.createElement('p')
      p.innerHTML = '<br>'
      bloque.after(p)
      hydrateVideos(surfaceEl)
      emit()
    })
  }

  const btnCartas = toolbarEl.querySelector('[data-action="cards"]')
  if (btnCartas) {
    btnCartas.addEventListener('click', async () => {
      const donde = bloqueDelCursor()
      const ids = await openCardPicker()
      if (!ids || ids.length === 0) return
      const bloque = document.createElement('tcg-deck')
      bloque.setAttribute('data-cards', deckAttrValue(ids))
      bloque.setAttribute('contenteditable', 'false')

      if (donde) donde.after(bloque)
      else surfaceEl.appendChild(bloque)

      const p = document.createElement('p')
      p.innerHTML = '<br>'
      bloque.after(p)

      await hydrateDecks(surfaceEl)
      hydrateVideos(surfaceEl)
      seleccionar(bloque)
      emit()
    })
  }

  // ── Barra del bloque seleccionado (imagen o lista de cartas) ──
  const barra = toolbarEl.querySelector('[data-blockbar]')
  const nombreBarra = toolbarEl.querySelector('[data-blockbar-nombre]')
  const grupoPie = toolbarEl.querySelector('[data-blockbar-pie]')
  const grupoFila = toolbarEl.querySelector('[data-blockbar-fila]')
  const grupoAncho = toolbarEl.querySelector('[data-blockbar-ancho]')
  const grupoCarta = toolbarEl.querySelector('[data-blockbar-carta]')
  const btnCarta = toolbarEl.querySelector('[data-bloque="carta"]')
  const btnSubir = toolbarEl.querySelector('[data-bloque="subir"]')
  const btnBajar = toolbarEl.querySelector('[data-bloque="bajar"]')
  const rango = toolbarEl.querySelector('[data-bloque-ancho]')
  const valorRango = toolbarEl.querySelector('[data-bloque-valor]')
  let seleccionado = null

  const deseleccionar = () => {
    surfaceEl.querySelectorAll('.rt-sel').forEach((el) => el.classList.remove('rt-sel'))
    seleccionado = null
    barra?.classList.add('hidden')
  }

  function seleccionar(el) {
    deseleccionar()
    if (!el) return
    seleccionado = el
    el.classList.add('rt-sel')
    const esCartas = el.tagName === 'TCG-DECK'
    const fila = contenedor(el).closest?.('.rt-fila')
    const esCarta = !esCartas && contenedor(el).classList?.contains('rt-fig-carta')
    const que = esCartas ? 'Cartas' : esCarta ? 'Carta' : 'Imagen'
    nombreBarra.textContent = fila && !esCartas ? `${que} (en fila de ${fila.getAttribute('data-cols')})` : que
    const enFila = !!fila && !esCartas
    if (btnSubir) {
      btnSubir.textContent = enFila ? '←' : '↑'
      btnSubir.title = enFila ? 'Mover una posición antes en la fila (en el borde, sacarla de la fila)' : 'Mover arriba'
    }
    if (btnBajar) {
      btnBajar.textContent = enFila ? '→' : '↓'
      btnBajar.title = enFila ? 'Mover una posición después en la fila (en el borde, sacarla de la fila)' : 'Mover abajo'
    }
    grupoPie.classList.toggle('hidden', esCartas)
    grupoFila?.classList.toggle('hidden', esCartas)
    grupoCarta?.classList.toggle('hidden', esCartas)
    btnCarta?.setAttribute('aria-pressed', String(!!esCarta))
    grupoAncho?.classList.toggle('hidden', !!fila)
    const ancho = anchuraPorcentaje(contenedor(el).style.width) || 100
    rango.value = String(ancho)
    valorRango.textContent = `${ancho}%`
    barra.classList.remove('hidden')
  }

  function contenedor(el) {
    if (el.tagName === 'TCG-DECK') return el
    return el.closest('figure') || el
  }

  function asegurarFigura(el) {
    if (el.tagName === 'TCG-DECK') return el
    const yaEsta = el.closest('figure')
    if (yaEsta) return yaEsta

    if (el.tagName === 'IMG' && imagenesDeBloque(bloqueDe(el)).length > 1) {
      desmontarParrafoDeImagenes(bloqueDe(el))
      seleccionado = el
      return el.closest('figure')
    }

    const fig = document.createElement('figure')
    fig.className = 'rt-fig rt-fig-c'
    let bloque = el
    while (bloque.parentNode && !esContenedorDeBloques(bloque.parentNode)) bloque = bloque.parentNode
    if (esContenedorDeBloques(bloque.parentNode) && bloque !== el) {
      bloque.after(fig)
      fig.appendChild(el)
      if (bloque.tagName !== 'SUMMARY' && !bloque.textContent.trim() && !bloque.querySelector('img, tcg-deck, yt-video')) bloque.remove()
    } else {
      el.replaceWith(fig)
      fig.appendChild(el)
    }
    seleccionado = el
    return fig
  }

  function figuraDeImagen(img) {
    if (img.tagName !== 'IMG') return asegurarFigura(img)
    const esCarta = esFormaDeCarta({ w: img.naturalWidth, h: img.naturalHeight })
    const fig = asegurarFigura(img)
    if (esCarta) {
      fig.classList.add('rt-fig-carta')
      fig.style.removeProperty('width')
    }
    return fig
  }

  function candidatasParaFila(n) {
    const lista = []
    const fig = seleccionado.closest?.('figure')
    const bloque = fig || bloqueDe(seleccionado)
    if (!bloque) return lista

    if (fig) lista.push(fig)
    else {
      const hermanas = imagenesDeBloque(bloque)
      const desde = hermanas.indexOf(seleccionado)
      if (desde < 0) lista.push(seleccionado)
      else for (const img of hermanas.slice(desde)) if (lista.length < n) lista.push(img)
    }

    let sig = bloque.nextElementSibling
    while (lista.length < n && sig) {
      if (esParrafoVacio(sig)) {
        sig = sig.nextElementSibling
        continue
      }
      if (sig.tagName === 'FIGURE') {
        lista.push(sig)
        sig = sig.nextElementSibling
        continue
      }
      const imgs = imagenesDeBloque(sig)
      if (imgs.length === 0) break
      for (const img of imgs) if (lista.length < n) lista.push(img)
      sig = sig.nextElementSibling
    }
    return lista
  }

  function ponerEnFila(n) {
    if (!seleccionado) return

    const filaExistente = contenedor(seleccionado).closest('.rt-fila')
    if (filaExistente) {
      filaExistente.setAttribute('data-cols', String(n))
      columnasAMano.add(filaExistente)
      return emit()
    }

    const elegidas = candidatasParaFila(n)
    if (elegidas.length < 2) {
      showToast('Para hacer una fila hace falta otra imagen justo detrás, sin texto en medio.')
      return
    }

    const parrafos = new Set(elegidas.filter((e) => e.tagName === 'IMG').map((img) => bloqueDe(img)))
    parrafos.forEach(desmontarParrafoDeImagenes)
    const figuras = elegidas.map((e) => (e.tagName === 'FIGURE' ? e : e.closest('figure') || figuraDeImagen(e)))

    const fila = document.createElement('div')
    fila.className = 'rt-fila'
    fila.setAttribute('data-cols', String(Math.max(2, figuras.length)))
    columnasAMano.add(fila)
    figuras[0].before(fila)
    figuras.forEach((f) => {
      f.style.removeProperty('width')
      f.classList.remove('rt-fig-i', 'rt-fig-d')
      fila.appendChild(f)
    })

    if (!esParrafoVacio(fila.nextElementSibling)) {
      const p = document.createElement('p')
      p.innerHTML = '<br>'
      fila.after(p)
    }
    ponerCursorEn(fila.nextElementSibling)
    seleccionar(seleccionado)
    emit()
  }

  function sacarUnaDeLaFila(fig) {
    const fila = fig.closest('.rt-fila')
    if (!fila) return
    fig.classList.add('rt-fig', 'rt-fig-c')
    fila.after(fig)
    const quedan = [...fila.querySelectorAll(':scope > figure')]
    if (quedan.length >= 2) {
      recolocarColumnas(fila)
      return
    }
    quedan.forEach((f) => f.classList.add('rt-fig', 'rt-fig-c'))
    fila.replaceWith(...fila.childNodes)
  }

  function sacarDeLaFila() {
    if (!seleccionado) return
    const fila = contenedor(seleccionado).closest('.rt-fila')
    if (!fila) return
    const figuras = [...fila.children]
    figuras.forEach((f) => {
      if (f.tagName === 'FIGURE') f.classList.add('rt-fig', 'rt-fig-c')
    })
    fila.replaceWith(...figuras)
    seleccionar(seleccionado)
    emit()
  }

  const aplicarAncho = (n) => {
    if (!seleccionado) return
    const caja = asegurarFigura(seleccionado)
    caja.style.width = `${n}%`
    if (caja.tagName === 'FIGURE' && !caja.classList.contains('rt-fig')) caja.classList.add('rt-fig')
    rango.value = String(n)
    valorRango.textContent = `${n}%`
    emit()
  }

  rango?.addEventListener('input', () => {
    valorRango.textContent = `${rango.value}%`
    if (!seleccionado) return
    const caja = asegurarFigura(seleccionado)
    caja.style.width = `${rango.value}%`
  })
  rango?.addEventListener('change', () => aplicarAncho(Number(rango.value)))

  barra?.querySelectorAll('button[data-bloque]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault()
      if (!seleccionado) return
      const accion = btn.dataset.bloque

      if (accion.startsWith('ancho-')) return aplicarAncho(Number(accion.slice(6)))

      if (accion.startsWith('al-')) {
        const caja = asegurarFigura(seleccionado)
        caja.classList.remove('rt-fig-i', 'rt-fig-c', 'rt-fig-d')
        caja.classList.add(`rt-fig-${accion.slice(3)}`)
        if (caja.tagName === 'FIGURE') caja.classList.add('rt-fig')
        return emit()
      }

      if (accion === 'fila-no') return sacarDeLaFila()
      if (accion.startsWith('fila-')) return ponerEnFila(Number(accion.slice(5)))

      if (accion === 'carta') {
        const yaEra = asegurarFigura(seleccionado).classList.contains('rt-fig-carta')
        if (yaEra) {
          const fig = asegurarFigura(seleccionado)
          fig.classList.remove('rt-fig-carta')
          sacarUnaDeLaFila(fig)
        } else {
          hacerCarta(seleccionado)
        }
        seleccionar(seleccionado)
        return emit()
      }

      if (accion === 'pie') {
        const fig = asegurarFigura(seleccionado)
        let pie = fig.querySelector('figcaption')
        if (!pie) {
          pie = document.createElement('figcaption')
          pie.textContent = 'Pie de foto'
          pie.setAttribute('contenteditable', 'true')
          fig.appendChild(pie)
        }
        pie.focus()
        const r = document.createRange()
        r.selectNodeContents(pie)
        const sel = document.getSelection()
        sel.removeAllRanges()
        sel.addRange(r)
        return emit()
      }

      const caja = contenedor(seleccionado)

      const filaDeLaCaja = caja.tagName === 'FIGURE' ? caja.parentElement?.closest?.('.rt-fila') : null
      if (filaDeLaCaja && (accion === 'subir' || accion === 'bajar')) {
        const hermanas = [...filaDeLaCaja.querySelectorAll(':scope > figure')]
        const i = hermanas.indexOf(caja)
        const alPrincipio = accion === 'subir' && i <= 0
        const alFinal = accion === 'bajar' && i >= hermanas.length - 1
        if (alPrincipio || alFinal) {
          caja.classList.add('rt-fig', 'rt-fig-c')
          if (alPrincipio) filaDeLaCaja.before(caja)
          else filaDeLaCaja.after(caja)
          encogerColumnas(filaDeLaCaja)
        } else if (accion === 'subir') {
          hermanas[i - 1].before(caja)
        } else {
          hermanas[i + 1].after(caja)
        }
        seleccionar(seleccionado)
        return emit()
      }

      let bloque = caja
      while (bloque.parentNode && !esContenedorDeBloques(bloque.parentNode)) bloque = bloque.parentNode
      const spoilerPadre = bloque.parentNode?.tagName === 'DETAILS' ? bloque.parentNode : null

      if (accion === 'subir') {
        const previo = bloque.previousElementSibling
        if (spoilerPadre && (!previo || previo.tagName === 'SUMMARY')) spoilerPadre.before(bloque)
        else if (previo) previo.before(bloque)
        return emit()
      }
      if (accion === 'bajar') {
        const siguiente = bloque.nextElementSibling
        if (spoilerPadre && !siguiente) spoilerPadre.after(bloque)
        else if (siguiente) siguiente.after(bloque)
        return emit()
      }
      if (accion === 'borrar') {
        const suFila = caja.parentElement?.closest?.('.rt-fila')
        caja.remove()
        encogerColumnas(suFila)
        deseleccionar()
        return emit()
      }
    })
  })

  function cursorJuntoA(pieza, arriba, crear = true) {
    surfaceEl.focus()
    const vecino = arriba ? pieza.previousElementSibling : pieza.nextElementSibling
    if (vecino && !esBloqueOpaco(vecino)) {
      return arriba ? ponerCursorAlFinalDe(vecino) : ponerCursorEn(vecino)
    }
    if (!crear) {
      const otro = arriba ? pieza.nextElementSibling : pieza.previousElementSibling
      if (otro && !esBloqueOpaco(otro)) return arriba ? ponerCursorEn(otro) : ponerCursorAlFinalDe(otro)
      return
    }
    const p = document.createElement('p')
    p.innerHTML = '<br>'
    if (arriba) pieza.before(p)
    else pieza.after(p)
    ponerCursorEn(p)
    emit()
  }

  surfaceEl.addEventListener('click', (e) => {
    if (e.target.closest?.('figcaption')) return
    const figura = e.target.closest?.('figure')
    const el = e.target.closest?.('img, tcg-deck') || figura?.querySelector('img')
    if (el && surfaceEl.contains(el)) {
      seleccionar(el)
      return
    }
    deseleccionar()
  })

  const piezaDeBloque = (nodo) => {
    const b = bloqueDe(nodo)
    return b && esBloqueOpaco(b) && surfaceEl.contains(b) ? b : null
  }

  surfaceEl.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return
    // El pie de foto sí es editable: ahí manda el navegador.
    if (e.target.closest?.('figcaption')) return
    const pieza = piezaDeBloque(e.target)
    if (!pieza) return
    e.preventDefault()
    const caja = pieza.getBoundingClientRect()
    const enLaImagen = !!e.target.closest?.('img, tcg-deck')
    cursorJuntoA(pieza, e.clientY < caja.top + caja.height / 2, !enLaImagen)
  })

  sanearEstructura()

  hydrateDecks(surfaceEl).catch(() => {})
  hydrateVideos(surfaceEl)

  surfaceEl.addEventListener('input', () => {
    tecleando = true
    emit()
    tecleando = false
  })
  surfaceEl.addEventListener('blur', emit)

  surfaceEl.addEventListener('input', repasarImagenesNuevas)
}
