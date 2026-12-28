import { escapeHtml, getSession, avatarStyle } from './app.js'
import { icons } from './icons.js'
import { supabase } from './supabase.js'
import { hoyISO } from './reto-diario.js'
import { RETOS, XP_DIA_PERFECTO, resumenLocal, resumenDeBase } from './retos-xp.js'
import { misNumeros } from './retos-datos.js'
import { hastaManana } from './retos-ui.js'
import { getAllAchievements } from './gamification.js'
import { ligaLadoHtml } from './retos-liga.js'

const $ = (id) => document.getElementById(id)
const hoy = hoyISO()
const ID_ESTADO = { carta: 'rtCartaEstado', caro: 'rtMasCaroEstado', silueta: 'rtSiluetaEstado', ordena: 'rtOrdenaEstado', expansion: 'rtExpansionEstado', parejas: 'rtParejasEstado' }
// «Nuevo» en la baldosa de un reto hasta este día (la primera semana).
const NUEVO_HASTA = { parejas: '2026-10-30' }
// Los tipos de logro que son de los retos (los de la migración retos-xp).
const TIPOS_DE_RETOS = ['retos_racha', 'retos_perfectos', 'carta_primera', 'carta_aciertos', 'caro_perfectos', 'retos_jugados']
const COLOR_DE_RAREZA = { bronze: 'var(--rarity-bronze)', silver: 'var(--rarity-silver)', gold: 'var(--rarity-gold)', platinum: 'var(--rarity-platinum)' }

export function calendarioHtml(dias, hoyDia, n = 60, { cifras = null } = {}) {
  const cuantos = Array.isArray(dias) ? Object.fromEntries(dias.map((d) => [d, 1])) : dias || {}
  const [y, m, d] = hoyDia.split('-').map(Number)
  const celdas = []
  let jugados = 0
  for (let i = n - 1; i >= 0; i--) {
    const dia = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10)
    const k = Number(cuantos[dia]) || 0
    if (k) jugados++
    const tono = k >= 5 ? ' jugado n3' : k >= 3 ? ' jugado n2' : k ? ' jugado' : ''
    celdas.push(`<i class="rt-dia${tono}${i === 0 ? ' hoy' : ''}" title="${dia}"${k ? ` data-retos="${k}"` : ''}></i>`)
  }
  const datos = cifras
    ? `<div class="rt-cifras">${cifras.map(([v, t]) => `<div class="rt-cifra"><b>${v}</b><small>${escapeHtml(t)}</small></div>`).join('')}</div>`
    : `<p class="subtext">${jugados} ${jugados === 1 ? 'día jugado' : 'días jugados'}</p>`
  return `<h2>Tus últimos ${n} días</h2>
    <div class="rt-calendario-caja">
      <div>
        <div class="rt-dias" role="img" aria-label="${jugados} de ${n} días jugados">${celdas.join('')}</div>
        <p class="rt-leyenda">Ninguno <i class="rt-ley"></i><i class="rt-ley jugado"></i><i class="rt-ley jugado n2"></i><i class="rt-ley jugado n3"></i> Todos</p>
      </div>
      ${datos}
    </div>`
}

// Tus logros de retos, con su barra.
async function pintarLogros(numeros, session) {
  const caja = $('rtLogros')
  let logros = []
  try {
    logros = (await getAllAchievements()).filter((a) => TIPOS_DE_RETOS.includes(a.condition?.type))
  } catch {}
  if (!logros.length) return
  let tuyos = []
  if (session) {
    try {
      const { data } = await supabase.from('user_profiles').select('achievements').eq('id', session.user.id).single()
      tuyos = data?.achievements || []
    } catch {}
  }
  const valor = { retos_racha: numeros?.mejorRacha, retos_perfectos: numeros?.diasPerfectos, carta_primera: numeros?.cartaPrimera, carta_aciertos: numeros?.cartaAciertos, caro_perfectos: numeros?.caroPerfectos, retos_jugados: numeros?.jugados }
  caja.innerHTML = `<h2>Tus logros de retos</h2>
    <p class="subtext">${session ? 'Cada logro da su XP al conseguirlo.' : '<a href="/auth.html?registro=1&amp;volver=/retos">Crea tu cuenta</a> para conseguirlos.'}</p>
    <div class="rt-logros">${logros.map((a) => {
      const meta = Number(a.condition?.count) || 1
      const v = Math.min(meta, Number(valor[a.condition.type]) || 0)
      const hecho = tuyos.includes(a.id)
      const icono = icons[a.emoji] || icons.medal
      return `<div class="rt-logro${hecho ? ' hecho' : ''}" style="--chapa:${COLOR_DE_RAREZA[a.rarity] || 'var(--navy)'}"><span class="rt-medalla">${icono(22)}</span><b>${escapeHtml(a.title)}</b><small>${escapeHtml(a.description || '')}${hecho ? ' · conseguido' : session && meta > 1 ? ` · ${v} de ${meta}` : ''}</small><span class="rt-barra"><i style="width:${hecho ? 100 : Math.round((v / meta) * 100)}%"></i></span></div>`
    }).join('')}</div>`
  caja.classList.remove('hidden')
}

