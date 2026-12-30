// Confianza en los cambios (tanda 795, NU4): «Cambio hecho» entre dos
// personas que han hablado, y «todo bien» / «hubo un problema» después. Lo
// que se enseña de alguien es «12 cambios · todos bien»; los problemas solo
// los ve la moderación. Todo pasa por las funciones de
// supabase-migration-cambios-hechos.sql: sin ella, nada se pinta.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'

export const FICHERO_MIGRACION = 'supabase-migration-cambios-hechos.sql'
const sinMigracion = (e) => ['PGRST202', 'PGRST205', '42P01', '42883'].includes(e?.code) || /Could not find|does not exist/i.test(e?.message || '')

// LA REPUTACIÓN (1224, PINGU: «que se vea que has completado trades… y así
// ver que eres confiable»). Cuenta los tratos HECHOS (cambio, venta o compra
// que llegan a «Hecho», y los «Cambio hecho» que se marcaron a mano en Mensajes
// hasta la 1269, que siguen contando) y cómo dijo el otro
// que fue. Cuatro niveles (PINGU eligió los recomendados): «Nuevo en los
// cambios» sin ninguno, «N tratos», «De fiar» con 5 o más y ningún problema,
// y «Muy de fiar» con 20 o más y al menos un 95 % «todo bien». Los problemas
// no se cuentan en público: si alguno salió mal se dice el tanto por ciento.
export const NOMBRE_DE_NIVEL = { nuevo: 'Nuevo en los cambios', tratos: '', fiar: 'De fiar', muy: 'Muy de fiar' }

// Puro. `c`: { hechos, bien, problemas? } (sin la migración 1224 no hay
// `problemas`: entonces solo cuenta «bien»).
export function nivelDe(c) {
  const hechos = Number(c?.hechos) || 0
  const bien = Number(c?.bien) || 0
  if (!hechos) return 'nuevo'
  const problemas = c?.problemas == null ? null : Number(c.problemas) || 0
  const valorados = bien + (problemas || 0)
  if (hechos >= 20 && valorados && bien / valorados >= 0.95) return 'muy'
  if (hechos >= 5 && (problemas === null ? bien >= hechos : !problemas)) return 'fiar'
  return 'tratos'
}

// Puro: el rótulo de confianza. Sin tratos, nada (un «0» no ayuda a nadie y
// señala a quien empieza), salvo donde se pide decirlo (`nuevo`: al lado de
// alguien con quien vas a tratar).
export function textoDeConfianza(c, { nuevo = false } = {}) {
  const hechos = Number(c?.hechos) || 0
  const bien = Number(c?.bien) || 0
  if (!hechos) return nuevo && c ? NOMBRE_DE_NIVEL.nuevo : ''
  const cuantos = hechos === 1 ? '1 trato' : `${hechos.toLocaleString('es-ES')} tratos`
  const nivel = nivelDe(c)
  if (nivel === 'muy' || nivel === 'fiar') return `${NOMBRE_DE_NIVEL[nivel]} · ${cuantos}`
  const problemas = c?.problemas == null ? null : Number(c.problemas) || 0
  if (problemas) return `${cuantos} · ${Math.round((bien / (bien + problemas)) * 100)} % bien`
  if (bien >= hechos) return `${cuantos} · todos bien`
  return cuantos
}

export async function cambiosDe(userId) {
  const { data, error } = await supabase.rpc('cambios_de', { p_user: userId })
  if (error) return null
  return Array.isArray(data) ? data[0] || null : data
}

// La reputación entera (1224): con la migración, de `reputacion_de`
// (hechos, bien, problemas, cambios, ventas, compras, primero y último);
// sin ella, lo de `cambios_de` (hechos y bien), que sigue valiendo.
export const FICHERO_REPUTACION = 'supabase-migration-1224-reputacion.sql'
export async function reputacionDe(userId) {
  const { data, error } = await supabase.rpc('reputacion_de', { p_user: userId })
  const fila = error ? null : (Array.isArray(data) ? data[0] : data) || null
  if (fila) return fila
  // Sin la función (o si falla), lo de antes: el sello no se pierde por esto.
  return cambiosDe(userId)
}

