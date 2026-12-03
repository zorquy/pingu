import { escapeHtml, arteDe } from './app.js'
import { avanceDeGuia } from './guia-tarjeta.js'
import { pokemonDe, artePokemonHtml } from './arte-pokemon.js'
import { rutaDeArticulo } from './articulos.js'
import { icons } from './icons.js'

export { pokemonDe, artePokemonHtml }
export function portadaDeGuia(g, { progreso = null, tema = null } = {}) {
  const t = tema || (g.categories ? { nombre: g.categories.name, slug: g.categories.slug } : null)
  const pct = avanceDeGuia(g, progreso)
  const foto = g.cover_image
    ? `<img class="guia-portada-foto" src="${escapeHtml(g.cover_image)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`
    : artePokemonHtml(pokemonDe(g.slug || g.id), 'guia-portada-arte')
  return `<a class="guia-portada arte-${arteDe(t?.slug || g.category_id || g)}" href="${rutaDeArticulo(g.kind, g.slug)}">
    ${foto}
    ${g.estimated_mins ? `<span class="guia-portada-mins">${g.estimated_mins} min</span>` : ''}
    ${pct >= 100 ? `<span class="guia-portada-leida">${icons.checkCircle(12)}Leída</span>` : ''}
    <span class="guia-portada-sobre">
      ${t?.nombre ? `<span class="guia-portada-tema">${escapeHtml(t.nombre)}</span>` : ''}
      <strong>${escapeHtml(g.title)}</strong>
      ${progreso ? `<span class="guia-portada-barra"${pct ? ` role="img" aria-label="Llevas el ${pct} %"` : ' aria-hidden="true"'}><i style="width:${pct}%"></i></span>` : ''}
    </span>
  </a>`
}

