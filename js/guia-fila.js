import { escapeHtml, arteDe } from './app.js'
import { guideHasCourse } from './guia-contenido.js'
import { energiaDeTexto } from './energia-de-texto.js'
import { rutaDeArticulo } from './articulos.js'
import { NIVELES } from './guia-tarjeta.js'
import { hojaInyectada } from './hoja.js'
import { datoHtml, barrasDeNivel } from './datos-icono.js'
import { textoDeLecturas } from './cursos-cifras.js'

export const hoja = typeof document !== 'undefined' ? hojaInyectada('css/guia-fila.css') : Promise.resolve()

export function estadoDeGuia(g, progreso) {
  const p = (progreso && progreso[g.id]) || null
  const bloques = Array.isArray(g.blocks) ? g.blocks.length : 0
  const hecha = p?.status === 'completed'
  const leida = hecha || Boolean(p?.read_at)
  const pct = hecha ? 100 : p && bloques ? Math.round((Math.min(p.current_block || 0, bloques) / bloques) * 100) : 0
  return { hecha, leida, pct }
}

export function filaDeGuia(g, { progreso = null, tema = null } = {}) {
  const { hecha, leida, pct } = estadoDeGuia(g, progreso)
  const nombreTema = tema?.nombre || g.categories?.name || ''
  const meta = [
    g.kind === 'news' ? '' : datoHtml('compass', nombreTema),
    g.kind === 'news' ? datoHtml('newspaper', 'Noticia') : datoHtml('', NIVELES[g.level], { dibujo: barrasDeNivel(g.level) }),
    g.estimated_mins ? datoHtml('clock', `${g.estimated_mins} min`) : '',
    // Lecturas y cuántos han hecho el curso (1585): el curso lo rellena `ponerCifrasDeCursos`.
    g.kind === 'news' ? '' : datoHtml('eye', textoDeLecturas(g.view_count)),
    guideHasCourse(g) ? datoHtml('graduationCap', 'Con curso').replace('<span class="dato"', `<span class="dato" data-curso-de="${escapeHtml(g.id)}"`) : '',
  ].join('')
  const energia = g.cover_image ? null : energiaDeTexto(`${g.title || ''} ${g.description || ''}`)
  return `
  <a class="guia-fila" href="${rutaDeArticulo(g.kind, g.slug)}">
    <span data-arte="${arteDe(tema?.slug || g.categories?.slug || g.category_id || g.slug || g)}" class="guia-fila-arte guia-arte arte-${arteDe(g)}${energia ? ' con-energia' : ''}"${energia ? ` style="--energia:url('/assets/energias/${energia}.svg')"` : ''} aria-hidden="true">${
      g.cover_image ? `<img src="${escapeHtml(g.cover_image)}" alt="" loading="lazy" width="80" height="60" onerror="this.style.display='none'" />` : ''
    }</span>
    <span class="guia-fila-texto">
      <strong>${escapeHtml(g.title)}</strong>
      <small class="datos">${meta}${leida ? `<span class="guia-fila-hecha">✓ ${hecha ? 'hecha' : 'leída'}</span>` : ''}</small>
      ${!leida && pct > 0 ? `<span class="guia-fila-barra" role="img" aria-label="${pct} % leído"><i style="width:${pct}%"></i></span>` : ''}
    </span>
  </a>`
}
