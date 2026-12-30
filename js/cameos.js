// Los cameos (1760): los otros Pokémon que salen en la ilustración de una carta. Lo usan la ficha
// (/carta), el pop-up de toda la web y el de Mi colección.
import { cameosDeCarta } from './mi-coleccion/datos.js'
import { especiePorDex } from './pokedex-especies.js'

export async function pintarCameos(caja, carta) {
  if (!caja || !carta?.id) return
  const [lista, { escapeHtml }, { urlDeSprite, atributosDeRespaldo }, { hojaInyectada }] = await Promise.all([
    cameosDeCarta(carta.id, carta.market), import('./html.js'), import('./torneos/sprites-pokemon.js'), import('./hoja.js'),
  ])
  if (!lista.length) return void caja.classList.add('hidden')
  await hojaInyectada('css/cameos.css')
  // En /cartas se queda en /cartas: Mi colección pide cuenta.
  const base = /^\/mi-coleccion/.test(location.pathname) ? '/mi-coleccion' : '/cartas'
  const uno = ({ dex, leve }) => {
    const nombre = especiePorDex(dex), foto = urlDeSprite(dex)
    return `<a class="cameo${leve ? ' cameo-leve' : ''}" href="${base}?ver=pokedex&amp;dex=${dex}&amp;cameos=1"${leve ? ' title="Sale como dibujo, muñeco, silueta o solo en parte"' : ''}>${foto ? `<img src="${escapeHtml(foto)}" alt="" width="40" height="35" loading="lazy"${atributosDeRespaldo(foto)} />` : ''}<span>${escapeHtml(nombre)}</span></a>`
  }
  // En /carta es una sección más, con su título.
  const titulo = caja.id === 'cartaCameos' ? '<h2 class="section-title">También salen</h2>' : '<h3>También salen</h3>'
  caja.innerHTML = `${titulo}<div class="cameo-fila">${lista.map(uno).join('')}</div>`
  caja.classList.remove('hidden')
}
