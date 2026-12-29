// Los álbumes de una tienda para quien los mira (1745): la fila de tapas de su escaparate y el álbum abierto, que es donde
// llega quien escanea su QR. Lo monta js/perfil-tienda.js. Los datos son los del escaparate (`tienda_album_ver`): sin
// coste, sin lo oculto y sin precios si la tienda no los enseña. Tocar una carta abre su pop-up de siempre.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { icons } from './icons.js'
import { ICONOS_COLECCION } from './mi-coleccion/iconos.js'
import { rejillaDe } from './mi-coleccion/album-forma.js'
import { estilos, traerCartas, fotoHtml, nombreDe, precioCorto, hojaHtml, tapaHtml, dosPaginas, pasarConElDedo } from './tienda-album-hoja.js'
import { paginasDe, lugarDe, enlaceDeAlbum, cartasTexto } from './tienda-albumes-puro.js'

const est = { caja: null, tienda: null, cartas: null, abrirCarta: null, previa: false, lista: [], album: null, pagina: 0, alAbrir: null }

const filaDeTapas = (l) => `<ul class="tal-tira">${l.map((a) => `<li><button type="button" class="tal-album" data-pta-abrir="${escapeHtml(a.id)}">${tapaHtml(a, est.cartas)}<strong>${escapeHtml(a.nombre)}</strong><span>${cartasTexto(a.cartas)}</span></button></li>`).join('')}</ul>`

function enLaDireccion() {
  if (est.previa) return
  const u = new URL(location.href)
  if (est.album) u.searchParams.set('album', est.album.id)
  else u.searchParams.delete('album')
  history.replaceState(history.state, '', u.pathname + u.search + u.hash)
}

function pintarTapas() {
  est.caja.innerHTML = est.lista.length ? `<section class="tal-escaparate" aria-label="Sus álbumes"><h2>Sus álbumes</h2>${filaDeTapas(est.lista)}</section>` : ''
  est.caja.hidden = !est.lista.length
}

function celda(pos, h) {
  const l = lugarDe(pos, est.album.rejilla)
  if (!h) return { etiqueta: 'span', clase: 'libre', dentro: '' }
  const nombre = nombreDe(h, est.cartas)
  if (h.pasa === 'vendida') return { etiqueta: 'span', clase: 'vendida', dentro: `<span class="tal-vendida"><b>Vendida</b><span>${escapeHtml(nombre)}</span></span>` }
  const reservada = h.pasa === 'reservada'
  const precio = reservada ? 'Reservada' : est.album.precios === false ? '' : precioCorto(h.precio)
  const antes = h.precio_antes != null && h.precio != null && Number(h.precio_antes) > Number(h.precio)
  return {
    etiqueta: reservada ? 'span' : 'button type="button"',
    clase: `${reservada ? 'reservada' : ''}${h.de_tu_lista ? ' tuya' : ''}`,
    atributos: `aria-label="${escapeHtml(nombre)}${precio ? `, ${escapeHtml(precio)}` : ''}${h.de_tu_lista ? ', la buscas' : ''}. Fila ${l.fila}, hueco ${l.columna}"`,
    dentro: `${fotoHtml(h, est.cartas)}${precio ? `<span class="tal-precio${antes ? ' oferta' : ''}">${precio}</span>` : ''}${h.unidades > 1 ? `<span class="tal-uds">×${h.unidades}</span>` : ''}${h.de_tu_lista ? `<span class="tal-tuya" aria-hidden="true">${ICONOS_COLECCION.corazon(14)}</span>` : ''}`,
  }
}

function pintarHojas() {
  const a = est.album
  const total = paginasDe(a)
  const dos = dosPaginas()
  if (dos && est.pagina % 2) est.pagina -= 1
  const porPosicion = new Map(a.huecos.map((h) => [h.posicion, h]))
  const cuales = dos && est.pagina + 1 < total ? [est.pagina, est.pagina + 1] : [est.pagina]
  const hojas = est.caja.querySelector('.tal-hojas')
  hojas.dataset.tapa = a.tapa
  hojas.style.setProperty('--forma', (rejillaDe(a.rejilla).columnas * 245) / (rejillaDe(a.rejilla).filas * 342))
  hojas.classList.toggle('dos', dos && total > 1)
  hojas.innerHTML = cuales.map((p) => hojaHtml({ album: a, porPosicion, pagina: p, celda })).join('')
  est.caja.querySelector('.tal-pie').innerHTML = total > 1 ? `<button type="button" class="tal-redondo" data-pta-pasar="-1" aria-label="Página anterior" ${est.pagina === 0 ? 'disabled' : ''}>${icons.chevronLeft(22)}</button>
    <p><b>${cuales.length > 1 ? `Páginas ${cuales[0] + 1} y ${cuales[1] + 1}` : `Página ${cuales[0] + 1}`} de ${total}</b></p>
    <button type="button" class="tal-redondo" data-pta-pasar="1" aria-label="Página siguiente" ${cuales.at(-1) >= total - 1 ? 'disabled' : ''}>${icons.chevronRight(22)}</button>` : ''
}