const leer = (clave) => { try { return JSON.parse(localStorage.getItem(clave) || 'null') } catch { return null } }

function resumenDe(juego, numeros) {
  const reto = RETOS.find((r) => r.juego === juego)
  return resumenDeBase(juego, numeros?.hoy?.[juego]) || resumenLocal(juego, reto?.local ? leer(reto.local) : null, hoy)
}

function pintarJuego(juego, r) {
  const caja = $(ID_ESTADO[juego])
  const reto = RETOS.find((x) => x.juego === juego)
  if (!caja || !reto) return
  const sello = $(`rtSello-${juego}`)
  if (sello) {
    sello.classList.toggle('hidden', !r?.hecho && !r?.empezado)
    sello.classList.toggle('ok', Boolean(r?.hecho))
    sello.innerHTML = r?.hecho ? `${icons.checkCircle(12)} Hecho` : `${icons.clock(12)} A medias`
  }
  caja.classList.toggle('hecho', Boolean(r?.hecho))
  const cuerpo = caja.closest('.rt-cuerpo')
  if (cuerpo) {
    const xp = r?.hecho && r.xp ? r.xp : Number(/\+(\d+)/.exec(reto.chips[0] || '')?.[1]) || 0
    cuerpo.querySelector('.rt-xp-chapa')?.remove()
    if (xp) cuerpo.insertAdjacentHTML('beforeend', `<span class="rt-xp-chapa${r?.hecho ? ' ganada' : ''}">+${xp} XP</span>`)
  }
  caja.innerHTML = r?.hecho
    ? `Hecho · ${escapeHtml(r.texto)}${r.xp ? `<span class="rt-estado-xp"> · +${r.xp} XP</span>` : ''}`
    : r?.empezado
      ? `A medias · ${escapeHtml(r.texto)}`
      : escapeHtml(reto.chips.join(' · '))
}

export function anilloHtml(hechos, total = 6) {
  const tramos = Array.from({ length: total }, (_, i) => `<circle cx="50" cy="50" r="42" pathLength="${total * 10}" stroke-dasharray="8.6 ${total * 10 - 8.6}" stroke-dashoffset="${-i * 10 - 0.7}" class="${i < hechos ? 'lleno' : ''}" />`).join('')
  return `<svg viewBox="0 0 100 100" width="96" height="96">${tramos}</svg><b>${hechos}<small>/${total}</small></b>`
}

let puestoEnLiga = null
export function puestoHtml(puesto) {
  return puesto ? `<span class="banda-s-cifra rt-puesto" id="rtPuesto"><b>Nº ${puesto}</b><small>en la liga</small></span>` : ''
}
function ponerPuestoEnPildora(puesto) {
  puestoEnLiga = puesto || null
  const dia = $('rtDia')
  if (!dia) return
  $('rtPuesto')?.remove()
  if (puestoEnLiga) dia.insertAdjacentHTML('beforeend', puestoHtml(puestoEnLiga))
}

