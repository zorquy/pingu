import { escapeHtml } from '../app.js'
import { showToast } from '../toast.js'
import { icons } from '../icons.js'
import { atributosDeEscaneo, cadenaDeEscaneo } from '../escaneo-carta.js'
import { nombreDeSet } from '../catalogo-series.js'
import { ESTADO_POR_DEFECTO } from '../cardmarket.js'
import { tieneCJK, variantesDeMarcas } from '../texto.js'
import * as datos from './datos.js'
import { comoDeshacer } from './deshacer.js'
import { hojaInyectada } from '../hoja.js'

const $ = (id) => document.getElementById(id)

// Lo compartido con mi-coleccion.js llega aquí (ver `ctxEscaner` allí).
let ctx = null
let hojaLista = Promise.resolve()
export function montar(c) {
  ctx = c
  hojaLista = hojaInyectada('css/mc-escaner.css')
  enganchar()
}

let escaner = null
let camara = null

export async function abrirEscaner() {
  const caja = $('mcEscanerCaja')
  if (!caja) return
  await hojaLista
  const ayuda = $('mcEscanerAyuda')
  try {
    escaner = escaner || (await import('./escaner.js'))
  } catch {
    showToast('No se ha podido cargar el escáner.', 'error')
    return
  }
  const sel = $('mcEscanerIdioma')
  if (sel) {
    sel.innerHTML = escaner.IDIOMAS_ESCANER
      .map((i) => `<option value="${i.id}">${escapeHtml(i.nombre)}</option>`)
      .join('')
    const clave = ctx.claveDeIdioma('mc-escaner-idioma')
    const porDefecto = escaner.IDIOMAS_ESCANER.some((i) => i.id === ctx.idiomaDeLaVista())
      ? ctx.idiomaDeLaVista()
      : sel.value
    sel.value = porDefecto
    try {
      const guardado = localStorage.getItem(clave)
      if (guardado && escaner.IDIOMAS_ESCANER.some((i) => i.id === guardado)) sel.value = guardado
    } catch {
      // Ventana privada: se queda el del catálogo y ya está.
    }
    sel.onchange = () => {
      try {
        localStorage.setItem(clave, sel.value)
      } catch {
        // Lo mismo: no poder recordarlo no impide escanear.
      }
    }
  }
  if (!caja.open) caja.showModal()
  if (ayuda) ayuda.textContent = 'Pidiendo permiso para la cámara…'
  try {
    camara = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    })
  } catch (err) {
    const nombre = String(err?.name || '')
    if (ayuda) {
      ayuda.textContent = nombre === 'NotAllowedError'
        ? 'Has dicho que no a la cámara. Dale permiso en el candado de la barra de direcciones, o elige una foto con «Desde tus fotos».'
        : nombre === 'NotFoundError'
          ? 'Este aparato no tiene cámara: elige una foto con «Desde tus fotos».'
          : 'No se ha podido abrir la cámara. Puedes elegir una foto con «Desde tus fotos».'
    }
    $('mcEscanerDisparo')?.setAttribute('disabled', '')
    return
  }
  const video = $('mcEscanerVideo')
  video.srcObject = camara
  await video.play().catch(() => null)
  $('mcEscanerDisparo')?.removeAttribute('disabled')
  if (ayuda) ayuda.textContent = 'Encuadra la carta dentro del marco'
}

export const CACHE_COMPARTIDO = 'pokedoc-compartido'
export async function leerCompartida() {
  let foto = null
  try {
    const c = await caches.open(CACHE_COMPARTIDO)
    const r = await c.match('/__compartido/foto')
    if (r) foto = new File([await r.blob()], 'compartida', { type: r.headers.get('content-type') || 'image/jpeg' })
    await c.delete('/__compartido/foto')
  } catch {
    // Sin la caché (un navegador sin service worker): no hay foto que leer.
  }
  await abrirEscaner()
  if (foto) await leerFotos([foto])
  else showToast('No ha llegado la foto. Prueba a hacerla desde aquí.')
}

export function cerrarEscaner() {
  const caja = $('mcEscanerCaja')
  const video = $('mcEscanerVideo')
  if (camara) {
    for (const pista of camara.getTracks()) pista.stop()
    camara = null
  }
  if (video) video.srcObject = null
  if (caja?.open) caja.close()
  $('mcEscanerBandeja')?.classList.add('hidden')
  caja?.classList.remove('con-bandeja')
  enRafaga = { cartas: new Map(), hechas: 0 }
}

