import { IDIOMAS, idiomasParaAnadirEn, idiomasDeLaVersion } from './cardmarket.js'
import { chipDeIdiomaHtml, banderaHtml } from './precio-vista.js'
import { idiomasDeSetSinEsperar, reglasDeVersiones, sinReglas } from './idiomas-de-set.js'
import { escapeHtml } from './html.js'
import { variantesDeCarta, seSabenVariantes } from './mi-coleccion/variantes.js'
import { chapaDeVersionHtml } from './mi-coleccion/iconos-version.js'
import { hayVariante } from './deseo-version.js'
import { combosDe } from './deseo-idiomas.js'

const OCCIDENTALES = ['es', 'en', 'fr', 'de', 'it', 'pt'].map((id) => IDIOMAS.find((i) => i.id === id))

export function opcionesDeDeseo(market = 'WEST', delSet = null) {
  const lista = idiomasParaAnadirEn(market, OCCIDENTALES, delSet)
  return market === 'JP' ? lista : [{ id: '', nombre: 'Cualquiera' }, ...lista]
}

const CLAVE_ULTIMO = (market) => `pd-deseo-idioma-${market === 'JP' ? 'JP' : 'WEST'}`
export function idiomaDeEntrada(market = 'WEST') {
  return idiomasDeEntrada(market)[0]
}
export function idiomasDeEntrada(market = 'WEST') {
  try {
    const v = localStorage.getItem(CLAVE_ULTIMO(market))
    if (v !== null) return v ? v.split(',') : ['']
  } catch {}
  return [market === 'JP' ? 'ja' : '']
}
function recordarIdiomas(market, idiomas) {
  try {
    localStorage.setItem(CLAVE_ULTIMO(market), idiomas.filter(Boolean).join(','))
  } catch {}
}

export function versionesParaDesear(carta) {
  if (!carta || !seSabenVariantes(carta)) return []
  const vs = variantesDeCarta(carta).map((v) => ({ id: v.nuestro, nombre: v.nombre }))
  return vs.length > 1 ? vs : []
}

let dialogo = null
// Lo de la apertura en curso: las versiones, las reglas del set y la carta.
let abierta = { versiones: [], reglas: sinReglas(), cardId: null, idiomas: [] }
function crear() {
  if (dialogo) return dialogo
  dialogo = document.createElement('dialog')
  dialogo.className = 'mc-idd'
  dialogo.id = 'iddDialogo'
  dialogo.setAttribute('aria-labelledby', 'iddTitulo')
  dialogo.innerHTML = `
    <div class="mc-idd-cuerpo">
      <h2 id="iddTitulo">¿En qué idioma la quieres?</h2>
      <p class="mc-idd-carta" id="iddCarta"></p>
      <div class="mc-idd-bloque" id="iddIdiomaBloque">
        <p class="mc-idd-rot" id="iddIdiomaRot">Idiomas · marca todos los que te valgan</p>
        <div class="mc-idioma-chips" id="iddChips" role="group" aria-label="Idiomas"></div>
      </div>
      <div class="mc-idd-bloque" id="iddMatrizBloque" hidden>
        <p class="mc-idd-rot">Marca cada idioma con su versión: un deseo por casilla</p>
        <div class="mc-idd-matriz-caja"><table class="mc-idd-matriz" id="iddMatriz"></table></div>
      </div>
      <div class="mc-idd-bloque" id="iddVersionBloque" hidden>
        <p class="mc-idd-rot">Versiones · marca todas las que te valgan</p>
        <div class="mc-idioma-chips" id="iddVersiones" role="group" aria-label="Versiones"></div>
      </div>
      <p class="mc-idd-nota" id="iddNota"></p>
      <div class="mc-idd-pie">
        <button type="button" class="btn-secondary" id="iddCancelar">Cancelar</button>
        <button type="button" class="btn-primary" id="iddApuntar">Apuntar</button>
      </div>
    </div>`
  document.body.append(dialogo)
  dialogo.addEventListener('click', (e) => {
    const celda = e.target.closest('[data-celda]')
    if (celda) return alternarCelda(celda)
    const version = e.target.closest('[data-variante]')
    if (version) return alternarVersion(version.dataset.variante)
    const chip = e.target.closest('.mc-idioma-chip')
    if (chip && !chip.disabled) alternar(chip.dataset.idioma)
    // Tocar fuera de la caja es cancelar, como en el resto de hojas.
    if (e.target === dialogo) dialogo.close('')
  })
  dialogo.querySelector('#iddCancelar').addEventListener('click', () => dialogo.close(''))
  dialogo.querySelector('#iddApuntar').addEventListener('click', () => dialogo.close('si'))
  return dialogo
}

