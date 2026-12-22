// LO QUE ENSEÑAN LOS WIDGETS (tanda 1636, Widgets.java): lo último que se vio en Inicio. El
// widget no pregunta nada por su cuenta; se lo deja escrito la app cada vez que pasa por ahí.
// De momento, Android: los del iPhone piden una extensión con la cuenta de Apple.

const conMiles = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })

// Pura. `valor`: las filas {valor} de Inicio (la última, la de ahora).
export function datosDeWidgets({ valor = null, extra = 0, suben = null, racha = 0, retos = null, tapado = false, hoy = '' } = {}) {
  const d = { racha, retoDia: retos && retos.hechos > 0 ? hoy : '' }
  if (valor?.length) {
    const ahora = Number(valor.at(-1).valor) + extra
    const semana = valor.length > 7 ? Number(valor.at(-1).valor) - Number(valor.at(-8).valor) : null
    Object.assign(d, tapado ? { valor: '•••••', cambio: '', puntos: [] } : {
      valor: conMiles.format(ahora),
      cambio: semana == null ? '' : `${semana >= 0 ? '+' : '−'}${conMiles.format(Math.abs(semana))} esta semana`,
      sube: !(semana < 0),
      puntos: valor.slice(-30).map((f) => Number(f.valor) || 0),
    })
  }
  if (suben) Object.assign(d, { carta: suben.nombre, cartaSube: `+${suben.pct} % esta semana`, cartaVa: suben.va, foto: suben.foto })
  return d
}

// La que más sube, de lo que dejó el Panel (`pd-app-suben`, 1632).
function laQueMasSube(uid) {
  try {
    const d = JSON.parse(localStorage.getItem('pd-app-suben') || 'null')
    if (!d || d.de !== uid || !d.cartas?.length || Date.now() - d.en > 8 * 864e5) return null
    const f = new DOMParser().parseFromString(d.cartas[0].ficha, 'text/html')
    const src = f.querySelector('img')?.getAttribute('src') || ''
    return { nombre: f.querySelector('small')?.textContent.trim() || '', foto: /^https:/.test(src) ? src : '', pct: Number(d.cartas[0].pct) || 0, va: f.querySelector('a')?.getAttribute('href') || '/mi-coleccion' }
  } catch { return null }
}

export async function apuntarHoy({ uid, valor, extra, retos }) {
  const { programar } = await import('./app-recordatorios.js')
  void programar(uid).catch(() => {})
  const pd = window.Capacitor?.Plugins?.PokeDoc
  if (!valor || !pd?.ponerWidgets || document.documentElement.dataset.app !== 'android') return
  const { getProfile } = await import('./app.js')
  const p = await getProfile(uid).catch(() => null)
  let tapado = false
  try { tapado = localStorage.getItem('pokedoc-valor-oculto') === '1' || localStorage.getItem('pd-app-cerrojo') === '1' } catch {}
  const d = new Date()
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await pd.ponerWidgets(datosDeWidgets({ valor, extra, racha: Number(p?.current_streak) || 0, retos, tapado, suben: laQueMasSube(uid), hoy })).catch(() => {})
}
