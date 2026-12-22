import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { TIPOS, porSemanas, destacadasDelMes, nombreDeMes, semanasNuevas, ultimaFecha, CLAVE_VISTO, cuentasDelMes } from './novedades-datos.js'

const $ = (id) => document.getElementById(id)
// Cuántas semanas se ven de entrada; «Ver semanas anteriores» enseña el resto.
const SEMANAS_DE_ENTRADA = 2
// Y cuántas filas por semana: PINGU quiere «menos info»; el resto, a un toque.
const FILAS_POR_SEMANA = 6

const FONDOS = ['rosa', 'azul', 'verde', 'ambar', 'cian', 'morado']

const chip = (tipo) => `<span class="nv-chip nv-${tipo}">${TIPOS[tipo].rotulo}</span>`

const enlaceSeguro = (h) => (typeof h === 'string' && /^\/(?!\/)/.test(h) ? h : null)

const ARTE = 'sprites/pokemon/other/official-artwork'
const POKEMON_DE_PORTADA = [445, 7, 151, 6, 25, 94, 197, 448, 658, 887, 384, 249, 133, 282, 1008, 4, 1]
export function pokemonDe(d) {
  const n = Number(d?.pokemon)
  if (Number.isInteger(n) && n > 0 && n < 1100) return n
  let h = 0
  for (const ch of String(d?.titulo || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return POKEMON_DE_PORTADA[h % POKEMON_DE_PORTADA.length]
}
export function destacadaHtml(d) {
  const tipo = TIPOS[d.tipo] ? d.tipo : 'nuevo'
  const fondo = FONDOS.includes(d.fondo) ? d.fondo : 'azul'
  const enlace = enlaceSeguro(d.enlace)
  const dex = pokemonDe(d)
  // `[[Arven]]` en el texto se pinta como lo que es: lo que se escribe.
  const texto = escapeHtml(d.texto || '').replace(/\[\[([^\]]+)\]\]/g, '<code>[[$1]]</code>')
  const etiqueta = enlace ? 'a' : 'div'
  const foto = `<img class="nv-dest-arte" src="https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/${ARTE}/${dex}.png" alt="" width="240" height="240" loading="lazy" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;this.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/${ARTE}/${dex}.png'}else{this.remove()}" />`
  return `<article class="nv-dest nv-dest-portada">
    <${etiqueta} class="nv-dest-dibujo nv-fondo-${fondo}"${enlace ? ` href="${escapeHtml(enlace)}"` : ''}>
      ${foto}
      <span class="nv-dest-texto">
        ${chip(tipo)}
        <h3>${escapeHtml(d.titulo)}</h3>
        <span class="sr-only">${texto}</span>
      </span>
    </${etiqueta}>
  </article>`
}

// Cada cambio con el dibujo de su sección (1541), sacada de su enlace.
const SECCIONES = [
  [/^\/(mi-coleccion\?ver=cambios|mensajes)/, 'Tratos', 'arrowLeftRight', 'oro'],
  [/^\/(retos|carta-del-dia|parejas|nueve|que-expansion|quien-es|mas-caro|ordena-precio|reto)/, 'Retos', 'zap', 'verde'],
  [/^\/(torneo|mis-partidas|mazo|constructor|meta|laboratorio|repeticiones)/, 'Jugar', 'trophy', 'morado'],
  [/^\/(aprender|guia|curso|glosario)/, 'Aprender', 'bookOpen', 'aprender'],
  [/^\/(foro|noticias|usuario|perfil|eventos|evento|tema|avisos|novedades|colabora)/, 'Comunidad', 'messageSquare', 'rosa'],
  [/^\/(mi-coleccion|cartas|carta|coleccion|lanzamientos|tienda|buscar)/, 'Colección', 'cards', 'oro'],
  [/^\/tu-/, 'Tu año', 'sparkles', 'morado'],
  [/^\/($|index|\?)/, 'Inicio', 'home', 'azul'],
]
export function seccionDe(enlace) {
  const s = enlace && SECCIONES.find(([re]) => re.test(enlace))
  return s ? { nombre: s[1], icono: s[2], color: s[3] } : { nombre: 'PokeDoc', icono: 'sparkles', color: 'azul' }
}

export function filaHtml(e) {
  const enlace = enlaceSeguro(e.enlace)
  const sec = seccionDe(enlace)
  const dentro = `<span class="nv-dibujo nv-sec-${sec.color}" aria-hidden="true">${icons[sec.icono](22)}</span><span class="nv-fila-cuerpo"><span class="nv-fila-texto">${escapeHtml(e.texto)}</span><span class="nv-fila-pie">${chip(e.tipo)}<span class="nv-seccion">${sec.nombre}</span>${enlace ? '<span class="nv-ver">Probarlo</span>' : ''}</span></span>`
  // `nv-fila-<tipo>`: el punto de su color en la línea del tiempo (1210).
  const clase = `nv-fila nv-fila-${TIPOS[e.tipo] ? e.tipo : 'mejora'}`
  return enlace ? `<a class="${clase}" href="${escapeHtml(enlace)}">${dentro}</a>` : `<div class="${clase}">${dentro}</div>`
}

// En la app (1648), una línea por cambio: su título corto (`titulo`) y su sección. La de la
// semana que trae `captura` va en grande. La web sigue con el texto entero.
const enApp = () => typeof document !== 'undefined' && document.documentElement.classList.contains('en-app')
export const tituloDe = (e) => e.titulo || String(e.texto || '').split(/[.:](?:\s|$)/)[0]
export function rotuloDeSemana(lunes, rotulo, hoy = new Date()) {
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7), 12)
  const dias = Math.round((d - new Date(`${lunes}T12:00:00`)) / 864e5)
  return dias === 0 ? 'Esta semana' : dias === 7 ? 'La semana pasada' : rotulo
}
export function filaDeLaApp(e) {
  const enlace = enlaceSeguro(e.enlace)
  const sec = seccionDe(enlace)
  const captura = /^\/assets\/novedades\/[\w-]+\.webp$/.test(e.captura || '') ? e.captura : ''
  const dentro = captura
    ? `<span class="nv-app-captura"><img src="${captura}" alt="" width="412" height="520" loading="lazy"></span><span class="nv-app-t"><b>${escapeHtml(tituloDe(e))}</b><small>${escapeHtml(e.texto)}</small></span>`
    : `<span class="nv-dibujo nv-sec-${sec.color}" aria-hidden="true">${icons[sec.icono](22)}</span><span class="nv-app-t"><b>${escapeHtml(tituloDe(e))}</b><small>${escapeHtml(sec.nombre)}</small></span>${enlace ? icons.chevronRight(20) : ''}`
  const clase = `nv-app-fila${captura ? ' nv-app-grande' : ''}`
  return enlace ? `<a class="${clase}" href="${escapeHtml(enlace)}">${dentro}</a>` : `<div class="${clase}">${dentro}</div>`
}
// La de la captura, la primera de su semana.
const deLaSemana = (entradas) => { const g = entradas.find((e) => e.captura); return g ? [g, ...entradas.filter((e) => e !== g)] : entradas }

