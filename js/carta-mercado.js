import { escapeHtml, getSession, getInitial, avatarStyle, profileUrl } from './app.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { nombreDeCarta, nombreDeSet } from './catalogo-series.js'
import {
  IDIOMAS,
  ESTADOS,
  VARIANTES,
  IDIOMA_POR_DEFECTO,
  ESTADO_POR_DEFECTO,
  precioDe,
  idiomaDe,
  estadoDe,
  varianteDe,
} from './cardmarket.js'
import { tarjetasDePrecio, chapasDeImpresiones, chipDeIdiomaHtml, engancharVentasGradeadas } from './precio-vista.js'
import { preciosEnVivo, preciosGuardados, lineasDeCarta, anadir, actualizar, borrar, tieneCifras, versionesDeCartas, pedirVersionesAhora, alTacharDeseos, deseosTachadosPor } from './mi-coleccion/datos.js'
import { precioDeFila, precioParaIdioma, idiomasParaAnadirEn, versionesDeLosIdiomas, idiomasDeLaVersion, idiomaDePrecioDelSet } from './cardmarket.js'
import { idiomasDeSet, reglasDeVersiones, sinReglas, hayReglas } from './idiomas-de-set.js'
import { engancharAvisos } from './avisos-precio.js'
import * as laQuiero from './la-quiero.js'
import { deseosDeCarta } from './mi-coleccion/cambios.js'
import { supabase } from './supabase.js'
import { variantesDeCarta, versionDeVariante, TODAS, seSabenVariantes, corregirVersionesImposibles } from './mi-coleccion/variantes.js'
import { montarEleccion } from './mi-coleccion/elegir-version.js'
import { especiesPorNombres, especiePorDex } from './pokedex-especies.js'
import { atributosDeRango } from './rangos.js'
import { segmentar } from './mi-coleccion/segmentado.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'

// El oyente de «La quiero» de la ficha pintada (1063).
let quitarOyenteDeTachar = null

const $ = (id) => document.getElementById(id)
const MERCADO = 'WEST'
const CLAVE_IDIOMA = 'mcTocarIdioma-es'

function variantesDe(carta, v, siNoSeSabe = undefined, versiones = []) {
  return variantesDeCarta({ ...carta, variants: v, versiones }, siNoSeSabe).map((x) => ({ id: x.nuestro, nombre: x.nombre }))
}

const idiomasDeCarta = () => IDIOMAS.filter((i) => !['ja', 'ko', 'zh', 'nl'].includes(i.id))

function idiomaRecordado(idiomas) {
  try {
    const guardado = localStorage.getItem(CLAVE_IDIOMA)
    if (guardado && idiomas.some((i) => i.id === guardado)) return guardado
  } catch {}
  return idiomas.some((i) => i.id === IDIOMA_POR_DEFECTO) ? IDIOMA_POR_DEFECTO : idiomas[0]?.id
}

function recordarIdioma(id) {
  try { localStorage.setItem(CLAVE_IDIOMA, id) } catch {}
}

function opciones(lista, activo) {
  return lista.map((o) => `<option value="${escapeHtml(o.id)}"${o.id === activo ? ' selected' : ''}>${escapeHtml(o.nombre)}</option>`).join('')
}

function enlaceDeEspecie(carta) {
  const dexes = especiesPorNombres(carta?.name, carta?.name_es, carta?.name_en)
  if (dexes.length !== 1) return ''
  const nombre = especiePorDex(dexes[0])
  if (!nombre) return ''
  return `<a class="link-btn carta-mercado-ir" href="/mi-coleccion?ver=pokedex&amp;dex=${dexes[0]}">Todas las cartas de ${escapeHtml(nombre)}</a>`
}

const senasDe = (l) => {
  const p = [idiomaDe(l.idioma).nombre, estadoDe(l.estado).id]
  if (l.variante && l.variante !== 'normal') p.push(varianteDe(l.variante).nombre)
  return p.join(' · ')
}

function colocarPrecioAlLado(caja) {
  if (caja.dataset.colocado) return
  caja.dataset.colocado = '1'
  const pc = window.matchMedia('(min-width: 1100px)')
  const sitio = document.createComment(' el precio, en el móvil ')
  caja.after(sitio)
  const colocar = () => {
    const datos = document.querySelector('#cartaNucleo .carta-datos')
    if (pc.matches && datos) datos.prepend(caja)
    else sitio.before(caja)
    caja.classList.toggle('carta-mercado-al-lado', pc.matches && Boolean(datos))
  }
  colocar()
  pc.addEventListener('change', colocar)
}

