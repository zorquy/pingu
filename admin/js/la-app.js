// ── /admin → La app (tanda 1754) ──
//
// Quién usa la app de Android y de iPhone, en qué móvil, con qué versión y cuándo la abrió, y qué testers de Google Play la
// tienen ya. Las tiendas no lo dicen por persona. Los correos que se pegan solo se comparan: no se guardan en ningún sitio.
import { supabase } from '../../js/supabase.js'
import { escapeHtml as esc } from '../../js/html.js'
import { avatarStyle, getInitial, profileUrl } from '../../js/app.js'
import { icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { haceCuanto } from './hoy.js'
import { PRIMERA, FILTROS, prepararFilas, cifras, versiones, filtrar, correosDe, repartir } from './app-puro.js'

const $ = (id) => document.getElementById(id)
const TOPE = 60
let filas = [], filtro = 'todos', texto = '', todas = false, montones = null, turno = 0, espera = 0, montado = false

const cifra = (n, que) => `<div><b>${n}</b><small>${que}</small></div>`
function filaHtml(f) {
  const estado = f.fallos ? `<span class="qa-fallos">${f.fallos} ${f.fallos === 1 ? 'fallo' : 'fallos'}</span>` : f.avisos ? 'Con avisos' : 'Sin avisos'
  return `<li><span class="qa-cara" style="${avatarStyle({ ...f, id: f.user_id })}">${f.avatar_url ? '' : esc(getInitial(f.nombre))}</span>
    <a class="qa-quien" href="${esc(profileUrl({ id: f.user_id, username: f.username, tipo: f.tipo }))}" target="_blank" rel="noopener"><b>${esc(f.nombre)}</b><small>@${esc(f.username || '')}</small></a>
    <span class="qa-movil">${icons.smartphone(18)}<span><b>${esc(f.movil || 'Modelo sin saber')}</b><small>${esc(f.sistemaTexto)}</small></span></span>
    <span class="qa-ver"><span class="qa-chapa ${f.vieja ? 'vieja' : f.sabida ? 'al-dia' : ''}">${esc(f.version)}</span></span>
    <span class="qa-cuando"><b>${esc(haceCuanto(f.ultima) || 'ahora')}</b><small>${estado}</small></span></li>`
}
function pintarLista() {
  const L = filtrar(filas, filtro, texto), ver = todas ? L : L.slice(0, TOPE)
  $('qaLista').innerHTML = L.length
    ? `<ul class="qa-lista">${ver.map(filaHtml).join('')}</ul>${L.length > ver.length ? `<button type="button" class="btn-secondary" data-todas>Ver los ${L.length}</button>` : ''}`
    : `<p class="qa-nada">${filas.length ? 'Nadie con ese filtro.' : 'Todavía no hay nadie con la app.'}</p>`
}
function pintar() {
  const c = cifras(filas), V = versiones(filas), hay = filas.some((f) => f.sabida)
  $('qaCifras').innerHTML = cifra(c.personas, 'personas con la app') + cifra(c.semana, 'la han abierto esta semana') + cifra(`${c.android} · ${c.iphone}`, 'Android · iPhone') + cifra(hay ? c.viejas : '–', hay ? 'con una versión vieja' : `con versión vieja: se sabrá con la ${PRIMERA}`)
  $('qaVersiones').innerHTML = V.map((v) => `<div class="qa-barra"><span>${esc(v.nombre)}</span><i><em style="width:${Math.max(2, v.parte)}%"></em></i><b>${v.n}</b></div>`).join('')
  $('qaVersiones').hidden = !V.length
  $('qaFiltros').innerHTML = FILTROS.map(([id, r]) => `<button type="button" class="chip-filtro${id === filtro ? ' active' : ''}" data-filtro="${id}" aria-pressed="${id === filtro}">${r}</button>`).join('')
  pintarLista()
}

const NOMBRES = 8
function montonHtml(id, titulo, L, nota) {
  const nombres = L.map((x) => (x.user_id ? x.display_name || x.username : x.correo)), mas = nombres.length - NOMBRES
  return `<div><h3>${L.length} ${titulo}</h3><p>${esc(nombres.slice(0, mas > 1 ? NOMBRES : nombres.length).join(', '))}${mas > 1 ? ` y ${mas} más` : ''}</p>${L.length && nota ? `<p class="qa-nota">${nota}</p>` : ''}${L.length ? `<button type="button" class="btn-secondary" data-copiar="${id}">Copiar sus correos</button>` : ''}</div>`
}
function pintarMontones() {
  const m = montones
  $('qaMontones').innerHTML = !m ? '' : montonHtml('con', m.con.length === 1 ? 'tiene la app' : 'tienen la app', m.con, '')
    + montonHtml('sin', m.sin.length === 1 ? 'tiene cuenta y no se le ve la app' : 'tienen cuenta y no se les ve la app', m.sin, `Sin instalar, o con la app sin avisos y sin actualizar a la ${PRIMERA}.`)
    + montonHtml('nadie', m.nadie.length === 1 ? 'no tiene cuenta con ese correo' : 'no tienen cuenta con ese correo', m.nadie, 'Quizá entran con otro: pregunta.')
}
async function comparar() {
  const mio = ++turno, L = correosDe($('qaCorreos').value)
  if (!L.length) { montones = null; return pintarMontones() }
  if (L.length > 500) { montones = null; pintarMontones(); return showToast('Son más de 500 correos: pégalos en dos veces.', 'error') }
  const { data, error } = await supabase.rpc('panel_de_la_app_correos', { p_correos: L })
  if (mio !== turno) return
  if (error) return showToast(`No se han podido comparar: ${error.message.slice(0, 100)}`, 'error')
  montones = repartir(data || [], filas)
  pintarMontones()
}
async function copiar(L) {
  const t = L.map((x) => x.correo).join(', ')
  try { await navigator.clipboard.writeText(t); showToast(L.length === 1 ? 'Correo copiado' : `${L.length} correos copiados`, 'success') } catch { showToast('El navegador no ha dejado copiarlos.', 'error') }
}

export async function iniciarLaApp() {
  if (!montado) {
    montado = true
    $('qaBuscar').addEventListener('input', (e) => { texto = e.target.value; todas = false; pintarLista() })
    $('qaFiltros').addEventListener('click', (e) => { const b = e.target.closest('[data-filtro]'); if (b) { filtro = b.dataset.filtro; todas = false; pintar(); $('qaFiltros').querySelector(`[data-filtro="${filtro}"]`).focus() } })
    $('qaLista').addEventListener('click', (e) => { if (e.target.closest('[data-todas]')) { todas = true; pintarLista() } })
    $('qaCorreos').addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(comparar, 400) })
    $('qaMontones').addEventListener('click', (e) => { const b = e.target.closest('[data-copiar]'); if (b) copiar(montones[b.dataset.copiar]) })
  }
  const { data, error } = await supabase.rpc('panel_de_la_app')
  if (error) {
    $('qaLista').innerHTML = `<p class="qa-nada">${/PGRST202|42883/.test(error.code || '') ? 'Falta ejecutar <code>supabase-migration-1754-quien-usa-la-app.sql</code>.' : `No se ha podido leer: ${esc(error.message)}`}</p>`
    return
  }
  filas = prepararFilas(data || [])
  pintar()
  if ($('qaCorreos').value) comparar()
}
