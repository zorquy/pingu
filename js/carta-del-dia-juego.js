import { escapeHtml, getSession } from './app.js'
import { icons } from './icons.js'
import { supabase } from './supabase.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta, nombreDeSet } from './catalogo-series.js'
import { tipoEs, rarezaDeCarta } from './carta-traducciones.js'
import { setsDelMercado } from './catalogo-buscar.js'
import { rutaDeCarta, urlDeLogo } from './carta-ruta.js'
import { buscarComoEnCartas, buscarCartasUnaVez } from './buscar-cartas.js'
import { ordenarPorExpansion, TOPE_CARTAS } from './buscador.js'
import { setsDelCatalogo } from './sets-catalogo.js'
import {
  INTENTOS, ORDEN_CASILLAS, comoBooleanas, textoParaCompartir, rachaDeDias, numeroDelDia, ENLACE,
} from './carta-del-dia.js'
import { xpDe, xpSiAciertasCarta } from './retos-xp.js'
import { estadisticas, misNumeros } from './retos-datos.js'
import { partida } from './reto-arbitro.js'
import { showToast } from './toast.js'
import { premiosHtml, repartoHtml, cuentaAtras, genteHtml, salidasHtml, avisoLibreHtml, marcarAcabado, decir } from './retos-ui.js'
import { loQueSeSabe, reaccionDeCarta } from './reto-reaccion.js'
import { llegadaDeReta, caraACaraHtml, engancharReta } from './reta-amigo.js'
import { hechoHoy } from './retos-siguiente.js'
import { libreDeDireccion, claveLibre } from './retos-libre.js'
import { hoyISO } from './reto-diario.js'
import { traerRetoConFotos, TEXTO_SIN_FOTO } from './reto-fotos.js'

const $ = (id) => document.getElementById(id)
const libre = libreDeDireccion(location.search)
const hoy = hoyISO()
const CLAVE = claveLibre('pokedoc-carta-del-dia', libre)
const CLAVE_DIAS = 'pokedoc-carta-del-dia-acertados'
const CLAVE_HISTORIAL = 'pokedoc-carta-del-dia-historial'
const COLUMNAS_INTENTO = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,types,rarity,rarity_en,dex_ids,tcg_sets(name,name_en,tcg_online_code,serie_id,serie_name,serie_name_en,oculto,release_date)'

let dia = null
let respuesta = null
let foto = null
let pistas = {}
let arbitro = null
let jugando = false
const conocidas = new Map()
let ayer = null
let eras = new Map()
let sesion = null
let numeros = null
let guardado = null
let pararCuenta = () => {}
let estado = { dia: null, intentos: [], acertada: false }
// Lo que ya estaba en verde, para que solo salte lo nuevo; y el intento que has tocado para releerlo.
let enVerde = null
let mirando = null

const leerJson = (clave, defecto) => {
  try {
    const v = JSON.parse(localStorage.getItem(clave) || 'null')
    return v ?? defecto
  } catch {
    return defecto
  }
}
const escribirJson = (clave, valor) => {
  try { localStorage.setItem(clave, JSON.stringify(valor)) } catch {}
}

const guardarEstado = () => escribirJson(CLAVE, estado)
function diasAcertados() {
  const d = leerJson(CLAVE_DIAS, [])
  return Array.isArray(d) ? d : []
}
function apuntarAcierto() {
  if (libre) return
  const d = diasAcertados()
  if (!d.includes(dia)) d.push(dia)
  escribirJson(CLAVE_DIAS, d.slice(-120))
}
function apuntarHistorial() {
  if (libre) return
  const h = leerJson(CLAVE_HISTORIAL, {})
  h[dia] = estado.acertada ? estado.intentos.length : 0
  escribirJson(CLAVE_HISTORIAL, Object.fromEntries(Object.entries(h).slice(-200)))
}