let dobleToqueMontado = false
export async function pintarMercado(carta) {
  const caja = $('cartaMercado')
  if (!caja || !carta?.id) return
  const [vivo, guardadas, versiones] = await Promise.all([preciosEnVivo(carta.id), preciosGuardados([carta.id]).catch(() => new Map()), versionesDeCartas([carta.id]).catch(() => [])])
  const guardada = guardadas.get(carta.id) || null
  const listaDeVariantes = variantesDe(carta, vivo?.variants ?? carta.variants, undefined, versiones)
  const variantes = listaDeVariantes.map((v) => v.id)
  const variantesParaAnadir = variantesDe(carta, vivo?.variants ?? carta.variants, TODAS, versiones).map((v) => v.id)
  const seSabe = seSabenVariantes({ ...carta, variants: vivo?.variants ?? carta.variants, versiones })
  const idiomas = idiomasDeCarta()
  const estado = { idioma: idiomaRecordado(idiomas), estado: ESTADO_POR_DEFECTO, variante: variantes[0] }
  let ultimoPrecio = null
  const nombre = nombreDeCarta(carta)

  caja.innerHTML = `
    <h2 class="section-title">Precio <small>Cardmarket · mínimo Near Mint</small></h2>
    <div class="carta-mercado">
      <select id="cmIdioma" class="pv-select-oculto" aria-label="Idioma" tabindex="-1">${opciones(idiomas, estado.idioma)}</select>
      <select id="cmVariante" class="pv-select-oculto" aria-label="Versión" tabindex="-1">${opciones(listaDeVariantes, estado.variante)}</select>
      <div id="cmPrecios"></div>
      <p class="carta-mercado-aviso" id="cmAvisoSitio"></p>
      <!-- Comparar con otra (735): un diálogo, js/carta-comparar.js. -->
      <button type="button" class="link-btn carta-comparar-abrir" id="cmComparar">${icons.layers(16)}<span>Comparar con otra carta</span></button>
      <!-- En tus álbumes (1052): js/en-tus-albumes.js, con sesión. -->
      <section class="carta-albumes eta-caja hidden" id="cmAlbumes" aria-label="En tus álbumes"></section>
      <!-- El histórico (643): lo pinta js/carta-historial.js por import()
           al tener el precio; sin filas no se ve. -->
      <div class="carta-historial hidden" id="cmHistorial"></div>
      <!-- Quién da ESTA carta (376), sin cuenta también: es el escaparate. -->
      <div class="carta-cambios hidden" id="cmCambios"></div>
      <div class="carta-mercado-pie">${enlaceDeEspecie(carta)}</div>
    </div>`
  caja.classList.remove('hidden')
  colocarPrecioAlLado(caja)

  const pintarPrecio = () => {
    const reverse = estado.variante === 'reverse'
    const enVivo = precioDe(vivo?.pricing, { reverse, variante: estado.variante })
    // Una versión de TCGGO (862) tiene su propia fila de precio.
    const version = versionDeVariante({ versiones }, estado.variante)
    const guardado = version ? precioDeFila(!version.cm_id_product && version.link_cm ? { ...version, cm_url: version.link_cm } : version, { reverse: false, variante: 'normal' }) : precioDeFila(guardada, { reverse, variante: estado.variante })
    const precio = tieneCifras(guardado) ? guardado : tieneCifras(enVivo) ? enVivo : guardado || enVivo
    ultimoPrecio = precio
    $('cmPrecios').innerHTML = chapasDeImpresiones(listaDeVariantes, estado.variante, { pulsables: true, precio, idioma: estado.idioma }) + tarjetasDePrecio(precio, {
      idioma: estado.idioma, estado: estado.estado, variante: estado.variante, nombre, tcgplayerId: carta.tp_id_product_propio || null,
      rotuloActivo: estado.deTuCopia ? 'tu copia' : 'tu idioma', idiomasDelSet,
    })
    // Las últimas ventas de gradeadas, al abrir «Gradeadas» (1364).
    engancharVentasGradeadas($('cmPrecios'), carta.id)
    fotoDeVersion()
  }
  function fotoDeVersion() {
    const img = document.querySelector('#cartaNucleo .carta-scan img')
    if (!img) return
    if (img.dataset.fotoCarta === undefined) img.dataset.fotoCarta = img.getAttribute('src') || ''
    const quiere = versionDeVariante({ versiones }, estado.variante)?.imagen || img.dataset.fotoCarta
    if (quiere && img.getAttribute('src') !== quiere) img.setAttribute('src', quiere)
  }
  // Los idiomas en los que salió su set (911): llegan después y repintan.
  let idiomasDelSet = null
  pintarPrecio()
  void pedirVersionesAhora(carta.id, carta.market || MERCADO, { filas: versiones }).then((nuevas) => {
    if (!nuevas?.length) return
    for (const n of nuevas) {
      const i = versiones.findIndex((v) => v.tcggo_id === n.tcggo_id)
      if (i >= 0) versiones[i] = n
      else versiones.push(n)
    }
    pintarPrecio()
  }).catch(() => {})
  void idiomasDeSet(carta.set_id, carta.market || MERCADO).then((lista) => {
    if (!lista?.length) return
    idiomasDelSet = lista
    const otro = estado.deTuCopia ? estado.idioma : idiomaDePrecioDelSet(estado.idioma, lista)
    if (otro !== estado.idioma) {
      estado.idioma = otro
      if ($('cmIdioma')) $('cmIdioma').value = otro
      repintarHistorial?.()
    }
    pintarPrecio()
  }).catch(() => {})
  $('cmPrecios').addEventListener('click', (e) => {
    const b = e.target.closest('.pv-impresion[data-variante]')
    if (!b || !variantes.includes(b.dataset.variante)) return
    $('cmVariante').value = b.dataset.variante
    $('cmVariante').dispatchEvent(new Event('change'))
  })

  $('cmComparar').addEventListener('click', () => {
    import('./carta-comparar.js').then((m) => m.abrirComparar(carta, { idioma: estado.idioma })).catch(() => showToast('No se ha podido abrir la comparación.', 'error'))
  })

  let repintarHistorial = null
  import('./carta-historial.js')
    .then(({ montarHistorial, cargadorDeMarcas }) => montarHistorial($('cmHistorial'), carta.id, () => estado.idioma, { marcas: cargadorDeMarcas(supabase, carta.market || MERCADO), ...(window.matchMedia?.('(min-width: 1100px)').matches ? { alto: 104 } : {}) }))
    .then((r) => { repintarHistorial = r })
    .catch(() => {})

  for (const [id, campo] of [['cmIdioma', 'idioma'], ['cmVariante', 'variante']]) {
    $(id)?.addEventListener('change', (e) => {
      estado[campo] = e.target.value
      if (campo === 'idioma') {
        // Elegido a mano, ya no es «el de tu copia» (lo pone montarAcciones).
        if (!e.detail?.deTuCopia) {
          estado.deTuCopia = false
          recordarIdioma(estado.idioma)
        }
      }
      pintarPrecio()
      if (campo === 'idioma') repintarHistorial?.()
    })
  }

  pintarQuienLaDa(carta)

  // ── Las acciones bajo la carta ──
  const sesion = await getSession().catch(() => null)
  montarAcciones(carta, sesion, { idiomas, variantes: variantesParaAnadir, seSabe, estado, precioActual: () => precioParaIdioma(ultimoPrecio, estado.idioma)?.valor ?? null, paraDesear: { ...carta, variants: vivo?.variants ?? carta.variants, versiones } })
}

