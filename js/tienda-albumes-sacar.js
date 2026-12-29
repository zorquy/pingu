// «Sácala del álbum» (1745): al vender, dónde está la carta para ir a cogerla. Lo llaman todas las ventas de la web
// (Vender, Cambio, una reserva recogida y un pedido cerrado) con las líneas que se acaban de ir.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { estilos, traerCartas, fotoHtml, nombreDe } from './tienda-album-hoja.js'
import { lugarDe, textoDeLugar } from './tienda-albumes-puro.js'

let dialogo = null

export async function sitiosDe(stockIds) {
  const ids = [...new Set((stockIds || []).filter(Boolean))]
  if (!ids.length) return []
  // Sin la migración no hay función: no hay álbumes y no se dice nada.
  const { data, error } = await supabase.rpc('tienda_album_sitios', { p_stock: ids }).then((r) => r, (e) => ({ error: e }))
  return error || !Array.isArray(data) ? [] : data
}

// Cuando solo se sabe el recibo (una reserva recogida).
export async function avisarSacarVenta(ticket) {
  const { data } = await supabase.from('tienda_ventas').select('stock_id').eq('ticket', ticket)
  return avisarSacar((data || []).map((v) => v.stock_id))
}

export function miniaturaHtml(s) {
  const l = lugarDe(s.posicion, s.rejilla)
  return `<span class="tal-mini" style="--columnas:${l.columnas}" aria-hidden="true">${Array.from({ length: l.porPagina }, (_, i) => `<i${i === l.i ? ' class="es"' : ''}></i>`).join('')}</span>`
}

export async function avisarSacar(stockIds) {
  const sitios = await sitiosDe(stockIds)
  if (!sitios.length) return false
  const cartas = new Map()
  await Promise.all([estilos(), traerCartas(sitios, cartas)])
  if (!dialogo) {
    dialogo = document.createElement('dialog')
    dialogo.className = 'tal-dialogo tal-sacar'
    dialogo.setAttribute('aria-labelledby', 'talSacarTitulo')
    document.body.appendChild(dialogo)
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo || e.target.closest('[data-tal-cerrar]')) dialogo.close() })
  }
  dialogo.innerHTML = `<div class="tal-dialogo-cuerpo">
    <h2 id="talSacarTitulo">${sitios.length === 1 ? 'Sácala del álbum' : `Saca ${sitios.length} del álbum`}</h2>
    <ul class="tal-sacar-lista">${sitios.map((s) => `<li>
      <span class="tal-sacar-foto">${fotoHtml(s, cartas)}</span>
      <span class="tal-sacar-texto"><strong>${escapeHtml(nombreDe(s, cartas))}</strong><span>${escapeHtml(s.album)}</span><b>${escapeHtml(textoDeLugar(s.posicion, s.rejilla))}</b>${s.quedan > 0 ? `<small>${s.quedan === 1 ? 'Queda 1' : `Quedan ${s.quedan}`} en el hueco</small>` : ''}</span>
      ${miniaturaHtml(s)}
    </li>`).join('')}</ul>
    <button type="button" class="btn-primary" data-tal-cerrar>Hecho</button>
  </div>`
  if (!dialogo.open) dialogo.showModal()
  return true
}
