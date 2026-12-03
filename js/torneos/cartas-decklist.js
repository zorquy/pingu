import { rutaDeCarta } from '../carta-ruta.js'
import { cardImageUrl } from '../tcgdex.js'
import { escapeHtml } from '../app.js'
import { marcasLegales, nombresConReimpresionLegal } from '../carta-legalidad.js'
import { claveDeNombre } from '../clave-de-nombre.js'
import { spriteDeCarta, respaldoDeSprite } from './sprites-pokemon.js'
import { cadenaDeImagenes, atributosDeImagen } from '../imagen-carta.js'
import { resolverCarta, codigosSinResolver, COLUMNAS_DE_LISTA, esEnergiaBasica, listaParaEnsenar } from '../lista-canonica.js'

export { resolverCarta, codigosSinResolver, COLUMNAS_DE_LISTA }

const spritesRotos = new Set()

export async function resolverIconosDeArquetipo(iconos) {
  const lineas = (iconos || []).slice(0, 2).map((i) => ({
    name: i.nombre || '',
    set: i.set,
    // El catálogo dice `numero` y una línea de decklist dice `number`.
    number: i.numero ?? i.number,
  }))

  const resueltos = await Promise.all(
    lineas.map(async (l) => {
      // 1. El sprite con lo que ya tenemos: cero consultas.
      const directo = l.name ? spriteDeCarta(l.name) : null
      if (directo && !spritesRotos.has(directo)) return { url: directo, nombre: l.name, sprite: true }

      const carta = await resolverCarta(l).catch(() => null)
      if (!carta) return null
      const porNombre = spriteDeCarta(carta.name)
      if (porNombre && !spritesRotos.has(porNombre)) return { url: porNombre, nombre: carta.name, sprite: true }

      const url = cardImageUrl(carta.image_path, 'low')
      return url ? { url, nombre: carta.name || l.name, sprite: false } : null
    })
  )
  return resueltos.filter(Boolean)
}

export function chapaArquetipoHtml(arq, { marcar = false } = {}) {
  if (!arq) return ''
  const sinCatalogar = marcar && !arq.curado ? ' torneo-arquetipo-sin-catalogar' : ''
  return `<span class="torneo-arquetipo${sinCatalogar}" role="img" aria-label="${escapeHtml(arq.nombre)}"
    title="${escapeHtml(arq.nombre)}${marcar && !arq.curado ? ' (sin catalogar)' : ''}"
    data-arquetipo="${escapeHtml(JSON.stringify(arq.iconos || []))}"><span class="torneo-arquetipo-nombre">${escapeHtml(arq.nombre)}</span></span>`
}

export async function rellenarChapasArquetipo(raiz) {
  const chapas = [...(raiz || document).querySelectorAll('[data-arquetipo]')]
  await Promise.all(
    chapas.map(async (chapa) => {
      let iconos = []
      try {
        iconos = JSON.parse(chapa.dataset.arquetipo || '[]')
      } catch {
        return
      }
      delete chapa.dataset.arquetipo // que un repintado no lo pida dos veces
      if (!iconos.length) return
      const resueltos = await resolverIconosDeArquetipo(iconos)
      if (!resueltos.length) return
      chapa.insertAdjacentHTML(
        'afterbegin',
        resueltos
          .map((c) =>
            c.sprite
              ? `<img class="torneo-arquetipo-icono es-sprite" src="${escapeHtml(c.url)}" alt="" loading="lazy" />`
              : // Una carta entera a tamaño de icono no se lee: el marco
                `<span class="torneo-arquetipo-marco"><img class="torneo-arquetipo-icono es-carta" src="${escapeHtml(c.url)}" alt="" loading="lazy" /></span>`
          )
          .join('')
      )
      chapa.classList.add('torneo-arquetipo-con-iconos')

      for (const img of chapa.querySelectorAll('.torneo-arquetipo-icono')) {
        img.addEventListener('error', () => {
          if (img.classList.contains('es-sprite')) {
            spritesRotos.add(img.src)
            const respaldo = respaldoDeSprite(img.src)
            if (respaldo && !spritesRotos.has(respaldo)) {
              img.src = respaldo
              return
            }
          }
          ;(img.closest('.torneo-arquetipo-marco') || img).remove()
          if (!chapa.querySelector('.torneo-arquetipo-icono')) {
            chapa.classList.remove('torneo-arquetipo-con-iconos')
          }
        })
      }
    })
  )
}