function pasar(cuanto) {
  const va = est.pagina + cuanto * (dosPaginas() ? 2 : 1)
  if (va < 0 || va >= paginasDe(est.album)) return
  est.pagina = va
  pintarHojas()
}

async function abrir(id) {
  const { data: a, error } = await supabase.rpc('tienda_album_ver', { p_album: id }).then((r) => r, (e) => ({ error: e }))
  if (error || !a || a.tienda_id !== est.tienda.id) {
    showToast('Ese álbum ya no está. Mira todo lo que tiene la tienda.', 'info')
    est.album = null
    enLaDireccion()
    est.alAbrir?.(false)
    pintarTapas()
    return false
  }
  await traerCartas(a.huecos, est.cartas)
  // Las páginas del final sin nada no se enseñan: quien mira no tiene por qué pasar hojas en blanco.
  const { porPagina } = rejillaDe(a.rejilla)
  a.paginas = Math.max(1, Math.floor(Math.max(0, ...a.huecos.map((h) => h.posicion)) / porPagina) + 1)
  est.album = a
  est.pagina = 0
  // Si busca alguna y no está en la primera página, se abre por donde está.
  const primera = a.huecos.filter((h) => h.de_tu_lista).map((h) => Math.floor(h.posicion / porPagina))[0]
  if (primera) est.pagina = primera
  enLaDireccion()
  est.alAbrir?.(true)
  const otros = est.lista.filter((x) => x.id !== a.id)
  est.caja.hidden = false
  est.caja.innerHTML = `<section class="tal-publico" aria-labelledby="talNombre">
      <div class="tal-cab tal-cab-album"><button type="button" class="tal-redondo" data-pta-cerrar aria-label="Toda la tienda">${icons.chevronLeft(22)}</button>
        <div class="tal-titulo"><h2 id="talNombre">${escapeHtml(a.nombre)}</h2><p>${cartasTexto(a.cartas)}${a.de_tu_lista ? ` · <span class="tal-buscas">${ICONOS_COLECCION.corazon(14)} Buscas ${a.de_tu_lista}</span>` : ''}</p></div>
        ${est.previa ? '' : `<button type="button" class="tal-redondo" data-pta-compartir aria-label="Compartir el álbum">${icons.share(20)}</button>`}</div>
      <div class="tal-hojas"></div><div class="tal-pie"></div>
      ${otros.length ? `<div class="tal-escaparate"><h2>Más álbumes</h2>${filaDeTapas(otros)}</div>` : ''}
    </section>`
  pintarHojas()
  pasarConElDedo(est.caja.querySelector('.tal-hojas'), pasar)
  return true
}

// `alAbrir(true|false)`: el escaparate esconde o enseña el resto de la tienda.
export async function montarAlbumesPublicos({ caja, tienda, cartas, abrirCarta, previa = false, album = null, alAbrir = null }) {
  Object.assign(est, { caja, tienda, cartas, abrirCarta, previa, alAbrir, album: null, lista: [] })
  // Sin la migración no hay función: ni tapas ni aviso.
  const { data, error } = await supabase.rpc('tienda_albumes_publicos', { p_tienda: tienda.id }).then((r) => r, (e) => ({ error: e }))
  est.lista = error || !Array.isArray(data) ? [] : data
  if (!est.lista.length && !album) return
  await Promise.all([estilos(), traerCartas(est.lista.flatMap((a) => a.muestra || []), cartas)])
  caja.addEventListener('click', (e) => {
    const t = (s) => e.target.closest(s)
    const a = t('[data-pta-abrir]')
    if (a) return abrir(a.dataset.ptaAbrir).then((si) => si && caja.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    if (t('[data-pta-cerrar]')) {
      est.album = null
      enLaDireccion()
      est.alAbrir?.(false)
      return pintarTapas()
    }
    const p = t('[data-pta-pasar]')
    if (p) return pasar(Number(p.dataset.ptaPasar))
    if (t('[data-pta-compartir]')) {
      const url = enlaceDeAlbum(tienda.username, est.album.id)
      if (navigator.share) return navigator.share({ title: est.album.nombre, url }).catch(() => {})
      return navigator.clipboard?.writeText(url).then(() => showToast('Enlace copiado.', 'success'), () => showToast(url, 'info'))
    }
    const h = t('[data-hueco]')
    const carta = h && est.album?.huecos.find((x) => x.posicion === Number(h.dataset.hueco) && !x.pasa)
    if (carta) return est.abrirCarta(carta)
  })
  matchMedia('(min-width: 1000px)').addEventListener('change', () => { if (est.album) pintarHojas() })
  if (album) await abrir(album)
  else pintarTapas()
}
