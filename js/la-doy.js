// «La doy» (1582, y en la ficha de Mi colección desde la 1583): lo que comparten
// el botón de /carta y el de la ficha de Mi colección. Quien llama dice cómo se
// guarda (`guardar(linea, cuantas)` devuelve la línea nueva), porque Mi colección
// lleva su propia lista en memoria y /carta no.
import { escapeHtml } from './app.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { nombreDeCarta } from './catalogo-series.js'
import { varianteDe } from './cardmarket.js'

export function copiaCorta(l) {
  const v = l.variante && l.variante !== 'normal' ? varianteDe(l.variante)?.nombre || l.variante : ''
  return [String(l.idioma || '').toUpperCase(), l.estado, v].filter(Boolean).join(' · ')
}

export function pintarDoy(boton, mias) {
  if (!boton) return
  const dadas = (mias || []).reduce((a, l) => a + (Number(l.cambio) || 0), 0)
  boton.classList.remove('hidden')
  boton.setAttribute('aria-pressed', String(dadas > 0))
  boton.title = dadas ? `La das (${dadas})` : 'La doy'
  const cuenta = boton.querySelector('.mc-doy-cuenta')
  if (cuenta) { cuenta.hidden = !dadas; cuenta.textContent = dadas ? String(dadas) : '' }
  const sr = boton.querySelector('.sr-only')
  if (sr) sr.textContent = dadas ? `La das: ${dadas} ${dadas === 1 ? 'copia' : 'copias'}` : 'La doy'
}

// Una sola copia que aún no das: un toque, y el aviso con Deshacer.
export async function darUna(l, { guardar, alCambiar }) {
  try {
    await guardar(l, 1)
  } catch (err) {
    showToast(err.message || 'No se ha podido guardar.', 'error')
    return alCambiar()
  }
  await alCambiar()
  const { avisoConDeshacer } = await import('./mi-coleccion/deshacer.js')
  avisoConDeshacer({
    html: `<span><b>La das</b> · 1 copia (${escapeHtml(copiaCorta(l))})</span>`,
    alDeshacer: async () => {
      try { await guardar(l, 0) } catch (err) { showToast(err.message || 'No se ha podido deshacer.', 'error') }
      await alCambiar()
    },
  })
}

// «¿Cuáles das?»: cada copia tuya con cuántas das (de 0 a las que tienes).
export function abrirCualesDas(carta, mias, { guardar, alCambiar }) {
  const $ = (id) => document.getElementById(id)
  let d = $('cmDoyDialogo')
  if (!d) {
    document.body.insertAdjacentHTML('beforeend', `
      <dialog class="mc-bandeja mc-anadir-dialogo mc-doy-dialogo" id="cmDoyDialogo" aria-labelledby="cmDoyTitulo">
        <form class="mc-ad-form" id="cmDoyForm">
          <button type="button" class="mc-ad-tirador" id="cmDoyCerrar" aria-label="Cerrar"></button>
          <div class="mc-doy-cabeza"><span class="mc-doy-ico" aria-hidden="true">${icons.arrowLeftRight(20)}</span><span><h2 class="mc-ad-nombre" id="cmDoyTitulo">¿Cuáles das?</h2><p class="mc-ad-set" id="cmDoySub"></p></span></div>
          <div class="mc-doy-lista" id="cmDoyLista"></div>
          <button type="submit" class="btn-primary mc-ad-guardar" id="cmDoyGuardar">Listo</button>
          <button type="button" class="mc-enlace-chico mc-doy-ninguna" id="cmDoyNinguna">Ya no la doy</button>
        </form>
      </dialog>`)
    d = $('cmDoyDialogo')
    $('cmDoyCerrar').addEventListener('click', () => d.close())
    d.addEventListener('click', (e) => { if (e.target === d) d.close() })
  }
  const n = mias.reduce((a, l) => a + (Number(l.cantidad) || 0), 0)
  $('cmDoySub').textContent = `Tienes ${n} ${n === 1 ? 'copia' : 'copias'} de ${nombreDeCarta(carta)}`
  const valores = new Map(mias.map((l) => [l.id, Math.min(Number(l.cambio) || 0, Number(l.cantidad) || 0)]))
  const rotular = () => {
    const total = [...valores.values()].reduce((a, b) => a + b, 0)
    $('cmDoyGuardar').textContent = total ? `Listo · das ${total}` : 'Listo · no das ninguna'
  }
  $('cmDoyLista').innerHTML = mias.map((l) => `
    <div class="mc-doy-fila" data-linea="${escapeHtml(String(l.id))}">
      <span class="mc-doy-copia"><b>${escapeHtml(copiaCorta(l))}</b><small>tienes ${Number(l.cantidad) || 0}</small></span>
      <span class="mc-contador-mando">
        <button type="button" class="mc-contador-btn" data-doy="-1" aria-label="Dar una menos">−</button>
        <output class="mc-doy-n">${valores.get(l.id)}</output>
        <button type="button" class="mc-contador-btn" data-doy="1" aria-label="Dar una más">+</button>
      </span>
    </div>`).join('')
  rotular()
  $('cmDoyLista').onclick = (e) => {
    const b = e.target.closest('[data-doy]')
    if (!b) return
    const fila = b.closest('[data-linea]')
    const l = mias.find((x) => String(x.id) === fila.dataset.linea)
    const v = Math.max(0, Math.min(Number(l.cantidad) || 0, valores.get(l.id) + Number(b.dataset.doy)))
    valores.set(l.id, v)
    fila.querySelector('.mc-doy-n').textContent = String(v)
    rotular()
  }
  const listo = async () => {
    $('cmDoyGuardar').disabled = true
    try {
      for (const l of mias) {
        const v = valores.get(l.id)
        if (v !== (Number(l.cambio) || 0)) await guardar(l, v)
      }
      d.close()
      const total = [...valores.values()].reduce((a, b) => a + b, 0)
      showToast(total ? `La das: ${total} ${total === 1 ? 'copia' : 'copias'}. Sale en «Las que doy» y en Cruces.` : 'Ya no la das.', 'success')
      await alCambiar()
    } catch (err) {
      showToast(err.message || 'No se ha podido guardar.', 'error')
    } finally {
      $('cmDoyGuardar').disabled = false
    }
  }
  $('cmDoyForm').onsubmit = (e) => { e.preventDefault(); listo() }
  $('cmDoyNinguna').onclick = () => { for (const l of mias) valores.set(l.id, 0); listo() }
  if (!d.open) d.showModal()
}
