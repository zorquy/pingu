// LA TARJETA DE CAMBIOS DEL PERFIL (tanda 1270). PINGU: «la reputación por
// hacer tratos en la web es muy importante, pero está como ahí, es otra
// información más», y «lo de cambia da 25 busca 229 también está ahí como en
// bloque». Eligió la recomendada: UNA tarjeta, debajo de quién es (a la
// izquierda en el PC), con la reputación y su escudo arriba, lo que da y lo que
// busca en dos cifras grandes y, si has entrado, lo que tenéis en común. Junta
// lo que hasta la 1269 eran dos chapas sueltas en la cabecera: el sello de la
// 1105 (`ponerSello`) y «Cambia · da N · busca M» de la 887 (`ponerChapa`).
//
// Le llegan tres cosas por separado y a destiempo: la reputación (la pide ella
// al montarse), las cuentas de lo que da y busca (`ponerCuentas`, desde la
// pestaña Cambios, que ya las calcula) y el cruce (`ponerComun`, cuando lo pinta
// la pestaña). Cada una repinta; sin tratos ni nada que dar o buscar, no sale.
//
// Desde la 1560 (PINGU eligió la A de «Perfil, otra vuelta»), la tarjeta va en
// el Resumen como una banda y la confianza sube a la cabecera, junto a las
// cifras, en un SELLO (`selloTexto`): es lo primero que mira quien piensa en
// cambiar contigo. Con algún trato con problema, el sello no dice «todos bien».
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { reputacionDe, nivelDe, textoDeConfianza, NOMBRE_DE_NIVEL, caritaDe, caritaSvg } from './cambios-hechos.js'
import { abrirPestania } from './perfil-pestanias.js'
import { ponerHtml } from './pintar-sin-tirar.js'

const estado = { caja: null, persona: null, sesion: null, propia: false, rep: null, cuentas: null, comun: null, cartas: null }

const n = (v) => (Number(v) || 0).toLocaleString('es-ES')
const mesYAnio = (iso) => new Date(iso).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

// Puro: lo prueba node. `rep` de `reputacionDe`, `cuentas` { da, busca },
// `comun` { teDa, leDas } o null (no se sabe todavía / sin sesión).
export function truequeHtml({ rep = null, cuentas = null, comun = null, propia = false, conSesion = false, nombre = '', cartas = null } = {}) {
  const hechos = Number(rep?.hechos) || 0
  const da = Number(cuentas?.da) || 0
  const busca = Number(cuentas?.busca) || 0
  const tiene = Number(cartas?.n) || 0
  if (!hechos && !da && !busca && !tiene) return ''
  const nivel = nivelDe(rep)
  const titulo = NOMBRE_DE_NIVEL[nivel] || (hechos === 1 ? '1 trato hecho' : `${n(hechos)} tratos hechos`)
  const detalle = [hechos ? textoDeConfianza(rep).split(' · ').filter((x) => x !== titulo && x !== NOMBRE_DE_NIVEL[nivel]).join(' · ') || null : 'Aún sin tratos en PokeDoc', rep?.primero ? `desde ${mesYAnio(rep.primero)}` : null]
    .filter(Boolean)
    .join(' · ')
  // La carita de color según cómo le han ido los tratos (1567), donde estaba
  // el escudo; al tocarla, la hoja con todos sus tratos.
  const cara = caritaDe(rep)
  const escudo = caritaSvg(cara.clave, 40)
  const accion = propia
    ? '<a class="btn-secondary pt-accion" href="/mi-coleccion?ver=cambios">Tus cambios</a>'
    : conSesion
      ? `<button type="button" class="btn-primary pt-accion" data-pt-proponer>${icons.refreshCw(15)}<span>Proponer cambio</span></button>`
      : `<a class="btn-secondary pt-accion" href="/auth.html?registro=1&amp;volver=${encodeURIComponent(typeof location !== 'undefined' ? location.pathname + location.search : '/')}">Entra para cambiar</a>`
  const cifra = (valor, texto) => `<button type="button" class="pt-cifra" data-pt-ver><b>${n(valor)}</b><small>${texto}</small></button>`
  const teDa = Number(comun?.teDa) || 0
  const leDas = Number(comun?.leDas) || 0
  const partes = [teDa ? `Tiene ${n(teDa)} ${teDa === 1 ? 'carta' : 'cartas'} que buscas` : '', leDas ? `${teDa ? 'tú tienes' : 'Tienes'} ${n(leDas)} que busca` : ''].filter(Boolean)
  const lineaComun = comun && !propia && partes.length ? `<p class="pt-comun">${partes.join(' · ')}</p>` : ''
  return `<header class="pt-cab"><h2>Cambios</h2><button type="button" class="ps-ver" data-pt-ver>Ver ${icons.chevronRight(14)}</button></header>
    <div class="pt-rep" data-nivel="${nivel}">
      <button type="button" class="pt-rep-boton" data-pt-tratos title="${propia ? 'Tus tratos y cómo te han ido' : 'Sus tratos y cómo le han ido'}">${escudo}<span class="pt-rep-t"><b>${escapeHtml(hechos ? `${cara.texto} · ${titulo}` : titulo)}</b><small>${escapeHtml(detalle)}</small></span>${hechos ? icons.chevronRight(16) : ''}</button>
      ${accion}
    </div>
    ${da || busca || tiene ? `<div class="pt-dabusca">${tiene ? `<${cartas.href ? `a href="${escapeHtml(cartas.href)}"` : 'span'} class="pt-cifra pt-cartas"><b>${cartas.privada ? '—' : n(tiene)}</b><small>${tiene === 1 ? 'carta' : 'cartas'}</small></${cartas.href ? 'a' : 'span'}>` : ''}${cifra(da, `para cambiar`)}${cifra(busca, `${propia ? 'buscas' : 'busca'}`)}</div>` : ''}
    ${lineaComun}`
}