let enRafaga = { cartas: new Map(), hechas: 0 }

function pintarBandejaEscaner(lista) {
  const bandeja = $('mcEscanerBandeja')
  if (!bandeja) return
  bandeja.classList.remove('hidden')
  $('mcEscanerCaja')?.classList.add('con-bandeja')
  enRafaga.cartas = new Map(lista.map((c) => [c.id, c]))
  $('mcEscanerCandidatas').innerHTML = lista.length
    ? lista.map((c) => {
        const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
        const tengo = ctx.misLineasDe(c.id).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
        return `<div class="mc-escaner-candidata" data-carta="${escapeHtml(c.id)}">
          <button type="button" class="mc-escaner-cand-carta" data-escaner-abrir="${escapeHtml(c.id)}">
            <span class="mc-escaner-cand-foto">${escaneo ? `<img ${escaneo} alt="" width="40" height="56" loading="lazy" />` : ''}</span>
            <span class="mc-escaner-cand-texto"><b>${escapeHtml(ctx.nombreDe(c))}</b><small>${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} · ${escapeHtml(c.local_id)}${tengo ? ` · tienes ${tengo}` : ''}</small></span>
          </button>
          <button type="button" class="mc-escaner-mas" data-escaner-anadir="${escapeHtml(c.id)}" aria-label="Añadir ${escapeHtml(ctx.nombreDe(c))} a tu colección">+</button>
        </div>`
      }).join('')
    : '<p class="mc-escaner-nada">No la encuentro en el catálogo. Encuádrala otra vez, o cierra y búscala a mano.</p>'
}

function idiomaDeRafaga() {
  const leido = $('mcEscanerIdioma')?.value
  const vale = ctx.idiomasDeLaVista()
  if (vale.some((i) => i.id === leido)) return leido
  const recordado = $('mcTocarIdioma')?.value || ctx.idiomaDeLaVista()
  return vale.some((i) => i.id === recordado) ? recordado : vale[0]?.id || ctx.idiomaDeLaVista()
}

async function anadirDesdeEscaner(id, boton) {
  const c = enRafaga.cartas.get(id)
  if (!c || !ctx.sesion || !ctx.esMia) return
  const vs = ctx.variantesParaEditar(c, null)
  const linea = {
    card_id: c.id,
    idioma: idiomaDeRafaga(),
    estado: $('mcTocarEstado')?.value || ESTADO_POR_DEFECTO,
    variante: vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id || 'normal',
    cantidad: 1,
  }
  boton.disabled = true
  try {
    const nueva = await datos.anadir(ctx.sesion.user.id, linea, ctx.mercado)
    ctx.meterLinea(nueva, c)
    ctx.repintar()
    enRafaga.hechas++
    const plan = comoDeshacer(linea, nueva)
    const fila = boton.closest('.mc-escaner-candidata')
    const total = ctx.misLineasDe(c.id).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
    fila.querySelector('small').textContent = `${nombreDeSet(c.tcg_sets) || c.set_id} · ${c.local_id} · tienes ${total}`
    const hecho = document.createElement('button')
    hecho.type = 'button'
    hecho.className = 'mc-escaner-hecha'
    hecho.textContent = 'Deshacer'
    hecho.setAttribute('aria-label', `Deshacer: quitar la copia de ${ctx.nombreDe(c)} que acabas de añadir`)
    hecho.addEventListener('click', async () => {
      hecho.disabled = true
      if (await ctx.deshacerAnadida(plan, c, datos.deseosTachadosPor(nueva))) {
        enRafaga.hechas = Math.max(0, enRafaga.hechas - 1)
        hecho.replaceWith(boton)
        boton.disabled = false
        const resto = ctx.misLineasDe(c.id).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
        fila.querySelector('small').textContent = `${nombreDeSet(c.tcg_sets) || c.set_id} · ${c.local_id}${resto ? ` · tienes ${resto}` : ''}`
        $('mcEscanerAyuda').textContent = `Deshecho: ${ctx.nombreDe(c)} vuelve a como estaba.`
      } else hecho.disabled = false
    })
    boton.replaceWith(hecho)
    $('mcEscanerAyuda').textContent = `${ctx.nombreDe(c)} añadida · ${enRafaga.hechas === 1 ? 'una en esta ráfaga' : `${enRafaga.hechas} en esta ráfaga`}. Encuadra la siguiente.`
  } catch (err) {
    $('mcEscanerAyuda').textContent = err.message
    boton.disabled = false
  }
}

