// Los logros del perfil, como en Steam (tanda 1565, PINGU: «en Steam van por
// filas, es más visual… que te muestre el icono del logro, solo que en gris…
// que se vea qué hay que hacer para desbloquear ese logro»). Una tarjeta con
// la barra de lo conseguido, el destacado, dos filas de medallas (las tuyas en
// su color y las que faltan con SU icono en gris, no un candado) y «Ver todos»,
// que abre una hoja con una fila por logro: qué hay que hacer, cuánta gente lo
// tiene y, si se puede contar, cuánto te falta. La base guarda los logros como
// una lista sin fecha (`achievements text[]`, en el orden en que llegaron), así
// que «cuándo» no se dice: el más reciente es el último de la lista.
import { escapeHtml, achievementIconHtml } from './app.js'
import { icons } from './icons.js'
import { objetivoDeLogro, textoDeReparto, avanceDeLogro, ordenarLogros } from './logro-objetivo.js'
import { supabase } from './supabase.js'

// Cuántas medallas caben en una fila: en el móvil 6, en el PC 9. Se pintan
// las 9 y el CSS esconde las de más en el móvil; el «+N» va en dos versiones.
const EN_MOVIL = 6
const EN_PC = 9

// Un logro «raro» lo tiene menos del 5 % (como el «raro» de Steam).
const RARO = 5

let reparto = null
function pedirReparto() {
  reparto ??= supabase.rpc('logros_reparto').then(({ data, error }) => (error ? [] : data || []), () => [])
  return reparto
}

const medalla = (l, tiene, extra = '') =>
  `<button type="button" class="pl-med icon rarity-${escapeHtml(l.rarity || 'bronze')}${tiene ? '' : ' apagada'}${extra}" data-logro="${escapeHtml(l.id)}" title="${escapeHtml(l.title)}" aria-label="${escapeHtml(`${l.title}${tiene ? '' : ' (por conseguir)'}`)}">${achievementIconHtml(l, 20)}</button>`

function filaDeMedallas(lista, tiene) {
  const vistas = lista.slice(0, EN_PC).map((l, i) => medalla(l, tiene, i >= EN_MOVIL ? ' solo-pc' : '')).join('')
  const masMovil = lista.length - EN_MOVIL
  const masPc = lista.length - EN_PC
  return `<div class="pl-fila">${vistas}${masMovil > 0 ? `<button type="button" class="pl-mas solo-movil" data-logros-todos="${tiene ? 'mios' : 'faltan'}">+${masMovil}</button>` : ''}${masPc > 0 ? `<button type="button" class="pl-mas solo-pc" data-logros-todos="${tiene ? 'mios' : 'faltan'}">+${masPc}</button>` : ''}</div>`
}

// Pinta la tarjeta en `caja`. `tengo`: los ids de la persona. `alTocar(l)`:
// abrir la ficha de un logro. `destacado`: el nodo del logro destacado, que
// la página ya rellena y aquí solo se coloca dentro de la tarjeta.
export async function pintarLogros(caja, { todos = [], tengo = [], nombre = '', propia = false, cifras = {}, destacado = null, alTocar } = {}) {
  if (!caja) return
  const total = todos.length
  const n = tengo.filter((id) => todos.some((l) => l.id === id)).length
  const pct = total ? Math.round((n / total) * 100) : 0
  const pintar = (porcentaje = {}) => {
    const { mios, faltan } = ordenarLogros(todos, tengo, porcentaje)
    const raros = mios.filter((l) => porcentaje[l.id] != null && porcentaje[l.id] < RARO).length
    caja.classList.add('pl-tarjeta')
    caja.innerHTML = `
      <div class="pl-cab"><h2 class="section-title">Logros</h2><span class="pl-cuenta"><b>${n}</b> de ${total}</span></div>
      <div class="pl-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}" aria-label="Logros conseguidos"><i style="width:${pct}%"></i></div>
      <p class="pl-pie">${pct} %${raros ? ` · ${raros === 1 ? '1 raro' : `${raros} raros`} (los tiene menos del ${RARO} %)` : ''}</p>
      <div class="pl-destacado-hueco"></div>
      ${mios.length ? filaDeMedallas(mios, true) : `<p class="pl-vacio">${propia ? 'Aún no tienes ningún logro: el primero llega solo usando PokeDoc.' : 'Aún no tiene ningún logro.'}</p>`}
      ${faltan.length ? `<p class="pl-sub">Por conseguir</p>${filaDeMedallas(faltan, false)}` : ''}
      <button type="button" class="btn-secondary pl-ver" data-logros-todos="todos">Ver todos los logros ${icons.chevronRight ? icons.chevronRight(16) : ''}</button>`
    if (destacado) caja.querySelector('.pl-destacado-hueco').replaceWith(destacado)
    else caja.querySelector('.pl-destacado-hueco').remove()
  }
  pintar()
  caja.onclick = (e) => {
    const todosBtn = e.target.closest('[data-logros-todos]')
    if (todosBtn) return abrirTodos({ todos, tengo, nombre, propia, cifras, alTocar, filtro: todosBtn.dataset.logrosTodos })
    const l = todos.find((x) => x.id === e.target.closest('.pl-med[data-logro]')?.dataset.logro)
    if (l) alTocar?.(l)
  }
  // Con lo que dice la base de cuánta gente tiene cada uno, otra vez: los
  // raros y el orden de los que faltan. Si no llega, la tarjeta ya está.
  const filas = await pedirReparto()
  if (!filas.length) return
  const porcentaje = Object.fromEntries(filas.filter((f) => Number(f.total)).map((f) => [f.id, (Number(f.personas) / Number(f.total)) * 100]))
  const destacadoVivo = caja.querySelector('#logroDestacado')
  pintar(porcentaje)
  if (destacadoVivo && !caja.contains(destacadoVivo)) caja.querySelector('.pl-cab')?.after(destacadoVivo)
}