// LOS SEIS SEGUIDOS (1553, «Repaso de la web», D): la semana con una llamita
// por día jugado y el botón que lleva al siguiente reto sin hacer; el
// «Siguiente» del final de cada reto ya encadena con el que falta, así que se
// hacen los seis sin volver a esta lista. Puro: lo prueba Node.
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export function semanaHtml(dias, hoyDia) {
  const cuantos = Array.isArray(dias) ? Object.fromEntries(dias.map((d) => [d, 1])) : dias || {}
  const h = new Date(`${hoyDia}T00:00:00Z`)
  const lunes = new Date(h.getTime() - ((h.getUTCDay() + 6) % 7) * 864e5)
  let jugados = 0
  const celdas = LETRAS.map((letra, i) => {
    const d = new Date(lunes.getTime() + i * 864e5).toISOString().slice(0, 10)
    const si = Number(cuantos[d]) > 0
    if (si) jugados++
    const clase = [si ? 'si' : '', d === hoyDia ? 'hoy' : '', d > hoyDia ? 'luego' : ''].filter(Boolean).join(' ')
    return `<span class="rt-sem-dia${clase ? ` ${clase}` : ''}"><i>${si ? icons.flame(14) : ''}</i><small>${d === hoyDia ? 'Hoy' : letra}</small></span>`
  })
  return `<div class="rt-semana" role="img" aria-label="Esta semana: ${jugados} ${jugados === 1 ? 'día jugado' : 'días jugados'}">${celdas.join('')}</div>`
}
export function seguirHtml(hechos) {
  const falta = RETOS.filter((r) => !hechos.has(r.juego))
  if (!falta.length) return ''
  const texto = falta.length === RETOS.length ? 'Empezar los seis' : `Seguir: ${falta.length === 1 ? 'queda 1' : `quedan ${falta.length}`}`
  return `<a class="btn-primary rt-seguir" href="${escapeHtml(falta[0].ruta)}">${icons.zap(16)}<span>${texto}</span><small>${escapeHtml(falta[0].titulo)}</small></a>`
}
// Sin cuenta, los días salen de lo que cada reto apunta en este navegador.
function diasDelNavegador() {
  const dias = {}
  for (const k of ['carta-del-dia-acertados', 'mas-caro-jugados', 'quien-es-acertados', 'ordena-precio-acertados', 'que-expansion-jugados', 'parejas-jugados']) {
    try { for (const d of JSON.parse(localStorage.getItem(`pokedoc-${k}`) || '[]')) if (typeof d === 'string') dias[d] = 1 } catch {}
  }
  return dias
}

// La píldora de arriba, el anillo y la frase del día perfecto.
let pararCuenta = () => {}
function pintarDia(hechos, numeros, session) {
  const total = RETOS.length
  const partes = [`<span class="sr-only" id="rtHechos">${hechos}/${total} hoy</span>`]
  if (numeros) partes.push(`<span class="banda-s-cifra rt-xp"><b>${numeros.xpHoy || 0}</b><small>XP hoy</small></span>`)
  if (numeros) partes.push(`<span class="banda-s-cifra rt-fuego"><b>${numeros.racha || 0}</b><small>${numeros.racha === 1 ? 'día de racha' : 'días de racha'}</small></span>`)
  $('rtDia').innerHTML = partes.join('') + puestoHtml(puestoEnLiga)
  const p = $('rtPerfecto')
  p.classList.toggle('hecho', hechos >= total)
  const anillo = $('rtAnillo')
  if (anillo) {
    anillo.innerHTML = anilloHtml(hechos, total)
    anillo.classList.toggle('hecho', hechos >= total)
  }
  const falta = total - hechos
  const conCuenta = session ? '' : ' <a href="/auth.html?registro=1&amp;volver=/retos">Crea tu cuenta</a> y cada reto da XP.'
  const pintar = () => {
    const cuenta = `los de mañana salen en <b>${hastaManana()}</b>`
    $('rtPerfectoTexto').innerHTML = hechos >= total
      ? `¡Día perfecto!${session ? ` +${XP_DIA_PERFECTO} XP extra` : ''} · ${cuenta}${conCuenta}`
      : `Día perfecto: ${falta === 1 ? 'te falta uno' : `te faltan ${falta}`} (+${XP_DIA_PERFECTO} XP) · ${cuenta}${conCuenta}`
  }
  pararCuenta()
  pintar()
  const t = setInterval(pintar, 1000)
  pararCuenta = () => clearInterval(t)
}

async function pintarLiga(session, semana = null) {
  const caja = $('rtLiga')
  if (!caja) return
  const { montarClasificacion } = await import('./clasificacion.js')
  if (await montarClasificacion(caja, session, semana)) caja.classList.remove('hidden')
}

// En el PC la liga ya va al lado: la clasificación entera se guarda arriba de
// «Tu historial». En el móvil se queda a la vista, debajo de los seis (1718).
const enPc = () => window.matchMedia('(min-width: 1000px)').matches
function guardarLigaEnElHistorial() {
  $('rtHistorialCuerpo')?.prepend($('rtLiga'))
  $('rtLiga')?.classList.remove('rt-liga-movil')
  if ($('rtHistorialQue')) $('rtHistorialQue').textContent = 'La clasificación, «Hoy en PokeDoc», tus logros y tus últimos 60 días'
}