const terminado = () => Boolean(estado.terminada) || estado.acertada || estado.intentos.length >= INTENTOS
const estadoDe = (it, k) => it.det?.[k]?.estado || (it.casillas?.[k] ? 'si' : 'no')
const esAcierto = (it) => estadoDe(it, 'nombre') === 'si'
const nombreDeEra = (c) => eras.get(String(c?.tcg_sets?.serie_id || '').toLowerCase()) || c?.tcg_sets?.serie_name || c?.tcg_sets?.serie_id || '—'

function ponerFoto(img, cadena) {
  let i = 0
  img.onerror = () => {
    i++
    if (i < cadena.length) img.src = cadena[i]
    else img.remove()
  }
  img.src = cadena[0] || ''
}

function pintarFoto() {
  const img = $('cdFoto')
  const cadena = terminado() && respuesta ? cadenaDeEscaneo(respuesta, respuesta?.tcg_sets?.tcg_online_code || null, 'high') : foto ? [foto] : []
  if (img && cadena.length && img.dataset.puesta !== cadena[0]) {
    img.dataset.puesta = cadena[0]
    // La siguiente se carga antes de cambiarla: sin parpadeo entre una y otra.
    const antes = new Image()
    antes.onload = antes.onerror = () => ponerFoto(img, cadena)
    antes.src = cadena[0]
  }
  const n = estado.intentos.length
  $('cdRecorte').classList.toggle('resuelta', terminado() && estado.acertada)
  // Resuelta, la carta es el enlace a su ficha (988).
  const recorte = $('cdRecorte')
  recorte.classList.toggle('abrible', terminado() && Boolean(respuesta))
  if (terminado() && respuesta) {
    recorte.setAttribute('role', 'link')
    recorte.tabIndex = 0
    recorte.setAttribute('aria-label', `Ver la ficha de ${nombreDeCarta(respuesta)}`)
  }
  // Lo que vale acertar ahora (835): baja con cada fallo.
  const bote = $('cdBote')
  bote.classList.toggle('hidden', terminado() || Boolean(libre))
  bote.innerHTML = `${icons.zap(14)} ${sesion ? 'Ahora vale' : 'Con cuenta, ahora vale'} <b>+${xpSiAciertasCarta(n)} XP</b>`
  // Y en pequeño dentro del buscador, que tapa la grande (1758).
  if (foto && $('cdMirarImg').getAttribute('src') !== foto) $('cdMirarImg').src = foto
  $('cdMirar').classList.toggle('hidden', !foto || terminado())
  $('cdMirarBote').textContent = libre ? `Intento ${n + 1} de ${INTENTOS}` : `${sesion ? 'Ahora vale' : 'Con cuenta, ahora vale'} ${xpSiAciertasCarta(n)} XP`
  $('cdGastados').innerHTML = Array.from({ length: INTENTOS }, (_, i) => `<i${i < n ? ' class="gastado"' : ''}></i>`).join('')
}

const ROTULO = { era: ['Era', 'layers'], tipo: ['Tipo', 'droplet'], rareza: ['Rareza', 'gem'], ilustrador: ['Ilustrador', 'palette'], inicial: ['Empieza por', 'hash'] }
const RUMBO = { nueva: 'Más nueva', antigua: 'Más antigua', rara: 'Más rara', comun: 'Más común' }
const giro = (n) => `<span style="display:inline-flex;transform:rotate(180deg)">${icons.arrowDown(n)}</span>`

function valorDePista(k, v) {
  if (k === 'era') return eras.get(String(v || '').toLowerCase()) || v || '—'
  if (k === 'tipo') return tipoEs(v) || '—'
  if (k === 'rareza') return rarezaDeCarta(v || {}) || '—'
  return v || '—'
}

