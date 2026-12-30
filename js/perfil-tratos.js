// La hoja de los tratos del perfil (tanda 1567, PINGU: «al darle a los tratos
// hechos… que te saque un pop-up… con todos los cambios que has hecho, si ha
// ido bien, si ha ido mal… con caritas»). Arriba la carita de la persona, su
// tanto por ciento y sus tratos por tipo; en TU perfil, además, cada trato con
// con quién, cuándo y cómo fue (o «¿Qué tal fue?» si no lo has dicho). En el de
// otra persona no sale con quién: eso nunca se enseña (1224).
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { valoradoHtml, reputacionDe, caritaDe, caritaSvg, nivelDe, NOMBRE_DE_NIVEL, ultimosHechos, miValoracion, elOtroDe, engancharValorar } from './cambios-hechos.js'

const mesYAnio = (iso) => new Date(iso).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
const n = (v) => (Number(v) || 0).toLocaleString('es-ES')

let hoja = null
function crearHoja() {
  const d = document.createElement('dialog')
  d.className = 'pl-hoja pt-hoja'
  d.setAttribute('aria-labelledby', 'ptHojaTitulo')
  document.body.append(d)
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-pt-cerrar]')) d.close()
  })
  return d
}

export async function abrirTratos({ userId, propia = false, nombre = '' } = {}) {
  if (!userId) return
  hojaInyectada('css/cambios-hechos.css')
  hoja ??= crearHoja()
  hoja.innerHTML = '<div class="pt-hoja-cab"><div class="skeleton" style="height: 90px;"></div></div>'
  if (!hoja.open) hoja.showModal()
  const { pedirOpiniones, opinionesHtml, engancharOpiniones, estadoDeValoraciones } = await import('./valoraciones.js')
  hojaInyectada('css/valoraciones.css')
  const [r, dicen] = await Promise.all([reputacionDe(userId).catch(() => null), pedirOpiniones(userId).catch(() => null)])
  const cara = caritaDe(r)
  const hechos = Number(r?.hechos) || 0
  const nivel = nivelDe(r)
  const porTipo = r?.cambios == null ? '' : `<div class="pt-hoja-cifras">${[['cambios', 'cambio', 'cambios'], ['ventas', 'venta', 'ventas'], ['compras', 'compra', 'compras']].map(([k, uno, varios]) => `<div><b>${n(r[k])}</b><small>${Number(r[k]) === 1 ? uno : varios}</small></div>`).join('')}</div>`
  const datos = [
    hechos ? `${hechos === 1 ? '1 trato' : `${n(hechos)} tratos`} · el ${cara.pct} % fueron bien` : (propia ? 'Aún no has cerrado ningún trato.' : 'Aún no ha cerrado ningún trato.'),
    NOMBRE_DE_NIVEL[nivel] && hechos ? NOMBRE_DE_NIVEL[nivel] : '',
    r?.primero ? `Cambiando en PokeDoc desde ${mesYAnio(r.primero)}` : '',
  ].filter(Boolean)
  hoja.innerHTML = `
    <button type="button" class="logro-ficha-cerrar" data-pt-cerrar aria-label="Cerrar">✕</button>
    <div class="pt-hoja-cab">
      <div class="pt-hoja-quien">${caritaSvg(cara.clave, 64)}<div><h2 id="ptHojaTitulo">${escapeHtml(cara.texto)}</h2>${datos.map((d) => `<p>${escapeHtml(d)}</p>`).join('')}</div></div>
      ${hechos ? `<div class="pl-barra pt-barra" data-carita="${cara.clave}"><i style="width:${cara.pct}%"></i></div>` : ''}
      ${porTipo}
    </div>
    <div class="pt-hoja-lista" data-pt-lista>${propia ? '<div class="skeleton" style="height: 60px;"></div>' : `<p class="pt-hoja-nota">Con quién cambia ${escapeHtml(nombre || 'esta persona')} no se enseña: solo cómo le han ido.</p>`}</div>`
  // Lo que dicen de esta persona (1750), sin el nombre de quien lo dice.
  const cuerpo = hoja.querySelector('[data-pt-lista]')
  const opiniones = dicen?.lista?.length ? `<section class="pt-hoja-dicen"><h3 class="pt-hoja-sub">${propia ? 'Lo que dicen de ti' : 'Lo que dicen'}</h3>${opinionesHtml(dicen, { nombre, propia })}</section>` : ''
  if (opiniones) {
    cuerpo.insertAdjacentHTML(propia ? 'beforeend' : 'afterbegin', opiniones)
    engancharOpiniones(cuerpo.querySelector('.pt-hoja-dicen'), { userId, nombre, propia })
  }
  if (!propia) return
  cuerpo.querySelector(':scope > .skeleton').outerHTML = '<div data-pt-mios><div class="skeleton" style="height: 60px;"></div></div>'
  const lista = cuerpo.querySelector('[data-pt-mios]')
  const filas = (await ultimosHechos(userId, 50).catch(() => null)) || []
  if (!filas.length) {
    lista.innerHTML = '<p class="pt-hoja-nota">Cuando cierres un trato con alguien, saldrá aquí.</p>'
    return
  }
  const ids = [...new Set(filas.map((f) => elOtroDe(f, userId)))]
  const [{ data }, estado, { yaValorado }] = await Promise.all([
    supabase.from('user_profiles').select('id,username,display_name').in('id', ids), estadoDeValoraciones(filas.map((f) => f.id)).catch(() => null), import('./valoraciones-puro.js'),
  ])
  const gente = new Map((data || []).map((p) => [p.id, p]))
  const fecha = (f) => new Date(f.hecho_b_at > f.hecho_a_at ? f.hecho_b_at : f.hecho_a_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
  lista.innerHTML = `<h3 class="pt-hoja-sub">Tus tratos</h3><ul class="pt-hoja-filas">${filas.map((f) => {
    const p = gente.get(elOtroDe(f, userId))
    const quien = p?.display_name || p?.username || 'Alguien'
    const e = estado?.[f.id]
    const dicho = e ? e.mia?.valor || null : miValoracion(f, userId)
    // Guardada y sin ver todavía: se dice cuándo sale y se puede cambiar. Sin valorar, un botón (con la pregunta entera
    // en cada fila, cinco tratos eran cinco pantallas).
    const guardada = e?.mia && !e.mia.visible ? valoradoHtml(f.id, quien, e, yaValorado(e, quien)) : ''
    const valorar = e && !e.puede ? '' : `<span class="cv-corto" data-cv-conf="${escapeHtml(f.id)}" data-cv-nombre="${escapeHtml(quien)}"><button type="button" class="btn-secondary" data-cv="cambiar">Valorar</button></span>`
    const clave = dicho === 'bien' ? 'excelente' : dicho === 'problema' ? 'mal' : 'nuevo'
    return `<li class="pt-hoja-fila">${caritaSvg(clave, 32)}<span class="pt-hoja-t"><b>Con ${p?.username ? `<a href="/usuario/${encodeURIComponent(p.username)}">${escapeHtml(quien)}</a>` : escapeHtml(quien)}</b><small>${escapeHtml(fecha(f))}</small></span>${guardada || (dicho ? `<span class="pt-hoja-dicho" data-dicho="${dicho}">${dicho === 'bien' ? 'Todo bien' : 'Algo falló'}</span>` : valorar)}</li>`
  }).join('')}</ul>`
  // Al valorar, la cara de la fila pasa a ser la que has puesto.
  engancharValorar(lista, (id, e) => {
    const cara = lista.querySelector(`[data-cv-conf="${CSS.escape(id)}"]`)?.closest('.pt-hoja-fila')?.querySelector(':scope > .carita')
    if (cara && e?.mia) cara.outerHTML = caritaSvg(e.mia.valor === 'bien' ? 'excelente' : 'mal', 32)
  })
}
