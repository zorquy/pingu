// LA PANTALLA NO SE APAGA MIENTRAS JUEGAS (tanda 1505, PINGU eligió lo
// recomendado de «Más app, segunda tanda»). Con tu mesa en juego, el teléfono
// se bloqueaba a los pocos segundos y perdías el reloj de la ronda. Mientras
// tu mesa está en juego (la barra viva con `con-mia`, ronda.js) se pide al
// navegador que no la apague (Wake Lock, como el modo evento), y una línea
// debajo de la barra lo dice con «Quitar», que se recuerda en este navegador.
// Sin Wake Lock (o si el navegador dice que no) no se enseña nada.
import { icons } from '../icons.js'

const CLAVE = 'pd-pantalla-libre'
let cerrojo = null
let queremos = false
let pidiendo = false

const quitada = () => { try { return localStorage.getItem(CLAVE) === '1' } catch { return false } }

function linea(visible) {
  const barra = document.getElementById('torneoBarraViva')
  let l = document.getElementById('torneoPantalla')
  if (!visible) { if (l) l.hidden = true; return }
  if (!barra) return
  if (!l) {
    l = document.createElement('p')
    l.id = 'torneoPantalla'
    l.className = 'torneo-pantalla'
    l.innerHTML = `${icons.sun(16)}<span>La pantalla no se apaga mientras juegas</span><button type="button" class="link-btn">Quitar</button>`
    l.querySelector('button').addEventListener('click', () => {
      try { localStorage.setItem(CLAVE, '1') } catch {}
      soltar()
    })
    barra.after(l)
  }
  l.hidden = false
}

function soltar() {
  queremos = false
  cerrojo?.release?.().catch(() => {})
  cerrojo = null
  linea(false)
}

async function pedir() {
  if (pidiendo || cerrojo || !queremos || document.visibilityState !== 'visible') return
  pidiendo = true
  try {
    cerrojo = await navigator.wakeLock.request('screen')
    // El navegador lo suelta solo al irte de la pestaña: al volver se pide otra vez.
    cerrojo.addEventListener('release', () => { cerrojo = null; if (!queremos) linea(false) })
    if (queremos) linea(true)
    else soltar()
  } catch {
    cerrojo = null
    linea(false)
  } finally {
    pidiendo = false
  }
}

// La llama ronda.js cada vez que pinta la barra viva.
export function pantallaEncendida(jugando) {
  if (!navigator.wakeLock?.request || quitada()) { if (cerrojo) soltar(); return }
  if (!jugando) { if (queremos || cerrojo) soltar(); return }
  queremos = true
  if (cerrojo) linea(true)
  else pedir()
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pedir() })
}