function irAClasificacion() {
  if (location.hash !== '#clasificacion') return
  const d = $('rtHistorial')
  if (d?.contains($('rtLiga'))) d.open = true
  setTimeout(() => $('rtLiga')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400)
}

async function pintarLigaLado(session, numeros) {
  const caja = $('rtLigaLado')
  const { data, error } = await supabase.rpc('portada_clasificacion', { p_periodo: 'semana' })
  if (error || !data) return
  ponerPuestoEnPildora(data?.tu?.puesto)
  if (!caja || !enPc()) return pintarLiga(session, data).then(irAClasificacion)
  caja.innerHTML = ligaLadoHtml(data, { racha: numeros?.racha || 0, conSesion: Boolean(session), estilo: avatarStyle })
  caja.hidden = false
  caja.parentElement?.classList.add('con-liga')
}

function pintarCalendario(numeros) {
  const caja = $('rtCalendario')
  if (!caja || !numeros?.dias) return
  caja.innerHTML = calendarioHtml(numeros.dias, hoy, 60, { cifras: [[numeros.jugados || 0, 'retos jugados'], [numeros.mejorRacha || 0, 'tu mejor racha'], [numeros.diasPerfectos || 0, 'días perfectos']] })
  // «Compartir mi mes» (873): los últimos 30 días en un texto o una imagen.
  if (numeros.jugados) {
    caja.insertAdjacentHTML('beforeend', `<p class="rt-mes-compartir"><button type="button" class="btn-secondary rt-compartir-mes">${icons.share(14)} Compartir mi mes</button></p>`)
    caja.querySelector('.rt-compartir-mes')?.addEventListener('click', () => {
      import('./mi-dia-compartir.js').then(({ compartirMiMes }) => compartirMiMes({ hoy, numeros })).catch(() => {})
    })
  }
  caja.classList.remove('hidden')
}

// Lo plegado se pide al abrirlo, una vez.
function prepararHistorial(session, numeros) {
  const d = $('rtHistorial')
  if (!d) return
  let pedido = false
  const abrir = () => {
    if (!d.open || pedido) return
    pedido = true
    if (d.contains($('rtLiga'))) pintarLiga(session).catch(() => {})
    import('./retos-comunidad.js').then(({ pintarComunidad }) => pintarComunidad($('rtComunidad'), session)).catch(() => {})
    pintarLogros(numeros, session).catch(() => {})
    pintarCalendario(numeros)
  }
  d.addEventListener('toggle', abrir)
  abrir()
  irAClasificacion()
  addEventListener('hashchange', irAClasificacion)
}

async function arrancar() {
  if (enPc()) guardarLigaEnElHistorial()
  // Lo del navegador se pinta YA (sin esperar a la base).
  for (const j of Object.keys(ID_ESTADO)) pintarJuego(j, resumenDe(j, null))
  for (const [j, hasta] of Object.entries(NUEVO_HASTA)) {
    if (hoy <= hasta) document.querySelector(`#${ID_ESTADO[j].replace('Estado', '')} .rt-arte`)?.insertAdjacentHTML('afterbegin', '<span class="rt-nuevo">Nuevo</span>')
  }
  const session = await getSession().catch(() => null)
  const numeros = session ? await misNumeros(60).catch(() => null) : null
  let hechos = 0
  for (const j of Object.keys(ID_ESTADO)) {
    const r = resumenDe(j, numeros)
    pintarJuego(j, r)
    if (r?.hecho) hechos++
  }
  pintarDia(hechos, numeros, session)
  const hechosHoy = new Set(Object.keys(ID_ESTADO).filter((j) => resumenDe(j, numeros)?.hecho))
  const dias = { ...diasDelNavegador(), ...(numeros?.dias || {}) }
  if (hechosHoy.size) dias[hoy] = dias[hoy] || hechosHoy.size
  if ($('rtSemana')) $('rtSemana').innerHTML = semanaHtml(dias, hoy)
  if ($('rtSeguir')) $('rtSeguir').innerHTML = seguirHtml(hechosHoy)
  prepararHistorial(session, numeros)
  pintarLigaLado(session, numeros).catch(() => {})
}

if (typeof document !== 'undefined' && $('rtLista')) arrancar()