export async function valorarCambio(id, valor, nota = null) {
  const { error } = await supabase.rpc('cambio_valorar', { p_id: id, p_valor: valor, p_nota: nota })
  if (error) throw new Error(sinMigracion(error) ? `Falta ejecutar ${FICHERO_MIGRACION} en Supabase.` : error.message)
}

// El rótulo al lado de cada persona (798, NU4): en Cruces, el Mercado, la
// propuesta, el trato y Mensajes. Con `data-confianza-nuevo`, quien aún no ha
// cerrado ninguno sale «Nuevo en los cambios» (1224). Su color, por nivel
// (`data-nivel`, css/cambios-hechos.css).
// Quien lo pinta deja un `<span data-confianza="<id>">` vacío y llama aquí;
// una llamada por persona y se recuerda, que una lista de cruces son unas
// pocas caras. Sin cambios hechos o sin la migración, se queda vacío.
const yaPedidos = new Map()
export async function ponerConfianza(raiz) {
  if (!raiz) return
  hojaInyectada('css/cambios-hechos.css')
  const huecos = [...raiz.querySelectorAll('[data-confianza]:empty')].slice(0, 30)
  await Promise.all(huecos.map(async (h) => {
    const id = h.dataset.confianza
    if (!yaPedidos.has(id)) yaPedidos.set(id, reputacionDe(id).catch(() => null))
    const r = await yaPedidos.get(id)
    const t = textoDeConfianza(r, { nuevo: h.hasAttribute('data-confianza-nuevo') })
    if (t && h.isConnected) {
      h.textContent = t
      h.dataset.nivel = nivelDe(r)
    }
  }))
}

// ── En el perfil y en el trato (tanda 1105, PINGU: «dale» a lo recomendado) ──