// Puro: el texto del sello de la cabecera, o '' sin tratos.
export function selloTexto(rep) {
  const hechos = Number(rep?.hechos) || 0
  if (!hechos) return ''
  const cuantos = hechos === 1 ? '1 trato hecho' : `${n(hechos)} tratos hechos`
  const nivel = nivelDe(rep)
  if (nivel === 'muy' || nivel === 'fiar') return `${NOMBRE_DE_NIVEL[nivel]} · ${cuantos}`
  const problemas = rep?.problemas == null ? 0 : Number(rep.problemas) || 0
  const bien = Number(rep?.bien) || 0
  return !problemas && bien >= hechos ? `${cuantos} · todos bien` : cuantos
}

function pintarSello() {
  const b = document.getElementById('perfilSello')
  if (!b || estado.rep === undefined) return
  const t = selloTexto(estado.rep)
  b.hidden = !t
  b.dataset.nivel = nivelDe(estado.rep)
  const html = t ? `${icons.shield(15)}<span>${escapeHtml(t)}</span>` : ''
  if (b.innerHTML !== html) b.innerHTML = html
}

function pintar() {
  pintarSello()
  const { caja } = estado
  if (!caja) return
  const html = truequeHtml({
    rep: estado.rep,
    cuentas: estado.cuentas,
    comun: estado.comun,
    propia: estado.propia,
    conSesion: Boolean(estado.sesion?.user?.id),
    nombre: estado.persona?.display_name || estado.persona?.username || '',
    cartas: estado.cartas,
  })
  // Sin tirar (1526): se pinta hasta tres veces (lo de siempre, la reputación y
  // las cuentas) y lo igual se queda. Vacía no se ve por CSS (`:empty`). Y lo
  // de la vez anterior (lo guardado del perfil) no se vacía mientras falte la
  // reputación o las cuentas: se iba y volvía, y las pestañas subían y bajaban.
  if (!html && caja.firstElementChild && (estado.rep === undefined || estado.cuentas == null)) return
  ponerHtml(caja, html)
  caja.hidden = false
}

const irACambios = () => {
  abrirPestania('cambios')
  document.getElementById('ptab-cambios')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// `adelanto` (1531): la reputación y las cuentas que ya trajo la ficha de la
// persona, para pintar la tarjeta entera a la primera.
export async function montarTrueque(caja, { persona, sesion = null, propia = false, adelanto = null } = {}) {
  if (!caja || !persona?.id) return
  Object.assign(estado, { caja, persona, sesion, propia, rep: adelanto ? adelanto.rep : undefined, cuentas: adelanto?.cuentas || estado.cuentas })
  document.getElementById('perfilSello')?.addEventListener('click', irACambios)
  caja.addEventListener('click', (e) => {
    if (e.target.closest('[data-pt-tratos]')) {
      return import('./perfil-tratos.js').then((m) => m.abrirTratos({ userId: persona.id, propia, nombre: persona.display_name || persona.username || '' })).catch(() => {})
    }
    if (e.target.closest('[data-pt-ver]')) return irACambios()
    if (e.target.closest('[data-pt-proponer]')) {
      import('./cambio-propuesta.js').then((m) => m.abrirPropuesta({ sesion, otro: persona })).catch(() => {})
    }
  })
  // Un aviso de valoraciones (1750) trae aquí con la hoja abierta; también al perfil público de uno mismo.
  if (new URLSearchParams(location.search).has('opiniones')) {
    import('./perfil-tratos.js').then((m) => m.abrirTratos({ userId: persona.id, propia: propia || sesion?.user?.id === persona.id, nombre: persona.display_name || persona.username || '' })).catch(() => {})
  }
  pintar()
  if (adelanto) return
  estado.rep = await reputacionDe(persona.id).catch(() => null)
  pintar()
}

export function ponerCuentas(cuentas) {
  estado.cuentas = cuentas
  pintar()
}

// Las cartas de su colección (1562): la tarjeta abre la parte «Colección», con
// sus cifras: cartas, para cambiar y busca. `{ n, href, privada }`.
export function ponerCartas(cartas) {
  estado.cartas = cartas
  pintar()
}

export function ponerComun(comun) {
  estado.comun = comun
  pintar()
}
