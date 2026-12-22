// UN CURSO, UNA PARTIDA Y UN ILUSTRADOR EN LA APP (tanda 1660, el final de «Las cartas mandan»): el
// curso como un juego, con las cartas arriba y respuestas grandes; la partida, la mesa a pantalla
// completa con los mandos debajo; y el ilustrador, sus cartas y las que te faltan en gris.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { vigilar, poner } from './app-vistas.js'

// ── CURSO ── Cuántas columnas: de dos en dos solo si las respuestas son cortas.
export const columnasDe = (textos) => (textos.length > 1 && textos.length <= 4 && textos.every((t) => t.trim().length <= 24) ? 2 : 1)

export function montarCurso(win) {
  const doc = win.document
  const raiz = doc.documentElement
  raiz.classList.add('app-jugando')
  const salir = doc.getElementById('btnBack')
  if (salir) { salir.setAttribute('aria-label', 'Salir'); salir.innerHTML = icons.x(24) }
  // Las cartas del Pokémon del tema, en abanico: una vez por curso, y guardadas en el móvil.
  let abanico = null
  const cartas = (dex) => {
    abanico ||= (async () => {
      const clave = `pd-app-abanico-${dex}`
      try { const g = JSON.parse(win.localStorage.getItem(clave)); if (g?.length) return g } catch {}
      const [{ supabase }, { cadenaDeEscaneo }, { COLUMNAS_CARTA_DE_SET }] = await Promise.all([import('./supabase.js'), import('./escaneo-carta.js'), import('./mi-coleccion/columnas-set.js')])
      const { data } = await supabase.from('tcg_cards').select(COLUMNAS_CARTA_DE_SET).eq('market', 'WEST').contains('dex_ids', [dex]).limit(24)
      const L = (data || []).map((c) => cadenaDeEscaneo(c, 'low')[0]).filter(Boolean)
      const cinco = L.filter((_, i) => i % Math.max(1, Math.floor(L.length / 5)) === 0).slice(0, 5)
      if (cinco.length) try { win.localStorage.setItem(clave, JSON.stringify(cinco)) } catch {}
      return cinco
    })().catch(() => [])
    return abanico
  }
  vigilar(win, doc.getElementById('cursoStage'), () => {
    const e = doc.querySelector('.curso-escena')
    if (!e) return
    const op = [...e.querySelectorAll('.quiz-option, .tf-option')]
    const caja = op[0]?.parentElement
    if (caja && !caja.dataset.cols) caja.dataset.cols = columnasDe(op.map((x) => x.textContent))
    // Acertar se nota en la mano.
    const bien = e.querySelector('.correct')
    if (bien && !e.dataset.dicho) { e.dataset.dicho = '1'; if (!e.querySelector('.incorrect')) win.navigator.vibrate?.([18, 40, 26]) }
    const vis = e.querySelector('.curso-vis')
    const dex = Number(vis?.querySelector('.curso-vis-arte')?.src.match(/\/(\d+)\.png/)?.[1])
    if (vis && dex && !vis.dataset.app && !e.querySelector('.block-image')) {
      vis.dataset.app = '1'
      void cartas(dex).then((L) => { if (L.length && vis.isConnected) { vis.classList.add('app-abanico'); vis.innerHTML = L.map((s, i) => `<img src="${escapeHtml(s)}" alt="" style="--i:${i - (L.length - 1) / 2}" onerror="this.remove()">`).join('') } })
    }
  })
}

