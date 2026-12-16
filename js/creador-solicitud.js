// La solicitud de creador (tanda 1587, PINGU: «otro tipo de formulario para
// esto»). Va a la misma tabla que Colabora (`collab_applications`, rol
// 'creador') para no pedir SQL; lo que no tiene columna propia —sus redes, de
// qué habla y un post suyo— viaja en `experiencia` como texto que se lee bien
// a simple vista en /admin y que /admin vuelve a leer para «Darle el check».
// Puro: lo usan la página /creadores/unete y /admin.
import { REDES, nombreDeCuenta, TEMAS } from './perfil-redes.js'

const CLAVE = { red_instagram: 'instagram', red_x: 'x', red_tiktok: 'tiktok', red_youtube: 'youtube' }
const DE_CLAVE = Object.fromEntries(Object.entries(CLAVE).map(([col, k]) => [k, col]))
const IDS_TEMAS = new Set(TEMAS.map((t) => t.id))

// La columna `experiencia` no tiene tope en la base, pero el formulario viejo
// cortaba en 600: se mantiene, que es lo que cabe en la tarjeta de /admin.
const TOPE = 600

// { red_instagram: 'pingu', … } + ['precios'] + 'https://…' → texto.
export function textoDeSolicitud({ redes = {}, temas = [], post = '' } = {}) {
  const lineas = []
  const r = REDES.filter((red) => redes[red.col]).map((red) => `${CLAVE[red.col]} @${redes[red.col]}`)
  if (r.length) lineas.push(`Redes: ${r.join(' · ')}`)
  const t = temas.filter((x) => IDS_TEMAS.has(x))
  if (t.length) lineas.push(`Temas: ${t.join(', ')}`)
  if (post) lineas.push(`Post: ${post}`)
  return lineas.join('\n').slice(0, TOPE)
}

// Y al revés. Una solicitud de antes de la 1587 («Redes: instagram.com/x, mi
// canal…», escrito a mano) devuelve lo que se pueda entender; lo demás se
// queda en el texto, que /admin sigue enseñando entero.
export function solicitudDeTexto(texto) {
  const fuera = { redes: {}, temas: [], post: '' }
  for (const linea of String(texto || '').split('\n')) {
    const [, clave, resto] = linea.match(/^(Redes|Temas|Post):\s*(.*)$/) || []
    if (clave === 'Redes') {
      for (const trozo of resto.split(/\s*[·,]\s*/)) {
        const [, k, cuenta] = trozo.match(/^(instagram|x|tiktok|youtube)\s+@?(\S+)$/i) || []
        const col = DE_CLAVE[String(k || '').toLowerCase()]
        const red = REDES.find((x) => x.col === col)
        const nombre = red ? nombreDeCuenta(red, cuenta) : null
        if (nombre) fuera.redes[col] = nombre
      }
    } else if (clave === 'Temas') {
      fuera.temas = resto.split(/\s*,\s*/).filter((x) => IDS_TEMAS.has(x))
    } else if (clave === 'Post') {
      fuera.post = resto.trim()
    }
  }
  return fuera
}

// Lo que «Darle el check» cambia en el perfil: el check siempre; las redes y
// los temas solo donde el perfil está vacío, para no pisar lo que ya puso él.
export function cambiosParaElCheck(perfil, solicitud) {
  const cambios = { is_creator: true }
  for (const [col, cuenta] of Object.entries(solicitud?.redes || {})) if (!perfil?.[col]) cambios[col] = cuenta
  if (!(perfil?.creador_temas || []).length && solicitud?.temas?.length) cambios.creador_temas = solicitud.temas
  return cambios
}