// La tarjeta de reputación (1224), arriba de la pestaña Cambios del perfil:
// el nivel con su escudo, cuántos tratos de cada tipo, el último y desde
// cuándo. Con quién no sale nunca. Sin tratos, nada.
const mesYAnio = (iso) => new Date(iso).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
export function tarjetaDeReputacionHtml(r, { ahora = Date.now() } = {}) {
  const hechos = Number(r?.hechos) || 0
  if (!hechos) return ''
  const nivel = nivelDe(r)
  const titulo = NOMBRE_DE_NIVEL[nivel] || (hechos === 1 ? '1 trato hecho' : `${hechos.toLocaleString('es-ES')} tratos hechos`)
  const sub = textoDeConfianza(r).split(' · ').slice(1).join(' · ') || (NOMBRE_DE_NIVEL[nivel] ? `${hechos} tratos hechos` : '')
  const falta = nivel === 'fiar' ? Math.max(0, 20 - hechos) : nivel === 'tratos' ? Math.max(0, 5 - hechos) : 0
  const siguiente = nivel === 'fiar' ? 'Muy de fiar' : 'De fiar'
  const porTipo = r?.cambios == null ? '' : `<div class="rep-cifras">${[['cambios', 'Cambios'], ['ventas', 'Ventas'], ['compras', 'Compras']].map(([k, t]) => `<div><b>${(Number(r[k]) || 0).toLocaleString('es-ES')}</b><small>${t}</small></div>`).join('')}</div>`
  const dias = r?.ultimo ? Math.floor((ahora - new Date(r.ultimo).getTime()) / 864e5) : null
  const ultimo = dias == null ? '' : `<span>Último trato: ${dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`}</span>`
  const desde = r?.primero ? `<span>Cambiando en PokeDoc desde ${escapeHtml(mesYAnio(r.primero))}</span>` : ''
  return `<section class="rep-tarjeta" data-nivel="${nivel}" aria-label="Reputación en los cambios">
    <div class="rep-cab"><svg class="rep-escudo" viewBox="0 0 44 48" aria-hidden="true"><path d="M22 2 4 9v13c0 12 8 21 18 24 10-3 18-12 18-24V9L22 2Z"/><path class="rep-ok" d="m14 24 6 6 11-12"/></svg><span class="rep-t"><b>${escapeHtml(titulo)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span>${falta ? `<span class="rep-falta">${falta === 1 ? 'Falta 1' : `Faltan ${falta}`} para «${siguiente}»</span>` : ''}</div>
    ${porTipo}
    ${ultimo || desde ? `<div class="rep-datos">${ultimo}${desde}</div>` : ''}
  </section>`
}

export async function ponerTarjetaDeReputacion(caja, userId) {
  if (!caja || !userId) return
  hojaInyectada('css/cambios-hechos.css')
  const html = tarjetaDeReputacionHtml(await reputacionDe(userId))
  caja.querySelector(':scope > .rep-tarjeta')?.remove()
  if (html && caja.isConnected) caja.insertAdjacentHTML('afterbegin', html)
}

// Tus últimos cambios hechos (los dos lo confirmaron), o null si no se sabe.
export async function ultimosHechos(yo, limite = 5) {
  const { data, error } = await supabase.from('trade_confirmations').select('*')
    .or(`user_a.eq.${yo},user_b.eq.${yo}`).not('hecho_a_at', 'is', null).not('hecho_b_at', 'is', null)
    .order('created_at', { ascending: false }).limit(limite)
  if (error) return null
  return data || []
}

// Unas filas por id (las de los tratos hechos), o un mapa vacío.
export async function confirmacionesPorId(ids) {
  if (!ids.length) return new Map()
  const { data, error } = await supabase.from('trade_confirmations').select('*').in('id', ids)
  return new Map(error ? [] : (data || []).map((f) => [f.id, f]))
}

// Puro: lo que dijo `yo` de ese cambio, y quién era el otro.
export const miValoracion = (fila, yo) => (fila?.user_a === yo ? fila?.valoracion_a : fila?.valoracion_b) || null
export const elOtroDe = (fila, yo) => (fila?.user_a === yo ? fila?.user_b : fila?.user_a)

// «¿Qué tal con…?» con sus dos caritas (1750): `que` es 'trato' (entre personas) u 'oferta' (una compra a una tienda). Al tocar
// una se abre la hoja con los motivos (js/valoraciones.js), que se baja entonces.
export const valorarHtml = (id, nombre = '', { que = 'trato' } = {}) => `<div class="cv-valorar" data-cv-conf="${escapeHtml(id)}" data-cv-que="${que}" data-cv-nombre="${escapeHtml(nombre)}">
    <span class="cv-pregunta">¿Qué tal${nombre ? ` con ${escapeHtml(nombre)}` : ' fue'}?</span>
    <span class="cv-botones"><button type="button" data-cv="bien">${caritaSvg('excelente', 26)}<span>Todo bien</span></button><button type="button" data-cv="problema">${caritaSvg('mal', 26)}<span>Algo falló</span></button></span>
  </div>`

// Lo que se ve cuando ya está valorado. `e`: su estado (`valoraciones_estado`); `dicho`: [título, frase] de `yaValorado`.
export function valoradoHtml(id, nombre, e, dicho, { que = 'trato' } = {}) {
  if (!dicho) return ''
  return `<div class="cv-valorar cv-hecho" data-cv-conf="${escapeHtml(id)}" data-cv-que="${que}" data-cv-nombre="${escapeHtml(nombre)}">
    ${caritaSvg(e.mia.valor === 'bien' ? 'excelente' : 'mal', 30)}<span class="cv-hecho-t"><b>${escapeHtml(dicho[0])}</b>${dicho[1] ? `<small>${escapeHtml(dicho[1])}</small>` : ''}</span>
    ${e.puede ? '<button type="button" class="link-btn" data-cv="cambiar">Cambiar</button>' : ''}</div>`
}

// Un oyente por caja: abre la hoja y, al enviar, deja dicho lo que has dicho.
export function engancharValorar(caja, alAcabar = null) {
  if (!caja) return
  hojaInyectada('css/cambios-hechos.css')
  if (caja.dataset.cvEnganchado) return
  caja.dataset.cvEnganchado = '1'
  caja.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-cv]')
    const bloque = b?.closest('[data-cv-conf]')
    if (!bloque) return
    const { cvConf: id, cvQue: que = 'trato', cvNombre: nombre = '' } = bloque.dataset
    try {
      const [{ abrirValorar }, { yaValorado }] = await Promise.all([import('./valoraciones.js'), import('./valoraciones-puro.js')])
      await abrirValorar({ que, id, nombre, valor: b.dataset.cv === 'cambiar' ? null : b.dataset.cv, alAcabar: (e) => {
        if (bloque.isConnected && e?.mia) bloque.outerHTML = valoradoHtml(id, nombre, e, yaValorado(e, nombre), { que })
        alAcabar?.(id, e)
      } })
    } catch { import('./toast.js').then((m) => m.showToast('No se ha podido abrir. Prueba otra vez.', 'error')).catch(() => {}) }
  })
}

// ── LA CARITA (tanda 1567, PINGU: «que te ponga… caritas… la carita verde, la
// un poco menos verde, la amarilla, la naranja y la roja, que va de todo
// perfecto a mal, dependiendo… del porcentaje»). Puro: de la reputación a su
// carita. El tanto por ciento es el de tratos que EL OTRO dijo que fueron bien
// entre los valorados; sin valorar ninguno, cuenta como bien (nadie se quejó).
export const CARITAS = {
  excelente: { texto: 'Excelente', desde: 98 },
  muybien: { texto: 'Muy bien', desde: 95 },
  bien: { texto: 'Bien', desde: 85 },
  regular: { texto: 'Regular', desde: 70 },
  mal: { texto: 'Mal', desde: 0 },
  nuevo: { texto: 'Nuevo en los cambios', desde: null },
}
export function caritaDe(r) {
  const hechos = Number(r?.hechos) || 0
  if (!hechos) return { clave: 'nuevo', texto: CARITAS.nuevo.texto, pct: null }
  const bien = Number(r?.bien) || 0
  const problemas = r?.problemas == null ? 0 : Number(r.problemas) || 0
  const valorados = bien + problemas
  const pct = valorados ? Math.round((bien / valorados) * 100) : 100
  const clave = ['excelente', 'muybien', 'bien', 'regular'].find((k) => pct >= CARITAS[k].desde) || 'mal'
  return { clave, texto: CARITAS[clave].texto, pct }
}
const BOCAS = {
  excelente: 'M12 21c3 3.4 9 3.4 12 0',
  muybien: 'M12.5 21c2.6 2.4 8.4 2.4 11 0',
  bien: 'M12.5 22h11',
  regular: 'M12 24c3-3.2 9-3.2 12 0',
  mal: 'M12 25c3-4.2 9-4.2 12 0',
  nuevo: 'M12.5 22h11',
}
// Con su color dentro (1750): sale también donde no llega perfil.css (Mensajes, las tiendas).
export const COLOR_DE_CARITA = { excelente: '#16a34a', muybien: '#4ade80', bien: '#facc15', regular: '#fb923c', mal: '#ef4444', nuevo: '#8394a0' }
export const caritaSvg = (clave, tam = 36) =>
  `<svg class="carita" data-carita="${clave}" width="${tam}" height="${tam}" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="17" fill="${COLOR_DE_CARITA[clave] || COLOR_DE_CARITA.nuevo}"/><circle class="ojo" cx="12.5" cy="14" r="2.2" fill="#0b1219"/><circle class="ojo" cx="23.5" cy="14" r="2.2" fill="#0b1219"/><path class="boca" fill="none" stroke="#0b1219" stroke-width="2.4" stroke-linecap="round" d="${BOCAS[clave] || BOCAS.nuevo}"/></svg>`
