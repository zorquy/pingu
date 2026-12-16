// El editor de cursos, que se vea como el curso (tanda 1593, la F de «Cursos por
// temas»; PINGU eligió lo recomendado). Encima de los formularios de siempre
// (`renderCourseBlockEditor`): la TIRA con las pantallas en orden, que se
// arrastran para ordenarlas y dicen el % de aciertos de cada pregunta; la PALETA
// de piezas con su icono, que añade detrás de la elegida; y al lado, el MÓVIL con
// la pantalla elegida tal cual (curso.html?vista=editor, que no guarda nada).
// Lo puro se prueba en Node; `montarEditorVisual` lo engancha a editor-guia.js.
import { COURSE_BLOCK_DEFAULTS, COURSE_BLOCK_LABELS } from './block-editor.js'
import { esPractica } from './guia-contenido.js'
import { claveDePregunta } from './curso-juego.js'
import { escapeHtml } from './html.js'

// Las piezas, en dos grupos: lo que explica y lo que pregunta.
export const PIEZAS = {
  Explicar: ['hook', 'concept', 'tip', 'warning', 'example', 'checklist', 'reward'],
  Preguntar: Object.keys(COURSE_BLOCK_DEFAULTS).filter((t) => esPractica({ type: t })),
}

// Lo que se lee de cada pantalla en la tira: su titular, su pregunta…
export function textoCorto(b, max = 38) {
  const t = String(b?.headline || b?.title || b?.question || b?.statement || b?.prompt || b?.text || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

// El % de aciertos de una pregunta publicada (question_stats), si la han
// respondido al menos 10 personas: con menos, el número no dice nada.
export const MINIMO_RESPUESTAS = 10
export function aciertoDe(stats, b) {
  if (!esPractica(b)) return null
  const s = stats?.[claveDePregunta(b)]
  if (!s || !(s.respondida >= MINIMO_RESPUESTAS)) return null
  return { pct: Math.round((s.acertada / s.respondida) * 100), n: s.respondida }
}
// En rojo la que casi todos fallan (mal planteada o ambigua), en ámbar la difícil.
export const tonoDeAcierto = (pct) => (pct < 40 ? 'mal' : pct < 60 ? 'regular' : 'bien')

// Mover una pantalla de `de` a `a` (los índices de la tira).
export function mover(lista, de, a) {
  if (de === a || de < 0 || a < 0 || de >= lista.length || a >= lista.length) return lista
  const copia = lista.slice()
  copia.splice(a, 0, copia.splice(de, 1)[0])
  return copia
}

const etiqueta = (t) => COURSE_BLOCK_LABELS[t]?.label || t
const icono = (t) => COURSE_BLOCK_LABELS[t]?.icon || ''

export function tiraHtml(bloques, { elegido = 0, stats = {} } = {}) {
  if (!bloques.length) return '<p class="cev-vacia">Aún no hay pantallas: añade la primera con una pieza de abajo.</p>'
  return bloques.map((b, i) => {
    const a = aciertoDe(stats, b)
    return `<button type="button" class="cev-pantalla${i === elegido ? ' on' : ''}${esPractica(b) ? ' pregunta' : ''}" draggable="true" data-cev-i="${i}" aria-pressed="${i === elegido}" title="${escapeHtml(`${i + 1}. ${etiqueta(b.type)}${textoCorto(b) ? ` · ${textoCorto(b, 80)}` : ''} (arrástrala para moverla)`)}">
      <span class="cev-num">${i + 1}</span><span class="cev-ico">${icono(b.type)}</span>
      <span class="cev-txt"><b>${escapeHtml(etiqueta(b.type))}</b><small>${escapeHtml(textoCorto(b) || '—')}</small></span>
      ${a ? `<span class="cev-pct ${tonoDeAcierto(a.pct)}" title="${a.n} respuestas">${a.pct} %</span>` : ''}
    </button>`
  }).join('')
}

export function paletaHtml() {
  return Object.entries(PIEZAS).map(([grupo, tipos]) => `<div class="cev-grupo"><span class="cev-grupo-t">${grupo}</span>
    ${tipos.map((t) => `<button type="button" class="cev-pieza" data-cev-anadir="${t}">${icono(t)}<span>${escapeHtml(etiqueta(t))}</span></button>`).join('')}</div>`).join('')
}

// `bloques()` y `ponerBloques()` leen y cambian la lista de editor-guia.js;
// `repintar()` vuelve a pintar sus formularios; `guia()` da título, nivel… para el móvil.
export function montarEditorVisual({ bloques, ponerBloques, repintar, guia, stats = {} }) {
  const tira = document.getElementById('cevTira')
  const paleta = document.getElementById('cevPaleta')
  const lista = document.getElementById('blockEditorList')
  const vista = document.getElementById('cevVista')
  const pie = document.getElementById('cevVistaPie')
  if (!tira || !lista) return { alPintar() {} }
  let elegido = 0
  let lista_ = false // la vista previa ya escucha
  let tAviso = null

  const mandar = () => {
    if (!vista?.contentWindow || !lista_) return
    const bs = bloques()
    vista.contentWindow.postMessage({ tipo: 'pokedoc-vista-curso', guide: guia(), blocks: bs, indice: elegido }, location.origin)
    if (pie) pie.textContent = bs.length ? `Así se ve · pantalla ${elegido + 1} de ${bs.length}` : ''
  }
  const avisar = () => { clearTimeout(tAviso); tAviso = setTimeout(mandar, 300) }

  // Lo elegido, a la vista en la lista de formularios (y en el móvil).
  const marcar = ({ desplazar = false } = {}) => {
    const items = [...lista.querySelectorAll('.block-editor-item')]
    items.forEach((it, i) => it.classList.toggle('cev-elegido', i === elegido))
    if (desplazar) items[elegido]?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    for (const b of tira.querySelectorAll('[data-cev-i]')) {
      const si = Number(b.dataset.cevI) === elegido
      b.classList.toggle('on', si)
      b.setAttribute('aria-pressed', String(si))
    }
    avisar()
  }

  const alPintar = () => {
    const bs = bloques()
    elegido = Math.max(0, Math.min(elegido, bs.length - 1))
    tira.innerHTML = tiraHtml(bs, { elegido, stats })
    // El % también en la cabecera de cada formulario.
    lista.querySelectorAll('.block-editor-item').forEach((it, i) => {
      it.querySelector('.cev-pct')?.remove()
      const a = aciertoDe(stats, bs[i])
      if (a) it.querySelector('.block-editor-item-header')?.insertAdjacentHTML('beforeend', `<span class="cev-pct ${tonoDeAcierto(a.pct)}" title="${a.n} respuestas">${a.pct} % aciertos</span>`)
    })
    marcar()
  }

  if (paleta) paleta.innerHTML = paletaHtml()
  paleta?.addEventListener('click', (e) => {
    const t = e.target.closest('[data-cev-anadir]')?.dataset.cevAnadir
    if (!t || !COURSE_BLOCK_DEFAULTS[t]) return
    const bs = bloques()
    const donde = bs.length ? elegido + 1 : 0
    ponerBloques([...bs.slice(0, donde), JSON.parse(JSON.stringify(COURSE_BLOCK_DEFAULTS[t])), ...bs.slice(donde)])
    elegido = donde
    repintar()
    marcar({ desplazar: true })
  })
  tira.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cev-i]')
    if (!b) return
    elegido = Number(b.dataset.cevI)
    marcar({ desplazar: true })
  })
  // Con el teclado: Alt + ← / → mueve la elegida.
  tira.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-cev-i]')
    if (!b || !e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const de = Number(b.dataset.cevI)
    const a = de + (e.key === 'ArrowLeft' ? -1 : 1)
    const nuevos = mover(bloques(), de, a)
    if (nuevos === bloques()) return
    ponerBloques(nuevos)
    elegido = a
    repintar()
    tira.querySelector(`[data-cev-i="${a}"]`)?.focus()
  })
  // Arrastrar para ordenar.
  let arrastrada = null
  tira.addEventListener('dragstart', (e) => {
    const b = e.target.closest('[data-cev-i]')
    if (!b) return
    arrastrada = Number(b.dataset.cevI)
    e.dataTransfer?.setData('text/plain', String(arrastrada))
    b.classList.add('arrastrando')
  })
  tira.addEventListener('dragover', (e) => { if (arrastrada !== null) e.preventDefault() })
  tira.addEventListener('drop', (e) => {
    const b = e.target.closest('[data-cev-i]')
    if (arrastrada === null || !b) return
    e.preventDefault()
    const a = Number(b.dataset.cevI)
    const nuevos = mover(bloques(), arrastrada, a)
    arrastrada = null
    if (nuevos === bloques()) return alPintar()
    ponerBloques(nuevos)
    elegido = a
    repintar()
  })
  tira.addEventListener('dragend', () => { arrastrada = null; tira.querySelector('.arrastrando')?.classList.remove('arrastrando') })
  // Escribir en un formulario lo elige y refresca el móvil.
  lista.addEventListener('focusin', (e) => {
    const it = e.target.closest('.block-editor-item')
    if (!it) return
    const i = Number(it.dataset.index)
    if (Number.isFinite(i) && i !== elegido) { elegido = i; marcar() }
  })
  lista.addEventListener('input', () => { tira.innerHTML = tiraHtml(bloques(), { elegido, stats }); avisar() })
  lista.addEventListener('change', avisar)
  // La vista previa avisa cuando está lista.
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.tipo !== 'pokedoc-vista-lista') return
    lista_ = true
    mandar()
  })
  return { alPintar, ponerStats(s) { stats = s || {}; alPintar() } }
}