let leyendo = false

async function dispararEscaner() {
  if (leyendo || !escaner) return
  const video = $('mcEscanerVideo')
  const marco = $('mcEscanerMarco')
  const lienzo = $('mcEscanerLienzo')
  const ayuda = $('mcEscanerAyuda')
  const boton = $('mcEscanerDisparo')
  const franjas = escaner.recortarFranjas(video, marco, lienzo)
  if (!franjas) {
    if (ayuda) ayuda.textContent = 'No he podido leer la imagen. Inténtalo otra vez.'
    return
  }
  leyendo = true
  boton?.setAttribute('disabled', '')
  if (ayuda) ayuda.textContent = 'Leyendo la carta…'
  try {
    const r = await leerYBuscar(franjas)
    if (r.aviso) {
      if (ayuda) ayuda.textContent = r.aviso
      return
    }
    showToast(`He leído: ${r.nombreLeido}${r.aflojado}`)
    if (ayuda) ayuda.textContent = `He leído: ${r.nombreLeido}${r.aflojado}`
    pintarBandejaEscaner(r.lista)
  } catch {
    if (ayuda) ayuda.textContent = 'No he podido conectar. Mira tu conexión.'
  } finally {
    leyendo = false
    boton?.removeAttribute('disabled')
  }
}

const MAX_FOTOS = 12

function imagenDeFichero(f) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(f).catch(() => imagenPorUrl(f))
  return imagenPorUrl(f)
}
function imagenPorUrl(f) {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(f)
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null) }
    img.src = url
  })
}

