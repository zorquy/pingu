// Ajustes › «Instalar PokeDoc» (tanda 1317, A3 del plan): lo que toca en este
// aparato. Aparte de instalar.js porque pinta clases de css/ajustes.css, y
// instalar.js lo baja el móvil en todas las páginas.
import { icons } from './icons.js'
import { enlacesDeLaPagina, botonesDeTiendas } from './tiendas-app.js'
import { estaInstalada, esIOS, pasosDeSafariHtml, instalarAhora } from './instalar.js'

// Ajustes › «Instalar PokeDoc»: lo que toca en este aparato.
export function instalarHtml(win = window) {
  const cabeza = '<h2>Instalar PokeDoc</h2><p>Con PokeDoc instalado se abre desde el icono, a pantalla completa y con los avisos en el móvil.</p>'
  // Dentro de la app (1622): qué versión de la web lleva y un botón para mirar
  // si hay otra en pokedoc.es (lo hace sola al abrirse; esto es para no esperar).
  if (win.Capacitor?.isNativePlatform?.()) return `<h2>La app de PokeDoc</h2><p>La web va dentro de la app y se pone al día sola: al abrirla mira si hay cambios, se los baja y los ves en la siguiente pantalla.</p>
    <div class="aj-dato"><span>Versión de la web<br><small class="subtext" id="ajAppVersion">…</small></span><button type="button" class="btn-secondary" data-app-actualizar>Buscar actualización</button></div>
    <p class="aj-nota" id="ajAppEstado" hidden></p>`
  // La app en las tiendas (1741): si está encendida, es lo que se ofrece aquí.
  const tiendas = enlacesDeLaPagina(win.document)
  if (tiendas) return `<h2>La app de PokeDoc</h2><p>Escanea tus cartas con la cámara y entérate al momento de tus cambios y torneos. Gratis, para iPhone y Android.</p>${botonesDeTiendas(tiendas)}`
  if (estaInstalada(win)) return `${cabeza}<p class="aj-nota">${icons.checkCircle(16)} Ya lo tienes instalado en este aparato.</p>`
  if (esIOS(win)) return `${cabeza}<h3>En el iPhone o el iPad, desde Safari</h3><div class="aj-instalar">${pasosDeSafariHtml()}</div>`
  return `${cabeza}
    <div class="aj-dato" id="ajInstalarBoton"${win.__pdInstalar ? '' : ' hidden'}><span>En este navegador<br><small class="subtext">Se instala en un momento, sin tienda de apps.</small></span><button type="button" class="btn-primary" data-instalar="si">Instalar</button></div>
    <h3>Si no te sale el botón</h3>
    <ul class="aj-instalar-lista">
      <li><b>Android (Chrome):</b> menú ⋮ › «Instalar aplicación» o «Añadir a pantalla de inicio».</li>
      <li><b>Ordenador (Chrome o Edge):</b> el icono de instalar al final de la barra de direcciones.</li>
      <li><b>iPhone:</b> ábrelo en Safari › Compartir › «Añadir a pantalla de inicio».</li>
    </ul>`
}

export function montarInstalarEnAjustes(panel, win = window) {
  if (panel.querySelector('[data-app-actualizar]')) return montarAppEnAjustes(panel, win)
  const caja = panel.querySelector('#ajInstalarBoton')
  if (!caja) return
  // Si el navegador lo dice después de pintar, el botón aparece.
  win.addEventListener('beforeinstallprompt', () => { caja.hidden = false }, { once: true })
  caja.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-instalar]')) return
    const r = await instalarAhora(win)
    caja.hidden = true
    if (r === true) panel.insertAdjacentHTML('beforeend', `<p class="aj-nota">${icons.checkCircle(16)} Instalado. Ya lo tienes en tu pantalla de inicio.</p>`)
  })
}

// La versión de la web que lleva la app y «Buscar actualización» (1622).
export const TEXTO_DE_ACTUALIZACION = {
  hecho: 'Lista. Abriéndola…',
  'al día': 'Ya tienes la última.',
  'ya bajada': 'Lista. Abriéndola…',
  'la app es más nueva': 'Tu app ya es más nueva que la web publicada.',
  'no arrancó': 'La última no arrancó bien en tu móvil: sigues con la anterior.',
  'a medias': 'Se está publicando una versión ahora mismo. Prueba en un minuto.',
  'en ello': 'Ya se está bajando.',
}
function montarAppEnAjustes(panel, win) {
  const version = panel.querySelector('#ajAppVersion')
  const estado = panel.querySelector('#ajAppEstado')
  win.fetch('/huellas.json', { cache: 'no-store' }).then((r) => r.json()).then((h) => { version.textContent = h?.va || '—' }).catch(() => { version.textContent = '—' })
  panel.querySelector('[data-app-actualizar]').addEventListener('click', async (e) => {
    const b = e.currentTarget
    b.disabled = true
    estado.hidden = false
    estado.textContent = 'Mirando en pokedoc.es…'
    const { buscarActualizacion } = await import('./app-actualizar.js')
    const r = await buscarActualizacion({ win, alAvanzar: (n, de) => { estado.textContent = `Bajando ${n} de ${de}…` } })
    estado.textContent = r.hecho ? TEXTO_DE_ACTUALIZACION.hecho : TEXTO_DE_ACTUALIZACION[r.motivo] || `No se ha podido mirar (${r.motivo}).`
    b.disabled = false
    // Lo bajado entra en la siguiente pantalla (1623): aquí, recargar esta.
    if (r.hecho || r.motivo === 'ya bajada') win.setTimeout(() => (win.top || win).location.reload(), 700)
  })
}