// Lo que sabes de la carta (1743): lo que has acertado, en verde y sin gastar su pista; lo que te
// ha contado una; y lo cerrado, con hacia dónde ir o con qué fallo se abre.
function pintarPistas() {
  const datos = loQueSeSabe(estado.intentos, pistas)
  const verdes = new Set(datos.filter((d) => d.estado === 'bien').map((d) => d.k))
  $('cdPistas').innerHTML = datos.map((d) => {
    const [rotulo, icono] = ROTULO[d.k]
    const bien = d.estado === 'bien'
    const cerrada = d.estado === 'cerrada'
    const clase = bien ? ` cd-pista-bien${enVerde && !enVerde.has(d.k) ? ' recien' : ''}` : cerrada ? ` cd-pista-cerrada${d.flecha ? ' cd-pista-rumbo' : ''}` : ''
    const texto = bien ? estado.intentos[d.de].valores?.[d.k] || 'Acertado' : !cerrada ? valorDePista(d.k, d.valor) : RUMBO[d.flecha] || `al fallar ${d.al}`
    const dibujo = bien ? icons.checkCircle(14) : !cerrada ? '' : d.flecha ? (/nueva|rara/.test(d.flecha) ? giro(14) : icons.arrowDown(14)) : icons.lock(14)
    return `<li class="cd-pista${clase}"><span>${(icons[icono] || icons.lightbulb)(14)}${escapeHtml(rotulo)}</span><b title="${escapeHtml(texto)}">${dibujo}<i>${escapeHtml(texto)}</i></b></li>`
  }).join('')
  // Lo que ya sabes, también al buscar (1758): solo lo abierto.
  $('cdMirarPistas').innerHTML = datos.filter((d) => d.estado !== 'cerrada').map((d) => {
    const bien = d.estado === 'bien'
    const texto = bien ? estado.intentos[d.de].valores?.[d.k] || 'Acertado' : valorDePista(d.k, d.valor)
    return `<span${bien ? ' class="bien"' : ''}>${d.k === 'inicial' ? 'Empieza por ' : ''}${escapeHtml(texto)}</span>`
  }).join('')
  enVerde = verdes
}

// Los seis huecos del móvil: la carta que dijiste y sus cuatro puntos. Tocar uno relee su respuesta.
function pintarRanuras() {
  const n = estado.intentos.length
  $('cdRanuras').innerHTML = Array.from({ length: INTENTOS }, (_, i) => {
    const it = estado.intentos[i]
    if (!it) return `<li class="cd-ranura${i === n ? ' ahora' : ''}"><span></span><i class="cd-puntos"></i></li>`
    const oido = ORDEN_CASILLAS.map((k) => `${k}: ${{ si: 'bien', casi: 'casi', no: 'mal' }[estadoDe(it, k)]}`).join(', ')
    return `<li><button type="button" class="cd-ranura${mirando === i ? ' mirada' : ''}" data-intento="${i}" aria-label="${escapeHtml(it.nombre)} — ${oido}"><span>${it.foto ? `<img src="${escapeHtml(it.foto)}" alt="" width="38" height="53" onerror="this.remove()" />` : ''}</span><i class="cd-puntos">${ORDEN_CASILLAS.map((k) => `<i class="${estadoDe(it, k)}"></i>`).join('')}</i></button></li>`
  }).join('')
  const it = estado.intentos[mirando ?? n - 1]
  $('rjDice').classList.toggle('hidden', terminado())
  decir(reaccionDeCarta(it?.det, it?.nombre))
}

// ── Los intentos ──
const flechaArriba = (t) => `<small>${giro(10)}${t}</small>`
const flechaAbajo = (t) => `<small>${icons.arrowDown(10)}${t}</small>`

function casillaHtml(it, k) {
  const e = estadoDe(it, k)
  const clase = e === 'si' ? ' bien' : e === 'casi' ? ' casi' : ''
  const f = it.det?.[k]?.flecha
  let texto = ''
  let extra = ''
  if (k === 'nombre') texto = e === 'casi' ? (it.det?.nombre?.motivo === 'impresion' ? 'Otra impresión' : 'Misma familia') : 'No'
  if (k === 'era') {
    texto = it.valores?.era || (e === 'si' ? 'Sí' : 'No')
    if (f === 'nueva') extra = flechaArriba('más nueva')
    if (f === 'antigua') extra = flechaAbajo('más antigua')
  }
  if (k === 'tipo') texto = it.valores?.tipo || (e === 'si' ? 'Sí' : 'No')
  if (k === 'rareza') {
    texto = it.valores?.rareza || (e === 'si' ? 'Sí' : 'No')
    if (f === 'rara') extra = flechaArriba('más rara')
    if (f === 'comun') extra = flechaAbajo('más común')
  }
  return `<span class="cd-casilla${clase} rj-voltea" title="${k}">${escapeHtml(texto)}${extra}</span>`
}