function marcarIdiomas(ids) {
  for (const x of dialogo.querySelectorAll('#iddChips .mc-idioma-chip')) {
    const puesto = ids.includes(x.dataset.idioma)
    x.classList.toggle('activo', puesto)
    x.setAttribute('aria-checked', String(puesto))
  }
  pintarBoton()
}
function alternar(id) {
  const ahora = idiomasMarcados()
  const hayCualquiera = Boolean(dialogo.querySelector('#iddChips [data-idioma=""]'))
  let nuevos
  if (!id) nuevos = ['']
  else if (ahora.includes(id)) nuevos = ahora.filter((x) => x !== id)
  else nuevos = [...ahora.filter(Boolean), id]
  if (!nuevos.length) nuevos = hayCualquiera ? [''] : [id]
  marcarIdiomas(nuevos)
}

const versionesMarcadas = () => [...dialogo.querySelectorAll('#iddVersiones [data-variante].activo')].map((x) => x.dataset.variante)
const idiomasMarcados = () => [...dialogo.querySelectorAll('#iddChips .mc-idioma-chip.activo')].map((x) => x.dataset.idioma)

// «Apuntar en 2 idiomas», «Apuntar 4 deseos»: que se vea cuántos son.
let textoBoton = 'Apuntar'
function pintarBoton() {
  if (abierta.matriz) {
    const n = celdasMarcadas().length
    const b = dialogo.querySelector('#iddApuntar')
    // Sin ninguna: al cambiar es quitarla de la lista; al apuntar, nada.
    b.disabled = !n && !abierta.cambiando
    b.textContent = !n ? (abierta.cambiando ? 'Quitar de la lista' : textoBoton) : n > 1 ? `${textoBoton} ${n} deseos` : textoBoton
    return
  }
  const n = idiomasMarcados().filter(Boolean).length
  const nv = versionesMarcadas().filter(Boolean).length
  const total = combosMarcados().length
  dialogo.querySelector('#iddApuntar').textContent = nv > 1 ? `${textoBoton} ${total} deseos` : n > 1 ? `${textoBoton} en ${n} idiomas` : textoBoton
}

// Si un idioma vale para una versión (956): «cualquier idioma», siempre.
function valeEn(idioma, variante) {
  const { idiomas, versiones, reglas, cardId } = abierta
  return idiomasDeLaVersion(idiomas, versiones, reglas, variante || null, cardId).includes(idioma)
}
function combosMarcados() {
  if (abierta.matriz) return celdasMarcadas()
  const versiones = abierta.versiones.length ? versionesMarcadas() : [null]
  return combosDe({ idiomas: idiomasMarcados(), variantes: versiones }, abierta.market, valeEn)
}

function pintarIdiomas(puestos) {
  const { idiomas, versiones, reglas, cardId } = abierta
  const marcadas = versionesMarcadas()
  const lista = marcadas.length ? marcadas : ['']
  const valen = new Set(lista.flatMap((v) => [...idiomasDeLaVersion(idiomas, versiones, reglas, v || null, cardId)]))
  let elegidos = (Array.isArray(puestos) ? puestos : [puestos]).filter((id) => id != null && valen.has(id))
  if (!elegidos.length) elegidos = [idiomas.find((i) => valen.has(i.id))?.id ?? '']
  const variante = lista[0]
  const nombre = variante ? versiones.find((v) => v.id === variante)?.nombre || variante : ''
  dialogo.querySelector('#iddChips').innerHTML = idiomas
    .map((i) => chipDeIdiomaHtml(i, elegidos.includes(i.id), { noSalio: valen.has(i.id) ? '' : nombre }).replace('role="radio"', 'role="checkbox"'))
    .join('')
  pintarBoton()
}

function marcarVersiones(ids) {
  for (const x of dialogo.querySelectorAll('#iddVersiones [data-variante]')) {
    const puesto = ids.includes(x.dataset.variante)
    x.classList.toggle('activo', puesto)
    x.setAttribute('aria-checked', String(puesto))
  }
  pintarIdiomas(idiomasMarcados())
}
// Como los idiomas: «Cualquiera» ('') va solo y sin ninguna vuelve él.
function alternarVersion(id) {
  const ahora = versionesMarcadas()
  let nuevas
  if (!id) nuevas = ['']
  else if (ahora.includes(id)) nuevas = ahora.filter((x) => x !== id)
  else nuevas = [...ahora.filter(Boolean), id]
  marcarVersiones(nuevas.length ? nuevas : [''])
}