// ── UNA PARTIDA ──
export function turnoDeLaCuenta(cuenta, resumen) {
  const t = String(cuenta || '').match(/^Turno (\d+)/)?.[1]
  const de = String(resumen || '').match(/(\d+) turnos/)?.[1]
  return t ? `Turno ${t}${de ? ` de ${de}` : ''}` : 'Preparación'
}
export function montarRepeticion(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const sala = doc.getElementById('repSala')
  const juego = doc.querySelector('.rep-juego')
  const cuenta = doc.getElementById('repCuenta')
  if (!sala || !juego || !cuenta) return
  const cab = doc.createElement('header')
  cab.className = 'app-rep-cab'
  cab.innerHTML = `<button type="button" data-que="cerrar" aria-label="Cerrar la partida">${icons.x(24)}</button><b></b><button type="button" data-que="mas" aria-label="Guardar, compartir y los números de la partida">${icons.moreHorizontal(24)}</button>`
  juego.prepend(cab)
  const vuelta = doc.createElement('button')
  vuelta.type = 'button'
  vuelta.className = 'btn-primary app-rep-vuelta'
  vuelta.innerHTML = `${icons.chevronLeft?.(20) || ''}<span>Volver a la mesa</span>`
  sala.append(vuelta)
  const mas = (si) => { raiz.classList.toggle('app-rep-mas', si); win.scrollTo({ top: 0, behavior: 'instant' }) }
  vuelta.addEventListener('click', () => mas(false))
  cab.addEventListener('click', (e) => {
    const q = e.target.closest('button')?.dataset.que
    if (q === 'mas') mas(true)
    if (q !== 'cerrar') return
    const suena = doc.querySelector('[data-accion="reproducir"][aria-label="Pausa"]')
    suena?.click()
    // La que se abrió desde Partidas o un enlace vuelve allí; la pegada, a la lista.
    if (/[?&](r|id|partida|ver)=/.test(win.location.search)) win.history.back()
    else doc.querySelector('[data-accion="otra"]')?.click()
  })
  vigilar(win, sala, () => {
    const abierta = !sala.classList.contains('hidden') && sala.offsetHeight > 0
    poner(raiz, 'app-rep', abierta)
    if (!abierta) poner(raiz, 'app-rep-mas', false)
    const t = turnoDeLaCuenta(cuenta.textContent, doc.getElementById('repResumen')?.textContent)
    const b = cab.querySelector('b')
    if (b.textContent !== t) b.textContent = t
  }, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] })
  // Con el dedo, jugada a jugada.
  const mesa = doc.getElementById('repTapete')
  let x0 = null
  let y0 = 0
  mesa.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY }, { passive: true })
  mesa.addEventListener('touchend', (e) => {
    if (x0 == null || !raiz.classList.contains('app-rep')) return
    const dx = e.changedTouches[0].clientX - x0
    const dy = e.changedTouches[0].clientY - y0
    x0 = null
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) doc.querySelector(`[data-accion="${dx < 0 ? 'siguiente' : 'anterior'}"]`)?.click()
  }, { passive: true })
}

// ── UN ILUSTRADOR ──
export function montarIlustrador(win) {
  const doc = win.document
  const cabeza = doc.querySelector('.il-cabecera')
  const rejilla = doc.getElementById('ilRejilla')
  if (!cabeza || !rejilla) return
  doc.documentElement.classList.add('app-ilustrador')
  const nombrar = () => { const c = doc.querySelector('.bm-cab-titulo'); if (c && c.dataset.nombre !== 'Ilustrador') { c.dataset.nombre = 'Ilustrador'; c.classList.add('app-nombrada') } }
  vigilar(win, doc.querySelector('main'), () => {
    nombrar()
    const L = [...rejilla.querySelectorAll('.il-carta')]
    if (!L.length) return
    const cifras = doc.getElementById('ilCifras')
    const m = cifras?.textContent.match(/^([\d.]+) cartas?(?:.*tienes ([\d.]+))?/)
    if (m) cifras.textContent = m[2] ? `Tienes ${m[2]} de sus ${m[1]} cartas` : `${m[1]} cartas`
    const b = doc.getElementById('ilAlbum')
    if (b && /^Hacer el álbum/.test(b.textContent)) b.textContent = 'Hacer su álbum'
    if (!cabeza.querySelector('.app-il-abanico')) {
      const fotos = [...L.filter((x) => x.classList.contains('tengo')), ...L].map((x) => x.querySelector('img')?.src).filter(Boolean)
      const tres = [...new Set(fotos)].slice(0, 3)
      if (tres.length) cabeza.insertAdjacentHTML('afterbegin', `<div class="app-il-abanico" aria-hidden="true">${[tres[1], tres[0], tres[2]].filter(Boolean).map((s) => `<img src="${escapeHtml(s)}" alt="">`).join('')}</div>`)
    }
  })
}