function pintarIntentos() {
  const filas = estado.intentos.map((it) => {
    const quien = `<span class="cd-quien">${it.foto ? `<span class="cd-mini"><img src="${escapeHtml(it.foto)}" alt="" width="36" height="50" loading="lazy" onerror="this.remove()" /></span>` : '<span class="cd-mini"></span>'}<span class="cd-quien-texto"><span class="cd-intento-nombre">${escapeHtml(it.nombre)}</span>${it.set ? `<small>${escapeHtml(it.set)}${it.num ? ` · ${escapeHtml(it.num)}` : ''}</small>` : ''}</span></span>`
    if (esAcierto(it)) return `<li class="cd-intento acierto">${quien}<span class="cd-acierto-texto rj-voltea">${icons.checkCircle(22)} ¡Es esta!</span></li>`
    const etiqueta = ORDEN_CASILLAS.map((k) => `${k}: ${{ si: 'bien', casi: 'casi', no: 'mal' }[estadoDe(it, k)]}`).join(', ')
    return `<li class="cd-intento" aria-label="${escapeHtml(it.nombre)} — ${etiqueta}">${quien}${ORDEN_CASILLAS.map((k) => casillaHtml(it, k)).join('')}</li>`
  })
  for (let i = estado.intentos.length; i < INTENTOS; i++) filas.push('<li class="cd-intento cd-intento-vacio"></li>')
  $('cdIntentos').innerHTML = filas.join('')
}

// ── El final ──
function pintarFinal() {
  marcarAcabado(terminado())
  const final = $('cdFinal')
  if (!terminado()) {
    final.classList.add('hidden')
    $('cdAcciones').classList.remove('hidden')
    return
  }
  $('cdAcciones').classList.add('hidden')
  if (!respuesta) { final.classList.add('hidden'); return }
  const n = estado.intentos.length
  const nombre = nombreDeCarta(respuesta)
  final.className = `cd-final rj-final${estado.acertada ? '' : ' fallado'}`
  // «Reta a un amigo» (1493): tu marcador, para el cara a cara y el enlace.
  const marcador = { p: estado.acertada ? estado.intentos.length : null }
  marcador.cuenta = `${marcador.p ?? 'X'}/${INTENTOS}`
  final.innerHTML = `
    <p class="rj-final-titulo cd-final-titulo">${estado.acertada ? `¡Acertada en ${n}!` : `Era ${escapeHtml(nombre)}`}</p>
    <p class="subtext cd-final-sub">${escapeHtml(nombre)} · ${escapeHtml(nombreDeSet(respuesta.tcg_sets) || respuesta.set_id)} · ${escapeHtml(respuesta.local_id || '')}<span id="cdGente"></span> · toca la carta para ver su ficha</p>
    ${libre ? '' : caraACaraHtml({ juego: 'carta', dia, ...marcador })}<div id="cdPremios"></div>
    <div class="cd-camino" aria-hidden="true">${estado.intentos.map((it) => `<span>${ORDEN_CASILLAS.map((k) => `<i class="${esAcierto(it) ? 'si' : estadoDe(it, k)}"></i>`).join('')}</span>`).join('')}</div>
    <div id="cdReparto"></div>
    ${salidasHtml({ juego: 'carta', ruta: '/carta-del-dia', dia: hoy, libre, compartirId: 'cdCompartir', cuentaId: 'cdCuenta' , reta: true })}`
  final.classList.remove('hidden')
  $('cdCompartir')?.addEventListener('click', compartir)
  if (!libre) engancharReta(final, { juego: 'carta', ruta: '/carta-del-dia', dia, titulo: '¿Qué carta es?', ...marcador })
  pararCuenta()
  pararCuenta = cuentaAtras($('cdCuenta'), 'Mañana, otra:')
  if (libre) return
  pintarPremios()
  estadisticas('carta', dia).then((s) => { const c = $('cdGente'); if (c) c.textContent = genteHtml(s) }).catch(() => {})
}

