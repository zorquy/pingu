import { escapeHtml, arteDe } from './app.js'
import { guideHasCourse } from './guia-contenido.js'
import { energiaDeTexto } from './energia-de-texto.js'
import { contentIconHtml } from './content-icon.js'
import { rutaDeArticulo } from './articulos.js'
import { barrasDeNivel } from './datos-icono.js'
import { icons } from './icons.js'

export const NIVELES = { beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado' }
export const RAREZAS = { bronze: 'Bronce', silver: 'Plata', gold: 'Oro', platinum: 'Platino' }

export function avanceDeGuia(g, progreso) {
  if (progreso === null || progreso === undefined) return null
  const p = progreso[g.id] || null
  const bloques = Array.isArray(g.blocks) ? g.blocks.length : 0
  const hecho = p?.status === 'completed' ? 100 : p && bloques ? Math.round((Math.min(p.current_block || 0, bloques) / bloques) * 100) : 0
  return (Boolean(p?.read_at) || p?.status === 'completed') && hecho === 0 ? 100 : hecho
}

export function tarjetaDeGuia(g, { progreso = null, categoria = '', tema = null, pie = false } = {}) {
  const t = tema || (g.categories?.slug ? { nombre: g.categories.name || g.categories.slug, slug: g.categories.slug, emoji: g.categories.emoji || '' } : null)
  const arte = arteDe(t?.slug || g.categories?.slug || g.category_id || g)
  const iconoCat = t?.emoji || g.categories?.emoji ? contentIconHtml(t?.emoji || g.categories.emoji, 12, 'bookOpen') : ''
  const seSabe = progreso !== null && progreso !== undefined
  const p = (seSabe && progreso[g.id]) || null
  const bloques = Array.isArray(g.blocks) ? g.blocks.length : 0
  const hechoPct = p?.status === 'completed' ? 100 : p && bloques ? Math.round((Math.min(p.current_block || 0, bloques) / bloques) * 100) : 0
  const leida = Boolean(p?.read_at) || p?.status === 'completed'
  const nivel = NIVELES[g.level] || null
  const rareza = g.guide_rarity && RAREZAS[g.guide_rarity] ? g.guide_rarity : null
  const relleno = leida && hechoPct === 0 ? 100 : hechoPct
  const estado =
    p?.status === 'completed'
      ? '<span class="guia-hecha">✓ Curso hecho</span>'
      : leida
        ? '<span class="guia-hecha">✓ Leída</span>'
        : hechoPct > 0
          ? `Vas por el ${hechoPct}%`
          : 'Sin empezar'
  // Sin foto, el patrón del tipo del que habla (787, SI4).
  const energia = g.cover_image ? null : energiaDeTexto(`${g.title || ''} ${g.description || ''}`)
  return `
  <article class="guia-tarjeta" data-guide-id="${escapeHtml(g.id || '')}" data-author-id="${escapeHtml(g.author_id || '')}">
    <a class="guia-tarjeta-enlace" href="${rutaDeArticulo(g.kind, g.slug)}">
      <span class="guia-arte arte-${arte}${energia ? ' con-energia' : ''}"${energia ? ` style="--energia:url('/assets/energias/${energia}.svg')"` : ''}>
        ${g.cover_image ? `<img src="${escapeHtml(g.cover_image)}" alt="" loading="lazy" onerror="this.style.display='none'" />` : ''}
        <span class="guia-arte-info">
          ${!t?.slug && (categoria || t?.nombre) ? `<span class="guia-chapa-cat">${iconoCat}${escapeHtml(categoria || t.nombre)}</span>` : '<span></span>'}
          ${g.estimated_mins ? `<span class="guia-chapa-min">${icons.clock(12)}${g.estimated_mins} min</span>` : ''}
        </span>
      </span>
      <span class="guia-cuerpo">
        <strong class="guia-titulo">${escapeHtml(g.title)}</strong>
        ${g.description ? `<span class="guia-desc">${escapeHtml(g.description)}</span>` : ''}
        <span class="guia-etiquetas">
          ${g.kind === 'news' ? '<span class="guia-etiqueta">Noticia</span>' : ''}
          ${nivel ? `<span class="guia-etiqueta">${barrasDeNivel(g.level)}${nivel}</span>` : ''}
          ${guideHasCourse(g) ? `<span class="guia-etiqueta"><span class="dato-ico" aria-hidden="true">${icons.graduationCap(13)}</span>Con curso</span>` : ''}
          ${rareza ? `<span class="guia-etiqueta guia-rareza rareza-${escapeHtml(rareza)}">${RAREZAS[rareza]}</span>` : ''}
        </span>
        ${
          seSabe
            ? `<span class="guia-progreso">
          <span class="guia-progreso-texto">${estado}</span>
          <span class="guia-barra"><i style="width:${relleno}%"></i></span>
        </span>`
            : ''
        }
      </span>
    </a>
    ${t?.slug ? `<a class="guia-chapa-tema" href="/aprender?tema=${encodeURIComponent(t.slug)}" aria-label="${escapeHtml(`Tema: ${t.nombre}`)}"><span class="guia-chapa-cat">${iconoCat}${escapeHtml(t.nombre)}</span></a>` : ''}
    ${
      pie
        ? `<div class="guia-pie">
      <span class="guia-pie-autor" data-card-author></span>
      <button class="card-save-btn" data-card-save title="Guardar" aria-label="Guardar">${''}</button>
    </div>`
        : ''
    }
  </article>`
}
