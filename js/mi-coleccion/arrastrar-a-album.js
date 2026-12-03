import { escapeHtml } from '../html.js'

export const TIPO = 'application/x-pokedoc-linea'

export function albumesDeLaLateral(arbol, resumen = new Map(), { tope = 12 } = {}) {
  const fuera = []
  const bajar = (lista, nivel) => {
    for (const c of lista) {
      if (fuera.length >= tope) return
      fuera.push({ id: c.id, nombre: c.nombre || 'Sin nombre', nivel, cartas: resumen.get(c.id)?.cartas ?? null })
      if (nivel < 1) bajar(c.hijas || [], nivel + 1)
    }
  }
  bajar(arbol || [], 0)
  return fuera
}

export function albumesHtml(albumes) {
  if (!albumes.length) return ''
  return `<ul class="lat-albumes" aria-label="Tus álbumes: suelta una carta encima para meterla">${albumes
    .map((a) => `<li><button type="button" class="lat-album${a.nivel ? ' lat-album-hija' : ''}" data-carpeta-destino="${escapeHtml(a.id)}"><span>${escapeHtml(a.nombre)}</span>${a.cartas == null ? '' : `<b>${a.cartas.toLocaleString('es-ES', { useGrouping: 'always' })}</b>`}</button></li>`)
    .join('')}</ul>`
}

export function engancharArrastre({ rejilla, caja, meter, abrir, avisar, doc = document }) {
  if (!rejilla || !caja) return
  rejilla.addEventListener('dragstart', (e) => {
    const carta = e.target.closest?.('.mc-carta[data-linea]')
    if (!carta || !e.dataTransfer) return
    e.dataTransfer.setData(TIPO, carta.dataset.linea)
    e.dataTransfer.effectAllowed = 'copy'
    doc.documentElement.classList.add('arrastrando-carta')
  })
  rejilla.addEventListener('dragend', () => doc.documentElement.classList.remove('arrastrando-carta'))
  const destino = (e) => e.target.closest?.('[data-carpeta-destino]')
  caja.addEventListener('dragover', (e) => {
    const d = destino(e)
    if (!d || !e.dataTransfer?.types?.includes(TIPO)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    d.classList.add('sobre')
  })
  caja.addEventListener('dragleave', (e) => destino(e)?.classList.remove('sobre'))
  caja.addEventListener('drop', async (e) => {
    const d = destino(e)
    const linea = e.dataTransfer?.getData(TIPO)
    doc.documentElement.classList.remove('arrastrando-carta')
    if (!d || !linea) return
    e.preventDefault()
    d.classList.remove('sobre')
    try {
      const nombre = await meter(d.dataset.carpetaDestino, linea)
      avisar?.(`Dentro de «${nombre}».`, 'success')
    } catch (err) {
      avisar?.(err?.message || 'No se ha podido meter en el álbum.', 'error')
    }
  })
  caja.addEventListener('click', (e) => {
    const d = destino(e)
    if (d) abrir(d.dataset.carpetaDestino)
  })
}