function leerVisto() {
  try { return localStorage.getItem(CLAVE_VISTO) } catch { return null }
}
function guardarVisto(fecha) {
  try { if (fecha) localStorage.setItem(CLAVE_VISTO, fecha) } catch { /* sin almacenamiento, sin marca */ }
}

let datos = null
let filtro = null
let todas = false
const semanasAbiertas = new Set()
let vistoAlEntrar = null

function cuentaDeSemana(entradas) {
  const n = (t) => entradas.filter((e) => e.tipo === t).length
  const partes = [['nuevo', n('nuevo'), 'nueva', 'nuevas'], ['mejora', n('mejora'), 'mejora', 'mejoras'], ['arreglo', n('arreglo'), 'arreglo', 'arreglos']]
    .filter(([, k]) => k)
    .map(([t, k, uno, varios]) => `<span class="nv-cuenta nv-cuenta-${t}">${k} ${k === 1 ? uno : varios}</span>`)
  return partes.length ? `<span class="nv-cuentas">${partes.join('')}</span>` : ''
}

function pintarLista() {
  const semanas = porSemanas(datos.entradas, filtro)
  const nuevas = semanasNuevas(porSemanas(datos.entradas), vistoAlEntrar)
  const aLaVista = todas ? semanas : semanas.slice(0, SEMANAS_DE_ENTRADA)
  $('nvLista').innerHTML = aLaVista.length
    ? aLaVista.map((s) => `<section class="nv-semana en-cascada" data-semana="${s.lunes}">
        <h2 class="nv-semana-titulo"><span class="nv-semana-rotulo">${escapeHtml(enApp() ? rotuloDeSemana(s.lunes, s.rotulo) : s.rotulo)}</span>${nuevas.has(s.lunes) ? ' <span class="nv-punto">nuevo para ti</span>' : ''}${cuentaDeSemana(s.entradas)}</h2>
        <div class="nv-semana-lineas">
        ${(semanasAbiertas.has(s.lunes) ? (enApp() ? deLaSemana(s.entradas) : s.entradas) : (enApp() ? deLaSemana(s.entradas) : s.entradas).slice(0, FILAS_POR_SEMANA)).map(enApp() ? filaDeLaApp : filaHtml).join('')}
        ${!semanasAbiertas.has(s.lunes) && s.entradas.length > FILAS_POR_SEMANA ? `<button type="button" class="nv-mas-semana" data-abrir="${s.lunes}">Ver ${s.entradas.length - FILAS_POR_SEMANA} más de esta semana</button>` : ''}
        </div>
      </section>`).join('')
    : `<p class="empty-state">No hay ${filtro ? TIPOS[filtro].filtro.toLowerCase() : 'novedades'} todavía.</p>`
  $('nvMas').classList.toggle('hidden', todas || semanas.length <= SEMANAS_DE_ENTRADA)
}