const CHECK = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const claveCelda = (idioma, variante) => `${idioma || ''}|${variante || ''}`
function celdasMarcadas() {
  return [...dialogo.querySelectorAll('#iddMatriz [data-celda].activo')].map((x) => {
    const [idioma, variante] = x.dataset.celda.split('|')
    return { idioma: idioma || null, variante: variante || null }
  })
}
function pintarMatriz(marcadas) {
  const { idiomas, versiones } = abierta
  const cols = [{ id: '', nombre: 'Cualquiera' }, ...versiones]
  const cabeza = `<thead><tr><th scope="col"><span class="sr-only">Idioma</span></th>${cols.map((v) => `<th scope="col">${v.id ? chapaDeVersionHtml(v.id, { nombre: false, enLinea: true }) : ''}<span>${v.id ? escapeHtml(v.nombre) : 'Cual&shy;quiera'}</span></th>`).join('')}</tr></thead>`
  const cuerpo = idiomas.map((i) => {
    const celdas = cols.map((v) => {
      const k = claveCelda(i.id, v.id)
      const puesta = marcadas.has(k)
      const existe = !i.id || valeEn(i.id, v.id || null)
      const nombre = `${i.id ? i.nombre : 'Cualquier idioma'} · ${v.id ? v.nombre : 'cualquier versión'}${existe ? '' : ' (no salió)'}`
      return `<td><button type="button" class="mc-idd-celda${puesta ? ' activo' : ''}" role="checkbox" aria-checked="${puesta}" data-celda="${escapeHtml(k)}" aria-label="${escapeHtml(nombre)}" title="${escapeHtml(nombre)}"${existe || puesta ? '' : ' disabled'}>${CHECK}</button></td>`
    }).join('')
    return `<tr><th scope="row">${i.id ? banderaHtml(i.id) : ''}<span>${escapeHtml(i.id ? i.id.toUpperCase() : 'Cualquiera')}</span></th>${celdas}</tr>`
  }).join('')
  dialogo.querySelector('#iddMatriz').innerHTML = cabeza + `<tbody>${cuerpo}</tbody>`
  pintarBoton()
}
function alternarCelda(celda) {
  if (celda.disabled) return
  const puesta = !celda.classList.contains('activo')
  celda.classList.toggle('activo', puesta)
  celda.setAttribute('aria-checked', String(puesta))
  pintarBoton()
}

export function usaTabla(carta) {
  return hayVariante() === true && versionesParaDesear(carta).length > 0
}

const chipDeVersionHtml = (v, activo) => `<button type="button" class="mc-idioma-chip mc-idd-version${activo ? ' activo' : ''}" role="checkbox" aria-checked="${activo}" data-variante="${escapeHtml(v.id)}">${v.id ? chapaDeVersionHtml(v.id, { nombre: false, enLinea: true }) : ''}<span>${escapeHtml(v.nombre)}</span></button>`