function montarAcciones(carta, sesion, { idiomas, variantes, seSabe = true, estado, precioActual, paraDesear = carta }) {
  const figura = document.querySelector('#cartaNucleo .carta-scan')
  if (!figura || $('cartaAcciones')) return
  const volver = `/auth.html?volver=${encodeURIComponent(location.pathname)}`
  const buscarla = `/mi-coleccion?ver=buscar&q=${encodeURIComponent(nombreDeCarta(carta) || carta.name || '')}`
  const redondos = `<span class="carta-redondos">${sesion ? `<button type="button" class="mc-ficha-redondo mc-ficha-quiero hidden" id="cmQuiero" aria-pressed="false" title="La quiero"><i aria-hidden="true">${laQuiero.corazon(20)}</i><span class="sr-only">La quiero</span></button>` : ''}${sesion ? `<button type="button" class="mc-ficha-redondo mc-ficha-doy hidden" id="cmDoy" aria-pressed="false" title="La doy"><i aria-hidden="true">${icons.arrowLeftRight(20)}</i><b class="mc-doy-cuenta" hidden></b><span class="sr-only">La doy</span></button>` : ''}<button type="button" class="mc-ficha-redondo" id="cmCompartir" title="Compartir" aria-label="Compartir la carta"><i aria-hidden="true">${icons.share(20)}</i></button></span>`
  figura.insertAdjacentHTML('beforeend', sesion
    ? `<div class="carta-acciones mc-sin-copias" id="cartaAcciones" data-esperando>
        <span class="carta-pasos">
          <button type="button" class="mc-paso hidden" id="cmMenos" aria-label="Una copia menos">−</button>
          <a class="mc-paso-centro hidden" id="cmEditar" href="${escapeHtml(buscarla)}"><b id="cmTienes"></b><span>Editar</span></a>
          <button type="button" class="mc-paso mc-ficha-mas" id="cmAnadir" aria-label="Añadir a mi colección"><i aria-hidden="true">+</i><span class="mc-mas-texto">Añadir a mi colección</span></button>
        </span>
        ${redondos}
      </div><button type="button" class="mc-enlace-chico carta-anadir-otra hidden" id="cmAnadirOtra"><i aria-hidden="true">+</i><span>Añadir otra copia<span class="carta-otra-largo"> (otro idioma, estado…)</span></span></button>`
    : `<div class="carta-acciones mc-sin-copias" id="cartaAcciones">
        <span class="carta-pasos"><a class="mc-paso mc-ficha-mas" href="${escapeHtml(volver)}"><i aria-hidden="true">+</i><span class="mc-mas-texto">Añadir a mi colección</span></a></span>
        ${redondos}
      </div>`)
  $('cmAvisoSitio')?.insertAdjacentHTML('beforeend', sesion
    ? `<button type="button" class="mc-enlace-chico" id="cmAviso" data-aviso="${escapeHtml(carta.id)}"><i aria-hidden="true">${icons.bell(16)}</i><span>Avísame si baja</span></button>`
    : `<a class="mc-enlace-chico" href="${escapeHtml(volver)}"><i aria-hidden="true">${icons.bell(16)}</i><span>Avísame si baja</span></a>`)
  $('cmCompartir')?.addEventListener('click', async () => {
    const boton = $('cmCompartir')
    boton.disabled = true
    try {
      const { compartirCarta } = await import('./carta-imagen.js')
      const tengo = sesion ? mias.reduce((n, l) => n + (Number(l.cantidad) || 0), 0) : null
      await compartirCarta({ carta, valor: precioActual(), tengo })
    } finally {
      boton.disabled = false
    }
  })
  if (!sesion) return

  // En tus álbumes (1052), la misma pieza que la ficha de Mi colección.
  import('./en-tus-albumes.js').then((m) => m.pintarEnTusAlbumes($('cmAlbumes'), { carta, userId: sesion.user.id })).catch(() => {})

  engancharAvisos($('cmAvisoSitio'), () => ({ market: carta.market || MERCADO, idioma: estado.idioma, precio: precioActual() }))

  let deseos = null
  deseosDeCarta(sesion.user.id, carta.id).then((filas) => {
    deseos = filas
    laQuiero.pintarLoseta($('cmQuiero'), carta.id, deseos)
  }).catch(() => {})
  $('cmQuiero')?.addEventListener('click', async () => {
    const b = $('cmQuiero')
    if (!Array.isArray(deseos)) return
    // El corazón cambia ya (899); si la base dice que no, vuelve.
    try {
      deseos = await laQuiero.alternar({ userId: sesion.user.id, cardId: carta.id, deseos, carta: paraDesear, alCambiar: (d) => laQuiero.pintarLoseta(b, carta.id, d) })
    } catch (err) {
      showToast(err.message, err.yaEstaba ? 'info' : 'error')
    }
    laQuiero.pintarLoseta(b, carta.id, deseos)
  })
  if (!dobleToqueMontado) {
    dobleToqueMontado = true
    import('./doble-toque.js').then(({ dobleToque, corazonEn }) => dobleToque(document, '.carta-scan', (el, x, y) => {
      const q = document.getElementById('cmQuiero')
      if (!q || q.classList.contains('hidden')) return
      corazonEn(x, y)
      if (q.getAttribute('aria-pressed') !== 'true') q.click()
    }, { tambienFotos: true })).catch(() => {})
  }
  quitarOyenteDeTachar?.()
  quitarOyenteDeTachar = alTacharDeseos((filas) => {
    if (!Array.isArray(deseos)) return
    const fuera = new Set(filas.map((f) => f.id))
    deseos = deseos.filter((d) => !fuera.has(d.id))
    laQuiero.pintarLoseta($('cmQuiero'), carta.id, deseos)
  })

  let mias = []
  let idiomaPuesto = false
  const refrescarTengo = async () => {
    try {
      // La «normal» que esta carta no tiene es su versión (927).
      mias = corregirVersionesImposibles(await lineasDeCarta(sesion.user.id, carta.id), () => carta)
    } catch {
      // Sin la migración no hay colección: el botón lo dirá al pulsarlo.
      mias = []
    }
    if (!$('cartaAcciones') || !$('cmAnadir')) return
    const n = mias.reduce((a, l) => a + (Number(l.cantidad) || 0), 0)
    const con = n > 0
    $('cartaAcciones').classList.toggle('mc-sin-copias', !con)
    $('cartaAcciones').removeAttribute('data-esperando')
    $('cmEditar')?.classList.toggle('hidden', !con)
    $('cmMenos')?.classList.toggle('hidden', !con)
    $('cmAnadirOtra')?.classList.toggle('hidden', !con)
    const tienes = $('cmTienes')
    if (tienes) tienes.textContent = con ? `Tienes ${n}` : ''
    pintarDoy($('cmDoy'), mias)
    const mas = $('cmAnadir')
    mas.setAttribute('aria-label', con ? 'Una copia más, igual que la tuya' : 'Añadir a mi colección')
    mas.title = con ? 'Una copia más, igual que la tuya' : 'Añadir a mi colección'
    const primera = laQueSuma()
    if (primera && !idiomaPuesto && idiomas.some((i) => i.id === primera.idioma)) {
      idiomaPuesto = true
      estado.deTuCopia = true
      const sel = $('cmIdioma')
      if (sel) {
        sel.value = primera.idioma
        sel.dispatchEvent(new CustomEvent('change', { detail: { deTuCopia: true } }))
      }
    }
  }
  const laQueSuma = () => mias.find((l) => (l.variante || 'normal') === estado.variante && l.idioma === estado.idioma) || mias.find((l) => (l.variante || 'normal') === estado.variante) || mias[0] || null
  const tengoListo = refrescarTengo()

  const pasar = async (paso) => {
    const l = laQueSuma()
    if (!l) return
    const antes = Number(l.cantidad) || 0
    const total = mias.reduce((a, x) => a + (Number(x.cantidad) || 0), 0)
    if (antes + paso <= 0) {
      if (!window.confirm('¿Quitar esta carta de tu colección? No se puede deshacer.')) return
    }
    // Cambia ya (896) y se confirma después; si la base dice que no, vuelve.
    $('cmTienes').textContent = `Tienes ${Math.max(0, total + paso)}`
    try {
      if (antes + paso <= 0) await borrar(l.id)
      else await actualizar(l.id, { cantidad: antes + paso })
    } catch (err) {
      showToast(err.message || 'No se ha podido guardar.', 'error')
      await refrescarTengo()
      return
    }
    await refrescarTengo()
    if (paso < 0) return
    const { avisoConDeshacer } = await import('./mi-coleccion/deshacer.js')
    avisoConDeshacer({
      html: `<span><b>${escapeHtml(nombreDeCarta(carta) || carta.name || '')}</b>: una más · ya tienes ${total + paso}</span>`,
      alDeshacer: async () => {
        try {
          await actualizar(l.id, { cantidad: antes })
          showToast(`Deshecho: ${nombreDeCarta(carta)} vuelve a como estaba.`, 'success')
        } catch (err) {
          showToast(err.message || 'No se ha podido deshacer.', 'error')
        }
        await refrescarTengo()
      },
    })
  }
  const abrir = () => abrirAnadir(carta, sesion, { idiomas, variantes, seSabe, mias, alGuardar: refrescarTengo })
  $('cmAnadir').addEventListener('click', () => (laQueSuma() ? pasar(1) : abrir()))
  $('cmMenos').addEventListener('click', () => pasar(-1))
  $('cmAnadirOtra').addEventListener('click', abrir)
  // «La doy» (1582): sin copias, añadir ya dándola; con una que aún no das, un toque y
  // la das (con Deshacer); con varias o si ya la das, «¿Cuáles das?».
  $('cmDoy')?.addEventListener('click', async () => {
    await tengoListo
    if (!mias.length) return abrirAnadir(carta, sesion, { idiomas, variantes, seSabe, mias, alGuardar: refrescarTengo, darla: true })
    const dadas = mias.reduce((a, l) => a + (Number(l.cambio) || 0), 0)
    if (mias.length === 1 && !dadas) {
      const l = mias[0]
      l.cambio = 1
      pintarDoy($('cmDoy'), mias)
      try {
        await actualizar(l.id, { cambio: 1 })
      } catch (err) {
        showToast(err.message || 'No se ha podido guardar.', 'error')
        return refrescarTengo()
      }
      const { avisoConDeshacer } = await import('./mi-coleccion/deshacer.js')
      avisoConDeshacer({
        html: `<span><b>La das</b> · 1 copia (${escapeHtml(copiaCorta(l))})</span>`,
        alDeshacer: async () => {
          try { await actualizar(l.id, { cambio: 0 }) } catch (err) { showToast(err.message || 'No se ha podido deshacer.', 'error') }
          await refrescarTengo()
        },
      })
      return refrescarTengo()
    }
    abrirCualesDas(carta, mias, refrescarTengo)
  })
  if (location.hash === '#doy') {
    history.replaceState(null, '', location.pathname + location.search)
    tengoListo.finally(() => $('cmDoy')?.click())
  }
  if (location.hash === '#anadir') {
    history.replaceState(null, '', location.pathname + location.search)
    tengoListo.finally(abrir)
  }
}