function pintarPremios() {
  const caja = $('cdPremios')
  if (!caja) return
  const r = guardado || (numeros?.hoy?.carta ? { nuevo: false, xp: numeros.hoy.carta.xp } : sesion ? null : { sinCuenta: true })
  caja.innerHTML = premiosHtml(r, {
    posible: xpDe('carta', { acertada: estado.acertada, intentos: estado.intentos.length }),
    volver: '/carta-del-dia',
    racha: rachaDeDias(diasAcertados(), dia),
    rachaTexto: 'acertando seguidos',
  })
  let cuentas = numeros?.cartaIntentos || null
  if (!cuentas) {
    cuentas = {}
    for (const v of Object.values(leerJson(CLAVE_HISTORIAL, {}))) if (v > 0) cuentas[v] = (cuentas[v] || 0) + 1
  }
  if (estado.acertada && !Object.keys(cuentas).length) cuentas = { [estado.intentos.length]: 1 }
  $('cdReparto').innerHTML = Object.keys(cuentas).length ? repartoHtml(cuentas, { tuyo: estado.acertada ? estado.intentos.length : null }) : ''
}

async function imagenDelResultado(formato) {
  const [{ pintarResultadoReto }, { fotoParaElLienzo }] = await Promise.all([import('./reto-imagen.js'), import('./imagen-compartir.js')])
  const foto = await fotoParaElLienzo(cadenaDeEscaneo(respuesta, respuesta?.tcg_sets?.tcg_online_code || null, 'high'))
  return pintarResultadoReto(document.createElement('canvas'), {
    titulo: '¿Qué carta es?',
    cuenta: `${estado.acertada ? estado.intentos.length : 'X'}/${INTENTOS}`,
    numero: numeroDelDia(dia),
    lema: 'Adivina la carta del día, cada día',
    filas: estado.intentos.map((it) => (esAcierto(it) ? [true, true, true, true] : ORDEN_CASILLAS.map((k) => estadoDe(it, k) === 'si'))),
    racha: rachaDeDias(diasAcertados(), dia),
    enlace: ENLACE,
    foto,
    fotoNombre: '',
    formato,
  })
}

const textoCompartido = () => textoParaCompartir({
  dia,
  comparaciones: estado.intentos.map((it) => it.det || it.casillas),
  acertada: estado.acertada,
  rachaDias: rachaDeDias(diasAcertados(), dia),
})

function pintarTodo() {
  pintarFoto()
  pintarPistas()
  pintarRanuras()
  pintarIntentos()
  pintarFinal()
  $('cdSub').textContent = `${libre ? 'Partida libre' : `Reto #${numeroDelDia(dia)}`} · ${terminado() ? 'resuelta' : `intento ${estado.intentos.length + 1} de ${INTENTOS}`}`
}

async function compartir() {
  const { abrirHojaCompartir } = await import('./compartir-hoja.js')
  await abrirHojaCompartir({ titulo: '¿Qué carta es?', texto: textoCompartido(), imagen: imagenDelResultado, nombre: `carta-del-dia-${numeroDelDia(dia)}` })
}