async function leerFotos(ficheros) {
  const lista = [...(ficheros || [])].filter((f) => /^image\//.test(f.type || 'image/')).slice(0, MAX_FOTOS)
  if (leyendo || !lista.length) return
  try {
    escaner = escaner || (await import('./escaner.js'))
  } catch {
    showToast('No se ha podido cargar el escáner.', 'error')
    return
  }
  const lienzo = $('mcEscanerLienzo')
  const ayuda = $('mcEscanerAyuda')
  const botones = [$('mcEscanerDisparo'), $('mcEscanerFotos')]
  leyendo = true
  for (const b of botones) b?.setAttribute('disabled', '')
  const encontradas = []
  let sinCarta = 0
  let sinRed = false
  try {
    for (const [i, f] of lista.entries()) {
      if (ayuda) ayuda.textContent = lista.length > 1 ? `Leyendo la foto ${i + 1} de ${lista.length}…` : 'Leyendo la foto…'
      const img = await imagenDeFichero(f)
      const ancho = img?.naturalWidth || img?.width
      const alto = img?.naturalHeight || img?.height
      const marco = img && escaner.marcoEnLaFoto(ancho, alto)
      const franjas = marco && escaner.recortarFranjasDe(img, marco, lienzo)
      img?.close?.()
      if (!franjas) { sinCarta++; continue }
      const r = await leerYBuscar(franjas).catch(() => { sinRed = true; return null })
      if (!r || r.aviso || !r.lista.length) { sinCarta++; continue }
      encontradas.push(r.lista[0])
    }
  } finally {
    leyendo = false
    for (const b of botones) b?.removeAttribute('disabled')
    if (!camara) $('mcEscanerDisparo')?.setAttribute('disabled', '')
  }
  const unicas = [...new Map(encontradas.map((c) => [c.id, c])).values()]
  pintarBandejaEscaner(unicas)
  const n = lista.length
  const texto = sinRed && !encontradas.length
    ? 'No he podido conectar. Mira tu conexión.'
    : `${n === 1 ? (encontradas.length ? 'He leído la foto' : 'No he reconocido ninguna carta en la foto') : `${encontradas.length} de ${n} fotos con su carta`}${sinCarta && n > 1 ? ` · en ${sinCarta} no la he reconocido (mejor la carta sola, de frente)` : ''}${encontradas.length ? '. Toca «+» para añadir cada una.' : ''}`
  if (ayuda) ayuda.textContent = texto
  showToast(texto)
}

async function leerYBuscar(franjas) {
  const res = await fetch('/.netlify/functions/leer-carta', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ nombre: franjas.nombre, codigo: franjas.codigo, idioma: $('mcEscanerIdioma')?.value || 'es' }),
  })
  const datos = await res.json().catch(() => ({}))
  if (!res.ok) {
    return { aviso: datos.sinConfigurar && datos.detalle ? `${datos.error} ${datos.detalle}` : datos.error || 'No he podido leer la carta.' }
  }
  const nombreLeido = escaner.nombreDeLaFranja(datos?.textos?.nombre)
  if (!nombreLeido) return { aviso: 'No he reconocido el nombre. Acerca más la carta.' }
  const idiomaCarta = $('mcEscanerIdioma')?.value || 'es'
  const juicio = escaner.pareceNombreDeCarta(nombreLeido, idiomaCarta)
  if (!juicio.vale) {
    return {
      aviso: juicio.porque === 'pantalla'
        ? `He leído «${nombreLeido}»: eso es una pantalla, no una carta. Encuadra solo la carta dentro del marco.`
        : `He leído «${nombreLeido}», que no parece el nombre de una carta japonesa. Encuadra solo la carta, o cambia el idioma si no es japonesa.`,
    }
  }
  const numero = escaner.numeroDeLaFranja(datos?.textos?.codigo)
  ctx.cambiarPestania('buscar')
  const campo = $('mcBuscarTodo')
  campo.value = numero ? `${nombreLeido} ${numero}` : nombreLeido
  await ctx.buscarEnTodo()
  let aflojado = numero ? '' : ' · no he podido leer el número'
  if (numero && !$('mcBuscarResultados').querySelector('.mc-resultado')) {
    campo.value = nombreLeido
    await ctx.buscarEnTodo()
    aflojado = ` · el nº ${numero} no casaba con ninguna`
  }
  if (!$('mcBuscarResultados').querySelector('.mc-resultado')) {
    const palabras = nombreLeido.split(/\s+/).filter((p) => p.length >= 2)
    const masLarga = palabras.length > 1 ? palabras.reduce((a, b) => (b.length > a.length ? b : a)) : null
    if (masLarga) {
      campo.value = masLarga
      await ctx.buscarEnTodo()
      aflojado += ' · he buscado solo por la palabra más larga'
    }
  }
  if (!$('mcBuscarResultados').querySelector('.mc-resultado') && tieneCJK(nombreLeido)) {
    const variantes = variantesDeMarcas(nombreLeido)
    if (variantes.length > 1) {
      campo.value = nombreLeido
      await ctx.buscarEnTodo({ variantes })
      if ($('mcBuscarResultados').querySelector('.mc-resultado')) {
        aflojado += ' · puede que se perdiera algún dakuten, he probado las variantes'
      }
    }
  }
  const hay = $('mcBuscarResultados').querySelector('.mc-resultado')
  return { nombreLeido, aflojado, lista: hay ? ctx.ultimaBusqueda.slice(0, 3) : [] }
}

function enganchar() {
  $('mcEscanerVer')?.addEventListener('click', () => cerrarEscaner())
  $('mcEscanerCandidatas')?.addEventListener('click', (e) => {
    const mas = e.target.closest('[data-escaner-anadir]')
    if (mas) return void anadirDesdeEscaner(mas.dataset.escanerAnadir, mas)
    const abrir = e.target.closest('[data-escaner-abrir]')
    const c = abrir && enRafaga.cartas.get(abrir.dataset.escanerAbrir)
    if (c) ctx.abrirAnadir(c.id)
  })
  $('mcEscanerCerrar')?.addEventListener('click', cerrarEscaner)
  $('mcEscanerDisparo')?.addEventListener('click', () => void dispararEscaner())
  // Desde tus fotos (754): el botón abre el selector de la galería.
  for (const i of document.querySelectorAll('[data-icono-escaner]')) i.innerHTML = icons[i.dataset.iconoEscaner]?.(20) || ''
  $('mcEscanerFotos')?.addEventListener('click', () => $('mcEscanerFicheros')?.click())
  $('mcEscanerFicheros')?.addEventListener('change', (e) => {
    const ficheros = [...(e.target.files || [])]
    e.target.value = ''
    void leerFotos(ficheros)
  })
  $('mcEscanerCaja')?.addEventListener('close', cerrarEscaner)
}