let idiomasDeLaHoja = []
// La lista «¿Cuál tienes?» de la hoja (922), montada con la hoja.
let eleccionDeVersion = null
// Las versiones de la carta y las que su set no tuvo en cada idioma (956).
let hojaDeVersiones = { todas: [], reglas: sinReglas() }
function chipsDeAnadir(idiomas, puesto) {
  const variante = $('cmAdVariante')?.value || ''
  const valen = new Set(idiomasDeLaVersion(idiomas, hojaDeVersiones.todas, hojaDeVersiones.reglas, variante, hojaDeVersiones.carta?.id))
  const elegido = valen.has(puesto) ? puesto : idiomas.find((i) => valen.has(i.id))?.id
  const nombre = variante ? (hojaDeVersiones.todas.find((v) => v.id === variante)?.nombre || variante) : ''
  return idiomas.map((i) => chipDeIdiomaHtml(i, i.id === elegido, { noSalio: valen.has(i.id) ? '' : nombre })).join('')
}
const idiomaDeLaHoja = () => $('cmAdIdiomas').querySelector('.mc-idioma-chip.activo')?.dataset.idioma || idiomasDeLaHoja[0]?.id
const repintarIdiomas = () => { $('cmAdIdiomas').innerHTML = chipsDeAnadir(idiomasDeLaHoja, idiomaDeLaHoja()) }
// Si la hoja se abrió desde «La doy» (1582), el botón dice que la añades dándola.
let anadirDandola = false
function rotularGuardarCarta() {
  const n = Math.max(1, Math.min(999, Math.round(Number($('cmAdCantidad')?.value) || 1)))
  $('cmAdGuardar').textContent = anadirDandola ? (n === 1 ? 'Añadir y darla' : `Añadir ${n} y darlas`) : `Añadir ${n} ${n === 1 ? 'copia' : 'copias'}`
}
function dialogoDeAnadir() {
  let d = $('cmAdDialogo')
  if (d) return d
  document.body.insertAdjacentHTML('beforeend', `
    <dialog class="mc-bandeja mc-anadir-dialogo" id="cmAdDialogo" aria-labelledby="cmAdNombre">
      <form class="mc-ad-form" id="cmAdForm">
        <button type="button" class="mc-ad-tirador" id="cmAdCerrar" aria-label="Cerrar"></button>
        <div class="mc-ad-cabeza">
          <div class="mc-ad-carta" id="cmAdCarta"></div>
          <div class="mc-ad-cabeza-texto">
            <h2 class="mc-ad-nombre" id="cmAdNombre"></h2>
            <p class="mc-ad-set" id="cmAdSet"></p>
            <p class="mc-ad-tienes hidden" id="cmAdTienes"></p>
          </div>
        </div>
        <fieldset class="mc-ad-idiomas-caja">
          <legend>Idioma</legend>
          <div class="mc-idioma-chips" id="cmAdIdiomas" role="radiogroup" aria-label="Idioma de la copia"></div>
        </fieldset>
        <div class="vp-lista" id="cmAdElegir" hidden></div>
        <div class="vp-fija" id="cmAdVersionFija" hidden></div>
        <div class="mc-ad-campo"><span class="mc-ad-rotulo">Estado</span> <select id="cmAdEstado"></select></div>
        <div class="mc-ad-campo hidden" id="cmAdVarianteLabel"><span class="mc-ad-rotulo">Versión</span> <select id="cmAdVariante"></select></div>
        <div class="mc-ad-fila">
          <span class="mc-contador-mando">
            <button type="button" class="mc-contador-btn" data-paso="-1" aria-label="Una copia menos">−</button>
            <input type="number" id="cmAdCantidad" min="1" max="999" value="1" inputmode="numeric" aria-label="Copias" />
            <button type="button" class="mc-contador-btn" data-paso="1" aria-label="Una copia más">+</button>
          </span>
          <input type="text" id="cmAdCompra" inputmode="decimal" placeholder="Lo que pagaste (€)" aria-label="Lo que pagaste por copia (€), opcional" />
        </div>
        <button type="submit" class="btn-primary mc-ad-guardar" id="cmAdGuardar">Añadir 1 copia</button>
      </form>
    </dialog>`)
  d = $('cmAdDialogo')
  $('cmAdCerrar').addEventListener('click', () => d.close())
  d.addEventListener('click', (e) => { if (e.target === d) d.close() })
  $('cmAdIdiomas').addEventListener('click', (e) => {
    const chip = e.target.closest('.mc-idioma-chip')
    if (!chip) return
    $('cmAdIdiomas').innerHTML = chipsDeAnadir(idiomasDeLaHoja, chip.dataset.idioma)
  })
  // Otra versión: sus idiomas (1006).
  $('cmAdVariante').addEventListener('change', repintarIdiomas)
  segmentar($('cmAdEstado'), { etiqueta: 'Estado de la copia', corto: (o) => o.value })
  segmentar($('cmAdVariante'), { etiqueta: 'Versión de la copia' })
  // La versión se elige antes (922): la lista o la fila, encima del resto.
  eleccionDeVersion = montarEleccion({ form: $('cmAdForm'), select: $('cmAdVariante'), lista: $('cmAdElegir'), fija: $('cmAdVersionFija') })
  // El contador: suma sobre lo escrito y no baja de una copia (396).
  for (const b of d.querySelectorAll('.mc-contador-btn')) {
    b.addEventListener('click', () => {
      const campo = $('cmAdCantidad')
      const n = Math.round(Number(campo.value) || 0) + Number(b.dataset.paso)
      campo.value = String(Math.max(1, Math.min(999, n)))
      rotularGuardarCarta()
    })
  }
  $('cmAdCantidad').addEventListener('input', rotularGuardarCarta)
  return d
}

