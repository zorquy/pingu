// Lo que pasa por encima de toda la app: una carta que vuela a tu colección, la mascota que se
// asoma al refrescar y la fiesta de un logro. Se pide desde cualquier sitio; lo pinta <Escena/>.
const oyentes = new Set()
export const alPedirEscena = (f) => { oyentes.add(f); return () => oyentes.delete(f) }
const pedir = (x) => { for (const f of oyentes) f(x) }
// `desde`: dónde está la carta en la pantalla ({ x, y, w }). `antes`: cuántas tenías.
export const volar = ({ carta, desde, antes, cuantas = 1 }) => pedir({ que: 'vuelo', carta, desde, antes, cuantas })
// Una fiesta espera a que acabe lo que se esté viendo (el vuelo de la carta).
export const celebrar = (f, espera = 0) => { setTimeout(() => pedir({ que: 'fiesta', ...f }), espera) }
// La mascota se asoma mientras se busca algo nuevo; como poco, lo justo para verla.
export async function conMascota(hacer) {
  pedir({ que: 'asoma', si: true })
  const [r] = await Promise.allSettled([Promise.resolve().then(hacer), new Promise((s) => setTimeout(s, 1100))])
  pedir({ que: 'asoma', si: false })
  return r
}
if (__DEV__) globalThis.__escena = { volar, celebrar, conMascota } // para las capturas de prueba