export async function preguntarDeseo({ nombre = '', market = 'WEST', setId = null, carta = null, puesto = null, soloVersion = false, varias = 0 } = {}) {
  const d = crear()
  const versiones = hayVariante() === true ? versionesParaDesear(carta) : []
  const [delSet, reglas] = await Promise.all([
    idiomasDeSetSinEsperar(setId, market),
    versiones.length ? Promise.race([reglasDeVersiones(setId, market), new Promise((ok) => setTimeout(() => ok(sinReglas()), 1500))]) : sinReglas(),
  ])
  const opciones = opcionesDeDeseo(market, delSet)
  // La que ya tiene un deseo, aunque el set ya no la ofrezca (la 472).
  const puestos = puesto ? (puesto.idiomas || [puesto.idioma]).map((i) => i || '') : null
  for (const id of puestos || []) if (id && !opciones.some((i) => i.id === id)) opciones.push(IDIOMAS.find((i) => i.id === id) || { id, nombre: id })
  abierta = { versiones, reglas, cardId: carta?.id || null, idiomas: opciones, market }
  const entrada = puestos || idiomasDeEntrada(market)
  const conVersion = versiones.length > 0
  const matriz = conVersion && !varias && !soloVersion
  d.querySelector('#iddTitulo').textContent = varias ? '¿En qué idioma las quieres?' : conVersion || puesto ? '¿Cómo la quieres?' : '¿En qué idioma la quieres?'
  d.querySelector('#iddCarta').textContent = nombre
  d.querySelector('#iddIdiomaBloque').hidden = soloVersion || matriz
  d.querySelector('#iddVersionBloque').hidden = !conVersion || matriz
  d.querySelector('#iddMatrizBloque').hidden = !matriz
  // Las que ya tiene un deseo, aunque la carta ya no las ofrezca.
  const vPuestas = puesto ? (puesto.combos ? puesto.combos.map((x) => x.variante) : puesto.variantes || [puesto.variante]).map((v) => v || '') : ['']
  const vPuesta = [...versiones, ...vPuestas.filter((v) => v && !versiones.some((x) => x.id === v)).map((v) => ({ id: v, nombre: v }))]
  abierta.versiones = conVersion ? vPuesta : []
  d.querySelector('#iddVersiones').innerHTML = conVersion
    ? [{ id: '', nombre: 'Cualquiera' }, ...vPuesta].map((v) => chipDeVersionHtml(v, vPuestas.includes(v.id))).join('')
    : ''
  textoBoton = puesto ? 'Guardar' : 'Apuntar'
  abierta.matriz = matriz
  abierta.cambiando = Boolean(puesto)
  d.querySelector('#iddApuntar').disabled = false
  if (matriz) {
    const marcadas = new Set(puesto?.combos ? puesto.combos.map((x) => claveCelda(x.idioma, x.variante)) : (puestos || entrada).flatMap((i) => puesto ? vPuestas.map((v) => claveCelda(i, v)) : [claveCelda(i, '')]))
    pintarMatriz(marcadas)
  } else pintarIdiomas(entrada)
  d.querySelector('#iddNota').textContent = varias
    ? `Para las ${varias}. Marca todos los idiomas que te valgan; «Cualquiera» te cruza con más gente.`
    : soloVersion
    ? 'La quieres en varios idiomas: aquí cambias la versión.'
    : market === 'JP'
      ? (opciones.length > 1 ? 'Del catálogo japonés, en los idiomas en los que salió. Puedes marcar varios.' : 'Del catálogo japonés solo existe en japonés.')
      : matriz
        ? 'Por ejemplo: portugués Normal y francés Reverse. Cada casilla es un deseo; «Cualquiera» te cruza con más gente.'
        : conVersion
        ? 'Marca todos los idiomas y versiones que te valgan: es un deseo por cada pareja. «Cualquiera» te cruza con más gente.'
        : 'Marca todos los idiomas que te valgan: es un deseo por idioma. «Cualquiera» te cruza con más gente.'
  d.returnValue = ''
  return new Promise((resolver) => {
    d.addEventListener('close', () => {
      if (d.returnValue !== 'si') return resolver(undefined)
      if (matriz) {
        const combos = celdasMarcadas()
        const idiomas = [...new Set(combos.map((x) => x.idioma))]
        const variantes = [...new Set(combos.map((x) => x.variante))]
        if (idiomas.length) recordarIdiomas(market, idiomas)
        return resolver({ idiomas, idioma: idiomas[0] ?? null, variantes, variante: variantes[0] ?? null, combos })
      }
      const marcados = idiomasMarcados()
      const idiomas = soloVersion ? (puesto?.idiomas || [puesto?.idioma ?? null]) : (marcados.length ? marcados : entrada).map((i) => i || null)
      if (!soloVersion) recordarIdiomas(market, idiomas)
      const limpios = idiomas.includes(null) ? [null] : idiomas
      const fuera = puesto ? (puesto.variantes || [puesto.variante ?? null]) : [null]
      const variantes = conVersion ? (versionesMarcadas().length ? versionesMarcadas() : ['']).map((v) => v || null) : fuera
      const combos = soloVersion ? combosDe({ idiomas: limpios, variantes }, market) : conVersion ? combosMarcados() : combosDe({ idiomas: limpios, variantes }, market)
      resolver({ idiomas: limpios, idioma: limpios[0], variantes, variante: variantes[0] ?? null, combos })
    }, { once: true })
    d.showModal()
    d.querySelector(matriz ? '.mc-idd-celda.activo, .mc-idd-celda:not([disabled])' : '.mc-idioma-chip.activo')?.focus()
  })
}

export async function preguntarIdioma(opciones = {}) {
  const r = await preguntarDeseo({ ...opciones, carta: null })
  return r === undefined ? undefined : r.idioma
}