const SECCIONES = [
  { campo: 'pokemon', titulo: 'Pokémon' },
  { campo: 'trainer', titulo: 'Trainer' },
  { campo: 'energy', titulo: 'Energía' },
]

export async function pintarDecklistVisual(contenedor, parsed) {
  if (!parsed || !SECCIONES.some((s) => parsed[s.campo]?.length)) {
    contenedor.innerHTML = ''
    return
  }
  const rejilla = (porSeccion, conPie = false) =>
    '<p class="torneo-decklist-reglamento hidden" data-reglamento></p>' +
    SECCIONES.filter((s) => porSeccion[s.campo]?.length)
      .map(
        (s) => `
      <h5 class="torneo-cartas-titulo">${s.titulo} <span class="subtext">(${porSeccion[s.campo].reduce((n, l) => n + l.quantity, 0)})</span></h5>
      <div class="torneo-cartas-rejilla">
        ${porSeccion[s.campo]
          .map(
            (l, i) => `
          <figure class="torneo-carta" data-linea="${s.campo}-${i}">
            <span class="torneo-carta-cuantas">×${l.quantity}</span>
            <figcaption>${conPie && l.carta ? `<a class="torneo-carta-enlace" href="${escapeHtml(rutaDeCarta(l.carta))}">${escapeHtml(l.name)}</a>` : escapeHtml(l.name)}</figcaption>
          </figure>`
          )
          .join('')}
      </div>`
      )
      .join('')
  contenedor.innerHTML = rejilla(parsed)

  const legales = await marcasLegales()
  const { porSeccion, sinIdentificar } = await listaParaEnsenar(parsed)
  contenedor.innerHTML = rejilla(porSeccion, true)

  const viejas = SECCIONES.flatMap((s) => porSeccion[s.campo])
    .filter((l) => l.carta?.exacta && l.carta.regulation_mark && !legales.includes(l.carta.regulation_mark) && !esEnergiaBasica(l))
    .map((l) => l.carta)
  const conReimpresion = viejas.length ? await nombresConReimpresionLegal(viejas) : new Set()

  let fuera = 0
  await Promise.all(
    SECCIONES.flatMap((s) =>
      porSeccion[s.campo].map(async (linea, i) => {
        const hueco = contenedor.querySelector(`[data-linea="${s.campo}-${i}"]`)
        if (!hueco) return
        const carta = linea.carta
        const attrs = atributosDeImagen(cadenaDeImagenes(linea, carta, (ruta) => cardImageUrl(ruta, 'low')))
        if (attrs) {
          const img = `<img ${attrs} alt="${escapeHtml(linea.name)}" width="245" height="342" loading="lazy" />`
          hueco.insertAdjacentHTML(
            'afterbegin',
            carta
              ? `<a class="torneo-carta-foto" href="${escapeHtml(rutaDeCarta(carta))}" tabindex="-1" aria-hidden="true">${img}</a>`
              : `<span class="torneo-carta-foto">${img}</span>`
          )
        }
        if (
          carta?.exacta &&
          carta.regulation_mark &&
          !legales.includes(carta.regulation_mark) &&
          !esEnergiaBasica(linea) &&
          !conReimpresion.has(claveDeNombre(carta))
        ) {
          fuera += linea.quantity
          hueco.classList.add('torneo-carta-ilegal')
          hueco.insertAdjacentHTML(
            'beforeend',
            `<span class="torneo-carta-marca" title="Marca de regulación ${escapeHtml(carta.regulation_mark)}: fuera del reglamento y sin reimpresión legal (legales: ${legales.join(', ')})">${escapeHtml(carta.regulation_mark)}</span>`
          )
        }
      })
    )
  )
  const aviso = contenedor.querySelector('[data-reglamento]')
  if (!aviso) return

  const partes = []
  if (fuera > 0) {
    partes.push(
      `Fuera del reglamento: ${fuera} ${fuera === 1 ? 'carta' : 'cartas'} — esta temporada solo valen las marcas ${legales.join(', ')} (la letra pequeña de la esquina), y estas no tienen reimpresión legal. Es un aviso: la lista se puede entregar igual, lo revisará la organización.`
    )
  }
  if (sinIdentificar > 0) {
    partes.push(
      `No he podido identificar ${sinIdentificar} ${sinIdentificar === 1 ? 'carta' : 'cartas'}: su colección no está en nuestro catálogo todavía. La imagen puede ser de otra impresión y de esas NO se comprueba el reglamento.`
    )
  }
  if (partes.length) {
    aviso.textContent = partes.join(' ')
    aviso.classList.remove('hidden')
  }
}