export function abrirSobre(caja) {
  if (!caja || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  caja.querySelector('.cd-sobre')?.remove()
  caja.insertAdjacentHTML('beforeend', '<span class="cd-sobre" aria-hidden="true"><span class="cd-sobre-tapa"></span><span class="cd-sobre-cuerpo"></span></span>')
  caja.classList.remove('sale')
  void caja.offsetWidth
  caja.classList.add('sale')
  setTimeout(() => { caja.querySelector('.cd-sobre')?.remove(); caja.classList.remove('sale') }, 1800)
  return true
}

// Lo que se pinta de una carta que has dicho (de su fila del catálogo).
function intentoDe(id, det) {
  const carta = conocidas.get(id) || { id }
  return {
    id,
    nombre: nombreDeCarta(carta) || id,
    set: nombreDeSet(carta.tcg_sets) || carta.set_id || '',
    num: carta.local_id || '',
    foto: carta.name ? cadenaDeEscaneo(carta, carta?.tcg_sets?.tcg_online_code || null)[0] || '' : '',
    det,
    casillas: comoBooleanas(det),
    valores: carta.name ? { era: nombreDeEra(carta), tipo: tipoEs((carta.types || [])[0]) || '—', rareza: rarezaDeCarta(carta) || '—' } : {},
  }
}

async function aplicar(r) {
  const e = r?.estado || {}
  const faltan = (e.intentos || []).map((it) => it.id).filter((id) => !conocidas.get(id)?.name)
  if (e.respuesta && !conocidas.get(e.respuesta)?.name) faltan.push(e.respuesta)
  if (faltan.length) {
    const { data } = await supabase.from('tcg_cards').select(`${COLUMNAS_INTENTO},illustrator`).eq('market', 'WEST').in('id', [...new Set(faltan)])
    for (const c of data || []) conocidas.set(c.id, c)
  }
  estado = { dia, intentos: (e.intentos || []).map((it) => intentoDe(it.id, it.det)), acertada: Boolean(e.acertada), terminada: Boolean(e.terminada) }
  pistas = e.pistas || {}
  foto = e.foto || foto
  respuesta = e.respuesta ? conocidas.get(e.respuesta) || null : null
  if (r?.guardado) guardado = r.guardado
  guardarEstado()
}

async function intentar(carta) {
  if (terminado() || jugando) return
  jugando = true
  conocidas.set(carta.id, carta)
  const antes = terminado()
  let r
  try {
    r = await arbitro.jugar({ carta: carta.id })
  } catch (e) {
    jugando = false
    showToast(e.message || 'No se ha podido comprobar. Inténtalo de nuevo.', 'error')
    return
  }
  jugando = false
  mirando = null
  await aplicar(r)
  if (estado.acertada) apuntarAcierto()
  if (terminado()) apuntarHistorial()
  $('nvElegir').close()
  vaciarBuscador()
  pintarTodo()
  if (terminado() && !antes) abrirSobre($('cdRecorte'))
}

let esperaBusqueda = null
let turnoBusqueda = 0
let setsDeLogos = null
// Las del español van con acento: con una sola escritura faltaban 3.356 (toda la era Mega).
const soloPokemon = (q) => q.in('category', ['Pokemon', 'Pokémon'])

async function setsConLogo() {
  if (!setsDeLogos) setsDeLogos = await setsDelCatalogo('WEST', { cliente: supabase }).catch(() => [])
  return setsDeLogos
}

function resultadoHtml(c, set = null) {
  const [primera, ...resto] = cadenaDeEscaneo(c, c?.tcg_sets?.tcg_online_code || null)
  const salto = "var r=(this.dataset.respaldos||'').split(' ').filter(Boolean);if(r.length){this.src=r.shift();this.dataset.respaldos=r.join(' ')}else{this.remove()}"
  const total = Number(set?.card_count_official) || 0
  const numero = `${c.local_id}${total && /^\d+$/.test(String(c.local_id)) ? `/${total}` : ''}`
  return `<button type="button" class="nv-resultado" data-elegir="${escapeHtml(c.id)}" aria-label="${escapeHtml(nombreDeCarta(c))}, ${escapeHtml(nombreDeSet(c.tcg_sets) || c.set_id)} ${escapeHtml(c.local_id)}">
      <span class="nv-resultado-carta">${primera ? `<img src="${primera}"${resto.length ? ` data-respaldos="${resto.join(' ')}"` : ''} onerror="${salto}" alt="" width="245" height="342" loading="lazy" />` : ''}</span>
      <span class="nv-resultado-pie"><b>${escapeHtml(nombreDeCarta(c))}</b><small>${escapeHtml(numero)}</small></span>
    </button>`
}

// Las cartas ya ordenadas, con una cabecera cada vez que cambia la expansión.
export function gruposHtml(lista, sets = []) {
  const porSet = new Map(sets.map((x) => [x.id, x]))
  const cuantas = new Map()
  for (const c of lista) cuantas.set(c.set_id, (cuantas.get(c.set_id) || 0) + 1)
  let actual = null
  const partes = []
  for (const c of lista) {
    if (c.set_id !== actual) {
      actual = c.set_id
      const set = porSet.get(c.set_id) || { id: c.set_id, ...(c.tcg_sets || {}) }
      const logos = [set.logo_tcggo, set.logo_scrydex, set.logo_path ? urlDeLogo(set.logo_path, 'WEST') : null].filter(Boolean)
      const anio = String(set.release_date || c.tcg_sets?.release_date || '').slice(0, 4)
      const n = cuantas.get(c.set_id)
      partes.push(`<div class="nv-grupo" data-grupo-set="${escapeHtml(c.set_id)}">
        <span class="nv-grupo-logo">${logos.length ? `<img ${atributosDeEscaneo(logos)} alt="" width="96" height="48" loading="lazy" />` : ''}</span>
        <span class="nv-grupo-texto"><b>${escapeHtml(nombreDeSet(set) || nombreDeSet(c.tcg_sets) || c.set_id)}</b><small>${escapeHtml([anio, `${n} ${n === 1 ? 'carta' : 'cartas'}`].filter(Boolean).join(' · '))}</small></span>
      </div>`)
    }
    partes.push(resultadoHtml(c, porSet.get(c.set_id)))
  }
  return partes.join('')
}

async function buscar() {
  const mio = ++turnoBusqueda
  const texto = $('nvBuscar').value.trim()
  const set = $('nvSet').value
  const caja = $('nvResultados')
  if (!texto && !set) {
    caja.innerHTML = '<p class="subtext">Escribe el nombre que crees que es, o elige una expansión.</p>'
    return
  }
  let lista
  let leida = {}
  let sets = []
  try {
    sets = await setsConLogo()
    if (!texto) {
      // La expansión entera, por número: aquí no hay nombre que leer.
      lista = await buscarCartasUnaVez('', 400, { columnas: COLUMNAS_INTENTO, market: 'WEST', filtrar: (q) => soloPokemon(q).eq('set_id', set) })
    } else {
      const r = await buscarComoEnCartas(texto, TOPE_CARTAS, { columnas: COLUMNAS_INTENTO, market: 'WEST', sets, filtrar: (q) => (set ? soloPokemon(q).eq('set_id', set) : soloPokemon(q)) })
      lista = r.lista
      leida = r.leida
    }
  } catch (error) {
    if (mio !== turnoBusqueda) return
    caja.innerHTML = `<p class="subtext">No se ha podido buscar: ${escapeHtml(error.message)}</p>`
    return
  }
  if (mio !== turnoBusqueda) return
  if (!lista.length) {
    caja.innerHTML = '<p class="subtext">No encuentro ninguna carta así.</p>'
    return
  }
  const enOrden = ordenarPorExpansion(lista, leida, sets)
  buscar.ultimas = new Map(enOrden.map((c) => [c.id, c]))
  caja.innerHTML = gruposHtml(enOrden, sets) +
    (lista.length >= TOPE_CARTAS ? '<p class="subtext">Hay más: escribe más del nombre o elige la expansión.</p>' : '')
  caja.scrollTop = 0
}

function vaciarBuscador() {
  clearTimeout(esperaBusqueda)
  turnoBusqueda++
  $('nvBuscar').value = ''
  $('nvSet').value = ''
  $('nvResultados').innerHTML = ''
  buscar.ultimas = null
}

async function init() {
  $('cdLupa').innerHTML = icons.search(18)
  // Los nombres de las eras, desde el principio (1743): los intentos de antes se escriben al abrir,
  // y si llegaban después salía «sm» en vez de «Sol y Luna».
  const pideEras = supabase.from('tcg_eras').select('id,nombre').eq('market', 'WEST')
    .then(({ data }) => { eras = new Map((data || []).map((e) => [String(e.id).toLowerCase(), e.nombre])) }, () => {})
  let r
  try {
    r = await traerRetoConFotos('carta-del-dia', { libre, cadenasDe: (x) => (x.foto ? [[x.foto]] : []) })
    if (!r.dia || !r.foto) throw new Error('sin carta')
    dia = r.dia
    foto = r.foto
    ayer = r.ayer || null
    arbitro = partida('carta', { dia, libre })
    const abierta = await arbitro.abrir()
    await pideEras
    await aplicar(abierta)
  } catch (err) {
    $('cdSub').classList.add('rj-sin')
    document.querySelector('.cd-tablero')?.classList.add('hidden')
    $('cdSub').textContent = err.sinFoto ? TEXTO_SIN_FOTO : err.sinArbitro ? err.message : 'Hoy no se ha podido traer la carta. Vuelve en un rato.'
    $('cdAcciones').classList.add('hidden')
    // Con salida (1325): los otros retos del día sí pueden estar.
    $('cdSub').insertAdjacentHTML('afterend', `<div class="vacio-salidas">${['<a class="btn-primary" href="/retos">Otros retos de hoy</a>', '<a class="btn-secondary" href="/carta-del-dia">Reintentar</a>'].join('')}</div>`)
    return
  }
  if (libre) $('cdSub').insertAdjacentHTML('afterend', avisoLibreHtml(hechoHoy(hoy)('carta'), '/carta-del-dia'))
  else llegadaDeReta({ juego: 'carta', dia, titulo: '¿Qué carta es?', antesDe: $('cdSub') })
  // La carta resuelta se toca y abre su ficha (988: sin botón «Ver la carta»).
  // 1613: en su pop-up, sin irse del reto; la ficha completa solo si el pop-up no puede.
  const abrirFicha = () => {
    if (!terminado() || !respuesta) return
    const ruta = rutaDeCarta(respuesta)
    import('./ficha-rapida.js')
      .then((m) => m.abrirCartaDeEnlace(new URL(ruta, location.href)))
      .then((ok) => { if (!ok) location.href = ruta })
      .catch(() => { location.href = ruta })
  }
  $('cdRecorte').addEventListener('click', abrirFicha)
  $('cdRecorte').addEventListener('keydown', (e) => { if (e.key === 'Enter') abrirFicha() })
  // «Ayer era X»: lo que hace volver a quien no jugó ayer.
  if (ayer?.name) {
    $('cdAyer').textContent = `Ayer era ${nombreDeCarta(ayer)}${ayer.tcg_sets ? ` (${nombreDeSet(ayer.tcg_sets)})` : ''}.`
    $('cdAyer').hidden = false
  }
  sesion = await getSession().catch(() => null)
  pintarTodo()
  if (sesion && !libre) misNumeros(400).then((n) => { numeros = n; pintarPremios() }).catch(() => {})
  // Las expansiones del buscador, de fondo.
  setsDelMercado('WEST').then((sets) => {
    $('nvSet').innerHTML = '<option value="">Todas</option>' + sets.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(nombreDeSet(s) || s.id)}</option>`).join('')
  }).catch(() => {})

  $('cdRanuras').addEventListener('click', (e) => {
    const b = e.target.closest('[data-intento]')
    if (!b) return
    mirando = Number(b.dataset.intento)
    pintarRanuras()
  })
  $('cdMirarFoto').addEventListener('click', () => {
    const grande = $('cdMirar').classList.toggle('grande')
    $('cdMirarFoto').setAttribute('aria-expanded', String(grande))
    $('cdMirarFoto').setAttribute('aria-label', grande ? 'Ver la carta más pequeña' : 'Ver la carta más grande')
  })
  $('cdAdivinar').addEventListener('click', () => {
    $('nvElegir').showModal()
    $('nvBuscar').focus()
  })
  $('nvBuscar').addEventListener('input', () => {
    clearTimeout(esperaBusqueda)
    esperaBusqueda = setTimeout(buscar, 250)
  })
  $('nvSet').addEventListener('change', buscar)
  $('nvResultados').addEventListener('click', (e) => {
    const b = e.target.closest('[data-elegir]')
    const c = b && buscar.ultimas?.get(b.dataset.elegir)
    if (c) intentar(c)
  })
  $('nvElegir').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close()
  })
  $('nvElegir').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.currentTarget.close()
  })
}

init()
