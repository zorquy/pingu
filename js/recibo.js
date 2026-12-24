// /recibo?t=… (tanda 1677): lo que compraste en una tienda, para guardarlo en el móvil. Lo da
// `recibo_publico`, que nunca dice lo que le costó a la tienda ni nada de quien compra.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { getInitial, avatarStyle } from './avatar.js'
import { icons } from './icons.js'
import { euros, idiomaDe } from './cardmarket.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta, nombreDeSet } from './catalogo-series.js'
import { rutaDeCarta } from './carta-ruta.js'
import { banderaHtml } from './precio-vista.js'
import { chapaDeEstadoHtml } from './estado-chapa.js'
import { chapaDeGradeoHtml } from './gradeo-elegir.js'
import { nombreDeVariante } from './mi-coleccion/variantes.js'

const PAGOS = { efectivo: 'En efectivo', tarjeta: 'Con tarjeta', bizum: 'Con Bizum', paypal: 'Con PayPal', cambio: 'En un cambio' }
export const ticketDe = (q) => { const t = new URLSearchParams(q).get('t') || ''; return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(t) ? t : null }

function lineaHtml(l) {
  const c = l.carta; const foto = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : l.producto?.image ? `src="${escapeHtml(l.producto.image)}" onerror="this.remove()"` : null
  const nombre = c ? nombreDeCarta(c) : l.producto?.name || 'Producto'
  const variante = l.variante && l.variante !== 'normal' ? `<span>${escapeHtml(nombreDeVariante(l.variante))}</span>` : ''
  const dentro = `<span class="rc-foto${c ? '' : ' es-producto'}">${foto ? `<img ${foto} alt="" loading="lazy" decoding="async">` : icons.package(22)}</span>
    <span class="rc-que"><b>${escapeHtml(nombre)}</b><small>${escapeHtml(c ? [nombreDeSet(c.set), c.local_id].filter(Boolean).join(' · ') : 'Sellado')}</small>
      <span class="rc-marcas">${banderaHtml(l.idioma)}<span class="sr-only">${escapeHtml(idiomaDe(l.idioma).nombre)}</span>${l.gradeo ? chapaDeGradeoHtml(l.gradeo) : c ? chapaDeEstadoHtml(l.estado) : ''}${variante}</span></span>
    <span class="rc-precio">${euros(Number(l.precio) * l.unidades)}${l.unidades > 1 ? `<small>${l.unidades} × ${euros(Number(l.precio))}</small>` : ''}</span>`
  return `<li>${c ? `<a href="${escapeHtml(rutaDeCarta(c))}">${dentro}</a>` : `<div>${dentro}</div>`}</li>`
}

export function reciboHtml(r) {
  const t = r.tienda, el = new Date(r.el); const n = r.lineas.reduce((a, l) => a + l.unidades, 0)
  const perfil = { display_name: t.nombre, username: t.username, avatar_url: t.avatar_url }
  return `<header class="rc-tienda"><span class="rc-avatar" style="${avatarStyle(perfil)}">${t.avatar_url ? '' : escapeHtml(getInitial(t.nombre))}</span><b>${escapeHtml(t.nombre)}</b>${t.ciudad ? `<small>${escapeHtml(t.ciudad)}</small>` : ''}</header>
    <p class="rc-total"><strong>${euros(Number(r.total))}</strong><span>${n} ${n === 1 ? 'cosa' : 'cosas'} · ${escapeHtml(el.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }))}, ${el.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span></p>
    <ul class="rc-lineas">${r.lineas.map(lineaHtml).join('')}</ul>
    ${PAGOS[r.pago] ? `<p class="rc-pago">${icons.check(18)}<span>${PAGOS[r.pago]}</span></p>` : ''}
    <p class="rc-nota">Es un resumen de tu compra, no una factura.</p>`
}

const vacio = (titulo, texto) => `<div class="rc-vacio">${icons.receipt ? icons.receipt(40) : icons.fileText(40)}<b>${titulo}</b><p>${texto}</p></div>`
async function pintar() {
  const papel = document.getElementById('rcPapel'), pie = document.getElementById('rcPie'); if (!papel) return
  const t = ticketDe(location.search); let r = null, fallo = false
  if (t) { const q = await supabase.rpc('recibo_publico', { p_ticket: t }).then((x) => x, (error) => ({ error })); r = q.data; fallo = Boolean(q.error) }
  papel.removeAttribute('aria-busy')
  papel.innerHTML = r?.lineas?.length ? reciboHtml(r) : fallo ? vacio('No se ha podido cargar', 'Mira tu conexión y vuelve a abrirlo.') : vacio('Este recibo ya no está', 'Puede que la tienda haya deshecho la venta. Pregúntales a ellos.')
  pie.hidden = false
  pie.innerHTML = `${r?.tienda?.username ? `<a class="btn btn-primary" href="/tiendas/${encodeURIComponent(r.tienda.username)}">${icons.store(18)} Ver la tienda</a>` : ''}<a class="rc-marca" href="/">Poke<span>Doc</span></a>`
  if (r?.tienda) document.title = `Tu recibo de ${r.tienda.nombre} — PokeDoc`
}
pintar()
