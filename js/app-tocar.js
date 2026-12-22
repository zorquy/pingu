// TOCAR EN VEZ DE RELLENAR (tanda 1650, solo en la app; maquetas en la bitácora). Lo que en
// la web es un formulario —los desplegables de tu copia— aquí se toca: la bandera, el color
// del estado, la versión. Lo que se guarda y cómo sigue siendo cosa de la página: al darle a
// «Listo» se rellenan SUS campos y se avisa como si los hubieras cambiado tú.
import { escapeHtml } from './html.js'
import { icons, icon } from './icons.js'
import { vigilar, poner } from './app-vistas.js'
import { datosDeEstado, textoDeEstado } from './estado-chapa.js'
import { CASAS, OTRA, notasDeCasa, escribirGradeo, leerGradeo } from './mi-coleccion/gradeo.js'
import { chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'

const toque = (win) => { try { win.navigator.vibrate?.(10) } catch { /* sin vibración */ } }

// Lo que ha cambiado de una copia a su borrador: por eso se avisa al salir sin «Listo».
export const haCambiado = (a, b) => Boolean(a && b) && Object.keys(a).some((k) => String(a[k] ?? '') !== String(b[k] ?? ''))
// El gradeo a medias (la casa sin su nota) no se puede guardar: se quedaría sin gradear.
export const faltaLaNota = (d) => Boolean(d.casa) && !escribirGradeo(d.casa, d.casa === OTRA ? d.libre : d.nota)

const CAMPOS = { idioma: 'mcEdIdioma', estado: 'mcEdEstado', variante: 'mcEdVariante', casa: 'mcEdGradeoCasa', nota: 'mcEdGradeoNota', libre: 'mcEdGradeo', cantidad: 'mcEdCantidad', cambio: 'mcEdCambio', valor: 'mcEdValor', compra: 'mcEdCompra', notas: 'mcEdNotas' }

export function montarCopia(win, hoja) {
  const doc = win.document
  const $ = (id) => doc.getElementById(id)
  const bloque = $('mcEdCopiaBloque')
  const dentro = bloque?.querySelector('.mc-ficha-caja')
  if (!dentro) return
  const caja = doc.createElement('div')
  caja.className = 'app-copia'
  dentro.append(caja)
  let d = null
  let antes = null
  let linea = ''
  let guardando = false

  const leer = () => Object.fromEntries(Object.entries(CAMPOS).map(([k, id]) => [k, $(id)?.value ?? '']))
  const opciones = (id) => [...($(id)?.options || [])].map((o) => ({ id: o.value, nombre: o.textContent.trim() }))
  const uno = (grupo, id, puesto, dibujo, nombre, clase = '') =>
    `<button type="button" role="radio" class="${clase}" data-g="${grupo}" data-v="${escapeHtml(id)}" aria-checked="${puesto}" aria-label="${escapeHtml(nombre)}">${dibujo}</button>`
  const tira = (clase, nombre, html) => `<h4>${nombre}</h4><div class="app-copia-${clase}" role="radiogroup" aria-label="${nombre}">${html}</div>`
  const paso = (campo, nombre, n, min, max) =>
    `<div class="app-copia-paso"><span>${nombre}</span><div><button type="button" data-paso="${campo}" data-n="-1" aria-label="${nombre}: una menos"${n <= min ? ' disabled' : ''}>−</button><output>${n}</output><button type="button" data-paso="${campo}" data-n="1" aria-label="${nombre}: una más"${n >= max ? ' disabled' : ''}>+</button></div></div>`

  const cabecera = () => {
    const foto = $('mcEdFoto')?.querySelector('img')
    const cuanto = $('mcEdCopiaVale')?.textContent.replace(/\s+/g, ' ').replace(' · valen ', ' · ').trim() || ''
    return `<header class="app-copia-cab">${foto?.currentSrc || foto?.src ? `<img src="${escapeHtml(foto.currentSrc || foto.src)}" alt="" />` : ''}<div><h3>${escapeHtml($('mcEditorTitulo')?.textContent.trim() || 'Tu copia')}</h3><p>${escapeHtml(cuanto)}</p></div></header>`
  }
  function pintar() {
    if (!d) return
    const n = Math.max(1, Number(d.cantidad) || 1)
    const masPuesto = [d.compra && `pagaste ${d.compra} €`, d.valor && `vale ${d.valor} €`, d.notas && 'con nota'].filter(Boolean).join(' · ')
    const abierto = caja.querySelector('.app-copia-mas')?.open
    const donde = bloque.scrollTop
    const conFoco = doc.activeElement?.closest?.('.app-copia [data-g], .app-copia [data-paso]')
    const clave = conFoco && (conFoco.dataset.g ? `[data-g="${conFoco.dataset.g}"][data-v="${win.CSS.escape(conFoco.dataset.v)}"]` : `[data-paso="${conFoco.dataset.paso}"][data-n="${conFoco.dataset.n}"]`)
    const notas = notasDeCasa(d.casa)
    caja.innerHTML = cabecera() + '<div class="app-copia-otras"></div>' +
      tira('banderas', 'Idioma', opciones('mcEdIdioma').map((o) => uno('idioma', o.id, o.id === d.idioma, `<i class="pv-bandera" data-idioma="${escapeHtml(o.id)}" aria-hidden="true"></i><span>${escapeHtml(o.nombre.slice(0, 3))}</span>`, o.nombre)).join('')) +
      tira('estados', 'Estado', opciones('mcEdEstado').map((o) => uno('estado', o.id, o.id === d.estado, escapeHtml(o.id), textoDeEstado(o.id) || o.nombre, 'chapa-estado').replace('data-g=', `data-estado="${escapeHtml(o.id)}" data-g=`)).join('')) +
      `<p class="app-copia-que">${escapeHtml(datosDeEstado(d.estado) ? textoDeEstado(d.estado) : '')}</p>` +
      tira('pildoras', 'Versión', opciones('mcEdVariante').map((o) => uno('variante', o.id, o.id === d.variante, `${chapaDeVersionHtml(o.id, { nombre: false, enLinea: true }) || ''}${escapeHtml(o.nombre)}`, o.nombre)).join('')) +
      tira('pildoras', 'Gradeo', [{ id: '', nombre: 'Sin gradear' }, ...CASAS.map((c) => ({ id: c.id, nombre: c.id })), { id: OTRA, nombre: 'Otra' }].map((o) => uno('casa', o.id, o.id === d.casa, escapeHtml(o.nombre), o.nombre)).join('')) +
      (notas.length ? tira('notas', `Nota de ${d.casa}`, notas.map((x) => uno('nota', x, x === d.nota, escapeHtml(x), x)).join('')) : '') +
      (d.casa === OTRA ? `<label class="app-copia-campo"><span>Quién y qué nota</span><input data-campo="libre" type="text" maxlength="20" value="${escapeHtml(d.libre)}" placeholder="GMA 9" /></label>` : '') +
      paso('cantidad', 'Copias', n, 1, 999) + paso('cambio', 'Para cambiar', Math.min(n, Number(d.cambio) || 0), 0, n) +
      `<details class="app-copia-mas"${abierto ? ' open' : ''}><summary>Precio y nota<small>${escapeHtml(masPuesto)}</small></summary>
        <label class="app-copia-campo"><span>Lo que pagaste</span><input data-campo="compra" type="text" inputmode="decimal" value="${escapeHtml(d.compra)}" placeholder="0 €" /></label>
        <label class="app-copia-campo"><span>Lo que vale para ti</span><input data-campo="valor" type="text" inputmode="decimal" value="${escapeHtml(d.valor)}" placeholder="El de Cardmarket" /></label>
        <label class="app-copia-campo app-copia-nota"><span>Nota</span><textarea data-campo="notas" maxlength="280" rows="2" placeholder="¿Algo que recordar?">${escapeHtml(d.notas)}</textarea></label></details>` +
      ($('mcEdSeparar') && !$('mcEdSeparar').classList.contains('hidden') ? '<p class="app-copia-sepa">¿Una es distinta? <button type="button" data-hace="separar">Sepárala</button></p>' : '') +
      `<div class="app-copia-enlaces"><button type="button" data-hace="otra">Añadir otra copia</button><button type="button" class="peligro" data-hace="quitar">Quitar</button></div>
      <div class="app-copia-pie"><button type="button" class="app-copia-listo" data-hace="listo"${faltaLaNota(d) ? ' disabled' : ''}>${faltaLaNota(d) ? 'Elige la nota' : 'Listo'}</button></div>`
    // Las otras líneas de esta carta se MUDAN: tocarlas cambia de copia, como siempre.
    const otras = $('mcEdOtrasCopias')
    if (otras && !otras.classList.contains('hidden')) caja.querySelector('.app-copia-otras').append(...[...otras.children].map((x) => { const c = x.cloneNode(true); c.addEventListener('click', () => x.click()); return c }))
    bloque.scrollTop = donde
    for (const p of caja.querySelectorAll('.app-copia-banderas, .app-copia-notas')) { const s = p.querySelector('[aria-checked="true"]'); if (s) p.scrollLeft = s.offsetLeft - p.clientWidth / 2 + s.offsetWidth / 2 }
    if (clave) caja.querySelector(clave)?.focus({ preventScroll: true })
  }
  const empezar = () => { linea = hoja.dataset.linea || ''; antes = leer(); d = { ...antes }; pintar() }

  const abierto = () => !bloque.classList.contains('hidden')
  let estaba = false
  new win.MutationObserver(() => {
    const ahora = abierto()
    if (ahora === estaba) return
    estaba = ahora
    if (ahora) { bloque.scrollTop = 0; return empezar() }
    if (!guardando && haCambiado(antes, d)) import('./toast.js').then((m) => m.showToast('Sin guardar: para eso está «Listo».', 'info')).catch(() => {})
    d = null
    guardando = false
  }).observe(bloque, { attributes: true, attributeFilter: ['class'] })
  // La página repinta sus campos al cambiar de copia, al separar una y cuando llegan las
  // versiones de esa carta: otra copia se lee entera; en la misma, solo cambian las opciones.
  const ob = new win.MutationObserver(() => {
    if (!abierto() || guardando) return
    if ((hoja.dataset.linea || '') !== linea || !haCambiado(antes, d)) empezar()
    else pintar()
  })
  for (const id of ['mcEdIdioma', 'mcEdVariante', 'mcEdOtrasCopias', 'mcEdFoto']) if ($(id)) ob.observe($(id), { childList: true })
  ob.observe(hoja, { attributes: true, attributeFilter: ['data-linea'] })

  const guardar = () => {
    if (haCambiado(antes, d)) {
      guardando = true
      // La nota la pinta la página al cambiar de casa, y ese cambio ya guarda: se pone aquí
      // su opción y se avisa UNA vez, con todo relleno.
      const nota = $('mcEdGradeoNota')
      if (nota && d.nota && ![...nota.options].some((o) => o.value === d.nota)) nota.append(new win.Option(d.nota, d.nota))
      for (const [k, id] of Object.entries(CAMPOS)) if ($(id)) $(id).value = d[k]
      nota?.dispatchEvent(new win.Event('change', { bubbles: true }))
    }
    $('mcEdEditar')?.click()
  }
  const HACE = { listo: guardar, separar: () => $('mcEdSepararBtn')?.click(), otra: () => { d = null; $('mcEdAnadirOtra')?.click() }, quitar: () => { guardando = true; $('mcEdQuitar')?.click(); guardando = false } }
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b || !d) return
    if (b.dataset.hace) return HACE[b.dataset.hace]?.()
    if (b.dataset.paso) {
      const k = b.dataset.paso
      d[k] = String(Math.max(k === 'cantidad' ? 1 : 0, (Number(d[k]) || 0) + Number(b.dataset.n)))
      if (Number(d.cambio) > Number(d.cantidad)) d.cambio = d.cantidad
      toque(win)
      return pintar()
    }
    if (!b.dataset.g || d[b.dataset.g] === b.dataset.v) return
    d[b.dataset.g] = b.dataset.v
    if (b.dataset.g === 'casa') { const g = leerGradeo(''); d.nota = g.nota; if (d.casa !== OTRA) d.libre = '' }
    toque(win)
    pintar()
    caja.querySelector(`[data-g="${b.dataset.g}"][aria-checked="true"]`)?.classList.add('recien')
  })
  // Con el teclado, las flechas pasan de una a otra, como en cualquier grupo de opciones.
  caja.addEventListener('keydown', (e) => {
    const b = e.target.closest('[role="radio"]')
    const i = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!b || !i) return
    e.preventDefault()
    const todos = [...b.parentElement.children]
    todos[(todos.indexOf(b) + i + todos.length) % todos.length].focus()
  })
  caja.addEventListener('input', (e) => {
    const k = e.target.dataset.campo
    if (!k || !d) return
    d[k] = e.target.value
    if (k !== 'libre') return
    const listo = caja.querySelector('.app-copia-listo')
    listo.disabled = faltaLaNota(d)
    listo.textContent = listo.disabled ? 'Elige la nota' : 'Listo'
  })
}