// ── «Ver todos»: la hoja con una fila por logro ──
let hoja = null
function crearHoja() {
  const d = document.createElement('dialog')
  d.className = 'pl-hoja'
  d.setAttribute('aria-labelledby', 'plHojaTitulo')
  document.body.append(d)
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-logro-cerrar]')) d.close()
  })
  return d
}

const FILTROS = [
  ['todos', 'Todos'],
  ['mios', 'Conseguidos'],
  ['faltan', 'Por conseguir'],
  ['raros', 'Los más raros'],
]

async function abrirTodos({ todos, tengo, nombre, propia, cifras, alTocar, filtro = 'todos' }) {
  hoja ??= crearHoja()
  const filas = await pedirReparto()
  const datos = Object.fromEntries(filas.map((f) => [f.id, f]))
  const porcentaje = Object.fromEntries(filas.filter((f) => Number(f.total)).map((f) => [f.id, (Number(f.personas) / Number(f.total)) * 100]))
  const { mios, faltan } = ordenarLogros(todos, tengo, porcentaje)
  const n = mios.length
  const total = todos.length
  const lista = (que) => {
    if (que === 'mios') return mios
    if (que === 'faltan') return faltan
    if (que === 'raros') return [...todos].filter((l) => porcentaje[l.id] != null).sort((a, b) => porcentaje[a.id] - porcentaje[b.id])
    return [...mios, ...faltan]
  }
  const fila = (l) => {
    const tiene = tengo.includes(l.id)
    const texto = tiene ? l.description || objetivoDeLogro(l) : objetivoDeLogro(l) || l.description || 'Sigue usando PokeDoc: este se da a mano.'
    const f = datos[l.id]
    const gente = f ? textoDeReparto(Number(f.personas), Number(f.total)) : ''
    const avance = tiene ? null : avanceDeLogro(l, cifras)
    const derecha = tiene
      ? `<span class="pl-ok">${icons.checkCircle ? icons.checkCircle(14) : ''} Conseguido</span>${gente ? `<small>${escapeHtml(gente)}</small>` : ''}`
      : avance
        ? `<span class="pl-avance"><b>${avance.lleva.toLocaleString('es-ES')}</b> / ${avance.meta.toLocaleString('es-ES')}</span><span class="pl-mini"><i style="width:${Math.round((avance.lleva / avance.meta) * 100)}%"></i></span>`
        : `<small>${escapeHtml(gente || '')}</small>`
    return `<button type="button" class="pl-fila-logro${tiene ? '' : ' falta'}" data-logro="${escapeHtml(l.id)}">
      <span class="pl-med icon rarity-${escapeHtml(l.rarity || 'bronze')}${tiene ? '' : ' apagada'}">${achievementIconHtml(l, 20)}</span>
      <span class="pl-fila-t"><b>${escapeHtml(l.title)}</b><span>${escapeHtml(texto || '')}</span></span>
      <span class="pl-fila-d">${derecha}</span>
    </button>`
  }
  const pintar = (que) => {
    hoja.querySelector('[data-pl-lista]').innerHTML = lista(que).map(fila).join('') || '<p class="pl-vacio">Nada por aquí.</p>'
    for (const b of hoja.querySelectorAll('[data-pl-filtro]')) b.setAttribute('aria-pressed', String(b.dataset.plFiltro === que))
  }
  hoja.innerHTML = `
    <button type="button" class="logro-ficha-cerrar" data-logro-cerrar aria-label="Cerrar">✕</button>
    <div class="pl-hoja-cab">
      <h2 id="plHojaTitulo">${propia ? 'Tus logros' : `Logros de ${escapeHtml(nombre || 'esta persona')}`}</h2>
      <span class="pl-cuenta"><b>${n}</b> de ${total}</span>
      <div class="pl-barra"><i style="width:${total ? Math.round((n / total) * 100) : 0}%"></i></div>
      <div class="pl-filtros" role="group" aria-label="Qué logros ver">${FILTROS.filter(([id]) => id !== 'raros' || filas.length)
        .map(([id, t]) => `<button type="button" class="chip-filtro" data-pl-filtro="${id}" aria-pressed="false">${t}${id === 'mios' ? ` ${n}` : id === 'faltan' ? ` ${total - n}` : ''}</button>`)
        .join('')}</div>
    </div>
    <div class="pl-lista" data-pl-lista></div>`
  hoja.querySelector('.pl-filtros').onclick = (e) => {
    const b = e.target.closest('[data-pl-filtro]')
    if (b) pintar(b.dataset.plFiltro)
  }
  hoja.querySelector('[data-pl-lista]').onclick = (e) => {
    const l = todos.find((x) => x.id === e.target.closest('[data-logro]')?.dataset.logro)
    if (!l) return
    hoja.close()
    alTocar?.(l)
  }
  pintar(filtro)
  if (!hoja.open) hoja.showModal()
}