function pintar() {
  const c = cuentasDelMes(datos.entradas)
  for (const [id, n] of [['nvNMes', c.total], ['nvNNuevo', c.nuevo], ['nvNArreglo', c.arreglo]]) $(id).textContent = String(n)
  const { mes, lista } = destacadasDelMes(datos.destacadas)
  $('nvDestacadasSeccion').classList.toggle('hidden', !lista.length)
  if (lista.length) {
    $('nvDestacadasTitulo').textContent = `Lo mejor de ${nombreDeMes(mes)}`
    $('nvDestacadas').innerHTML = lista.map(destacadaHtml).join('')
    import('./novedad-imagen.js').then((m) => m.montarImagenParaRedes(lista)).catch(() => {})
  }
  $('nvFiltros').innerHTML = [['', 'Todo'], ...Object.entries(TIPOS).map(([k, t]) => [k, t.filtro])]
    .map(([k, t]) => `<button type="button" class="chip-filtro nv-filtro" data-tipo="${k}" aria-pressed="${(filtro || '') === k}">${t}</button>`)
    .join('')
  $('nvFiltros').classList.remove('hidden')
  pintarLista()
}

async function arrancar() {
  vistoAlEntrar = leerVisto()
  try {
    const res = await fetch('/novedades.json', { cache: 'no-cache' })
    if (!res.ok) throw new Error(String(res.status))
    datos = await res.json()
  } catch {
    $('nvCargando').classList.add('hidden')
    $('nvError').classList.remove('hidden')
    return
  }
  $('nvCargando').classList.add('hidden')
  if (datos.foro && enlaceSeguro(datos.foro)) for (const id of ['nvForo', 'nvForoPie']) $(id).href = datos.foro
  pintar()
  guardarVisto(ultimaFecha(datos.entradas))
}

function alPulsar(ev) {
  const b = ev.target.closest('.nv-filtro')
  if (b && datos) {
    filtro = b.dataset.tipo || null
    for (const x of document.querySelectorAll('.nv-filtro')) x.setAttribute('aria-pressed', String(x === b))
    pintarLista()
    return
  }
  const abrir = ev.target.closest('[data-abrir]')
  if (abrir && datos) {
    semanasAbiertas.add(abrir.dataset.abrir)
    pintarLista()
    return
  }
  if (ev.target.closest('#nvMas') && datos) {
    todas = true
    pintarLista()
  }
}

if (typeof document !== 'undefined' && $('nvLista')) {
  document.addEventListener('click', alPulsar)
  arrancar()
}