// ── LA POKÉDEX ── Tu región arriba, con su anillo; los que tienes en color y los que te
// faltan en sombra (el dibujo grande lo pone js/mi-coleccion/pokedex.js).
const SOMBRAS = 'pd-dex-sombras'
export function montarDex(win) {
  const doc = win.document
  const $ = (id) => doc.getElementById(id)
  const mandos = $('mcPdxMandos')
  const panel = $('mcPokedexPanel')
  if (!mandos || !panel) return
  const cab = doc.createElement('div')
  cab.className = 'app-dex-cab'
  cab.innerHTML = `<button type="button" class="app-dex-region" aria-haspopup="dialog"><span class="app-anillo" aria-hidden="true"><b></b></span><span><strong></strong><small></small></span></button>
    <button type="button" class="app-redondo" data-hace="buscar" aria-label="Buscar un Pokémon" aria-expanded="false">${icons.search(21)}</button>
    <button type="button" class="app-redondo" data-hace="filtrar" aria-label="Filtrar la Pokédex">${icon('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"></path><circle cx="16" cy="7" r="3"></circle><circle cx="8" cy="17" r="3"></circle>', 21)}</button>`
  mandos.prepend(cab)
  const region = cab.querySelector('.app-dex-region')
  region.addEventListener('click', () => { if (!region.disabled) $('mcPdxRegionAbrir')?.click() })
  cab.querySelector('[data-hace="filtrar"]').addEventListener('click', () => $('mcPdxBotones')?.querySelector('[data-todo]')?.click())
  const buscar = cab.querySelector('[data-hace="buscar"]')
  buscar.addEventListener('click', () => {
    const abre = mandos.classList.toggle('app-dex-buscando')
    buscar.setAttribute('aria-expanded', String(abre))
    const campo = $('mcPdxBuscar')
    if (abre) return campo?.focus()
    if (campo?.value) { campo.value = ''; campo.dispatchEvent(new win.Event('input', { bubbles: true })) }
  })
  // El catálogo (occidental o japonés) es un filtro más: va en su hoja.
  const cat = mandos.querySelector('select.mc-mercado')
  const grupos = $('mcPdxGrupos')
  if (cat && grupos) {
    const g = doc.createElement('div')
    g.className = 'mc-grupo-filtro app-dex-catalogo'
    g.dataset.hoja = 'catalogo'
    g.innerHTML = '<h3>Cartas</h3>'
    grupos.append(g)
    // Su control se monta después que esto: se muda cuando esté, y lo que venga con él.
    vigilar(win, mandos.querySelector('.mc-mandos'), () => { for (const x of [...mandos.querySelectorAll('.mc-mandos > select.mc-mercado, .mc-mandos > select.mc-mercado + .seg, .mc-mandos > .seg')]) g.append(x) })
  }
  const mirar = () => {
    const b = $('mcPdxRegionAbrir')
    const deRegion = b && !b.classList.contains('hidden')
    const [tengo, total] = deRegion ? $('mcPdxRegionCuenta').textContent.split('/').map(Number) : ($('mcPdxCuenta')?.textContent.match(/[\d.]+/g) || []).map((x) => Number(x.replace(/\./g, '')))
    if (!total) return
    region.disabled = !deRegion
    const [n, de] = [String(tengo), total.toLocaleString('es-ES', { useGrouping: 'always' })]
    region.querySelector('.app-anillo').style.setProperty('--p', `${Math.max(tengo ? 3 : 0, (tengo / total) * 100).toFixed(1)}%`)
    const textos = [['.app-anillo b', n], ['strong', deRegion ? $('mcPdxRegionRotulo').textContent : 'Toda la Pokédex'], ['small', `${n} de ${de} Pokémon`]]
    for (const [s, t] of textos) { const x = region.querySelector(s); if (x.textContent !== t) x.textContent = t }
    const puestos = $('mcPdxBotones')?.querySelector('[data-todo] b')
    poner(cab.querySelector('[data-hace="filtrar"]'), 'con-punto', Boolean(puestos) && !puestos.hidden)
  }
  vigilar(win, mandos, mirar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] })
  // Se enciende el que la última vez que lo viste era una sombra. Se apuntan las sombras y no
  // los que tienes: la primera vez que miras una región no se enciende nada.
  vigilar(win, panel, () => {
    const filas = [...panel.querySelectorAll('.pdx-especie')]
    if (!filas.length) return
    let antes = []
    try { antes = JSON.parse(win.localStorage.getItem(SOMBRAS) || '[]') } catch { /* sin memoria */ }
    const sombras = new Set(antes)
    let nuevos = 0
    for (const x of filas) {
      const dex = Number(x.dataset.dex)
      if (!x.classList.contains('tengo')) sombras.add(dex)
      else if (sombras.delete(dex)) { x.classList.add('app-enciende'); nuevos++ }
    }
    if (nuevos) toque(win)
    if (nuevos || sombras.size !== antes.length) try { win.localStorage.setItem(SOMBRAS, JSON.stringify([...sombras])) } catch { /* sin memoria */ }
  })
}