function versionesDeLaHoja() {
  return versionesDeLosIdiomas(hojaDeVersiones.todas, hojaDeVersiones.reglas, idiomasDeLaHoja.map((i) => i.id), hojaDeVersiones.carta?.id)
}
function aplicarVersionesDeLaHoja() {
  const puesta = $('cmAdVariante').value
  const vs = versionesDeLaHoja()
  $('cmAdVariante').innerHTML = opciones(vs, vs.some((v) => v.id === puesta) ? puesta : vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id)
  eleccionDeVersion?.actualizar(vs)
  repintarIdiomas()
}

function abrirAnadir(carta, sesion, { idiomas, variantes, seSabe = true, mias, alGuardar, darla = false }) {
  const d = dialogoDeAnadir()
  anadirDandola = darla
  const set = carta.tcg_sets || null
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(carta, set?.tcg_online_code))
  $('cmAdCarta').innerHTML = escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="eager" />` : ''
  $('cmAdNombre').textContent = nombreDeCarta(carta)
  $('cmAdSet').textContent = [nombreDeSet(set) || carta.set_id, carta.local_id].filter(Boolean).join(' · ')
  const copias = mias.reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
  $('cmAdTienes').textContent = copias ? `Ya tienes ${copias}` : ''
  $('cmAdTienes').classList.toggle('hidden', !copias)
  const market = carta.market || MERCADO
  const base = idiomasParaAnadirEn(market, idiomas, null)
  idiomasDeLaHoja = base
  hojaDeVersiones = { carta, todas: variantes.map((id) => varianteDe(id)), reglas: sinReglas() }
  $('cmAdVariante').innerHTML = ''
  $('cmAdIdiomas').innerHTML = chipsDeAnadir(base, idiomaRecordado(base))
  void idiomasDeSet(carta.set_id, market).then((delSet) => {
    if (!delSet || !d.open) return
    const lista = idiomasParaAnadirEn(market, idiomas, delSet)
    const puesto = $('cmAdIdiomas').querySelector('.mc-idioma-chip.activo')?.dataset.idioma
    idiomasDeLaHoja = lista
    $('cmAdIdiomas').innerHTML = chipsDeAnadir(lista, lista.some((i) => i.id === puesto) ? puesto : idiomaRecordado(lista))
    aplicarVersionesDeLaHoja()
  })
  void reglasDeVersiones(carta.set_id, market).then((reglas) => {
    if (!hayReglas(reglas) || !d.open || hojaDeVersiones.carta !== carta) return
    hojaDeVersiones.reglas = reglas
    aplicarVersionesDeLaHoja()
  })
  $('cmAdEstado').innerHTML = opciones(ESTADOS, ESTADO_POR_DEFECTO)
  // `varianteDe` sabe también de las versiones de TCGGO (862).
  const vs = versionesDeLaHoja()
  $('cmAdVariante').innerHTML = opciones(vs, vs.some((v) => v.id === 'normal') ? 'normal' : vs[0]?.id)
  const deEsa = (id) => mias.filter((l) => (l.variante || 'normal') === id).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
  eleccionDeVersion?.abrir({ versiones: vs, seSabe, tienes: deEsa })
  repintarIdiomas()
  $('cmAdCantidad').value = '1'
  $('cmAdCompra').value = ''
  $('cmAdGuardar').disabled = false
  rotularGuardarCarta()

  $('cmAdForm').onsubmit = async (e) => {
    e.preventDefault()
    const boton = $('cmAdGuardar')
    boton.disabled = true
    const idioma = $('cmAdIdiomas').querySelector('.mc-idioma-chip.activo')?.dataset.idioma || idiomasDeLaHoja[0]?.id
    const linea = {
      card_id: carta.id,
      idioma,
      estado: $('cmAdEstado').value,
      variante: $('cmAdVariante').value || 'normal',
      cantidad: Math.max(1, Math.min(999, Math.round(Number($('cmAdCantidad').value) || 1))),
    }
    // Desde «La doy» (1582): entra ya dándola, todas las copias que añades.
    if (darla) linea.cambio = linea.cantidad
    // Lo que pagaste, solo si lo has escrito: un cero no es «no lo sé».
    const pagado = Number(String($('cmAdCompra').value || '').replace(',', '.'))
    if (Number.isFinite(pagado) && pagado > 0) linea.precio_compra = pagado
    try {
      const nueva = await anadir(sesion.user.id, linea, carta.market || MERCADO)
      recordarIdioma(idioma)
      d.close()
      showToast(`${nombreDeCarta(carta)} añadida en ${idiomaDe(nueva.idioma).nombre.toLowerCase()}${darla ? ' · ya la das' : ''}${deseosTachadosPor(nueva).length ? ' · sale de «La quiero»' : ''}.`, 'success')
      await alGuardar()
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      boton.disabled = false
    }
  }
  if (!d.open) d.showModal()
}

async function pintarQuienLaDa(carta) {
  const caja = $('cmCambios')
  if (!caja) return
  try {
    const { quienDaEsta } = await import('./mi-coleccion/cambios.js')
    const gente = await quienDaEsta(carta.id, 12)
    if (!gente.length) return
    caja.innerHTML = `
      <h3 class="carta-cambios-titulo">${icons.refreshCw(16)} ${gente.length} ${gente.length === 1 ? 'persona la da' : 'personas la dan'} para cambiar</h3>
      <ul class="carta-cambios-lista">
        ${gente
          .map((f) => {
            const nombre = f.display_name || f.username || 'Alguien'
            return `<li>
              <a class="mini-avatar" href="${escapeHtml(profileUrl(f))}" style="${avatarStyle(f)}">${f.avatar_url ? '' : escapeHtml(getInitial(nombre))}</a>
              <div>
                <a href="${escapeHtml(profileUrl(f))}"${atributosDeRango(f)}>${escapeHtml(nombre)}</a>
                <p class="subtext">${escapeHtml(senasDe(f))}${f.cambio > 1 ? ` · da ${f.cambio}` : ''}</p>
              </div>
              <a class="link-btn" href="/mensajes.html?with=${encodeURIComponent(f.user_id)}">${icons.mail(15)}Escribir</a>
            </li>`
          })
          .join('')}
      </ul>
      <p class="subtext">Apunta esta carta en tu <a href="/mi-coleccion?ver=quiero">lista de búsqueda</a> y te avisamos cuando alguien más la dé. Lo que da todo el mundo, en el <a href="/mi-coleccion?ver=mercado">Mercado</a>.</p>`
    caja.classList.remove('hidden')
  } catch {
    // Sin migración o sin red: la ficha se queda como estaba.
  }
}

// ── «La doy» (1582) ──
// Una copia en corto: «ES · NM» y la versión si no es la normal.
function copiaCorta(l) {
  const v = l.variante && l.variante !== 'normal' ? varianteDe(l.variante)?.nombre || l.variante : ''
  return [String(l.idioma || '').toUpperCase(), l.estado, v].filter(Boolean).join(' · ')
}

function pintarDoy(boton, mias) {
  if (!boton) return
  const dadas = (mias || []).reduce((a, l) => a + (Number(l.cambio) || 0), 0)
  boton.classList.remove('hidden')
  boton.setAttribute('aria-pressed', String(dadas > 0))
  boton.title = dadas ? `La das (${dadas})` : 'La doy'
  const cuenta = boton.querySelector('.mc-doy-cuenta')
  if (cuenta) { cuenta.hidden = !dadas; cuenta.textContent = dadas ? String(dadas) : '' }
  const sr = boton.querySelector('.sr-only')
  if (sr) sr.textContent = dadas ? `La das: ${dadas} ${dadas === 1 ? 'copia' : 'copias'}` : 'La doy'
}

// «¿Cuáles das?»: cada copia tuya con cuántas das (de 0 a las que tienes).
function abrirCualesDas(carta, mias, alGuardar) {
  let d = $('cmDoyDialogo')
  if (!d) {
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="mc-bandeja mc-anadir-dialogo mc-doy-dialogo" id="cmDoyDialogo" aria-labelledby="cmDoyTitulo">
        <form class="mc-ad-form" id="cmDoyForm">
          <button type="button" class="mc-ad-tirador" id="cmDoyCerrar" aria-label="Cerrar"></button>
          <div class="mc-doy-cabeza"><span class="mc-doy-ico" aria-hidden="true">${icons.arrowLeftRight(20)}</span><span><h2 class="mc-ad-nombre" id="cmDoyTitulo">¿Cuáles das?</h2><p class="mc-ad-set" id="cmDoySub"></p></span></div>
          <div class="mc-doy-lista" id="cmDoyLista"></div>
          <button type="submit" class="btn-primary mc-ad-guardar" id="cmDoyGuardar">Listo</button>
          <button type="button" class="mc-enlace-chico mc-doy-ninguna" id="cmDoyNinguna">Ya no la doy</button>
        </form>
      </dialog>`)
    d = $('cmDoyDialogo')
    $('cmDoyCerrar').addEventListener('click', () => d.close())
    d.addEventListener('click', (e) => { if (e.target === d) d.close() })
  }
  const n = mias.reduce((a, l) => a + (Number(l.cantidad) || 0), 0)
  $('cmDoySub').textContent = `Tienes ${n} ${n === 1 ? 'copia' : 'copias'} de ${nombreDeCarta(carta)}`
  const valores = new Map(mias.map((l) => [l.id, Math.min(Number(l.cambio) || 0, Number(l.cantidad) || 0)]))
  const rotular = () => {
    const total = [...valores.values()].reduce((a, b) => a + b, 0)
    $('cmDoyGuardar').textContent = total ? `Listo · das ${total}` : 'Listo · no das ninguna'
  }
  $('cmDoyLista').innerHTML = mias.map((l) => `
    <div class="mc-doy-fila" data-linea="${escapeHtml(String(l.id))}">
      <span class="mc-doy-copia"><b>${escapeHtml(copiaCorta(l))}</b><small>tienes ${Number(l.cantidad) || 0}</small></span>
      <span class="mc-contador-mando">
        <button type="button" class="mc-contador-btn" data-doy="-1" aria-label="Dar una menos">−</button>
        <output class="mc-doy-n">${valores.get(l.id)}</output>
        <button type="button" class="mc-contador-btn" data-doy="1" aria-label="Dar una más">+</button>
      </span>
    </div>`).join('')
  rotular()
  $('cmDoyLista').onclick = (e) => {
    const b = e.target.closest('[data-doy]')
    if (!b) return
    const fila = b.closest('[data-linea]')
    const l = mias.find((x) => String(x.id) === fila.dataset.linea)
    const v = Math.max(0, Math.min(Number(l.cantidad) || 0, valores.get(l.id) + Number(b.dataset.doy)))
    valores.set(l.id, v)
    fila.querySelector('.mc-doy-n').textContent = String(v)
    rotular()
  }
  const guardar = async () => {
    $('cmDoyGuardar').disabled = true
    try {
      for (const l of mias) {
        const v = valores.get(l.id)
        if (v !== (Number(l.cambio) || 0)) await actualizar(l.id, { cambio: v })
      }
      d.close()
      const total = [...valores.values()].reduce((a, b) => a + b, 0)
      showToast(total ? `La das: ${total} ${total === 1 ? 'copia' : 'copias'}. Sale en «Las que doy» y en Cruces.` : 'Ya no la das.', 'success')
      await alGuardar()
    } catch (err) {
      showToast(err.message || 'No se ha podido guardar.', 'error')
    } finally {
      $('cmDoyGuardar').disabled = false
    }
  }
  $('cmDoyForm').onsubmit = (e) => { e.preventDefault(); guardar() }
  $('cmDoyNinguna').onclick = () => { for (const l of mias) valores.set(l.id, 0); guardar() }
  if (!d.open) d.showModal()
}
