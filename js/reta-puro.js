// «Reta a un amigo» (tanda 1493, PINGU con la propuesta «Más gente en
// PokeDoc»: «el bloque 2, atraer a que tus amigos entren jugando»), lo puro:
// el enlace, lo que trae la dirección y quién gana. Sin página ni base: lo
// prueba Node.
//
// El enlace lleva al MISMO reto (no al registro, como /r/<tú>/<reto> de la
// 1327): quien lo abre juega sin cuenta y al acabar ve el cara a cara. Lleva
// tu usuario (que hace de padrino al crear la cuenta), tu marcador para
// comparar (`p`), cómo se lee (`c`, «4/5», «2/6», «12 mov.») y el día: un
// marcador de ayer no se compara con el reto de hoy.
import { usuarioValido } from './invitar-puro.js'

// Si gana el número MÁS ALTO (aciertos) o el más bajo (intentos, movimientos).
// Las claves son las de RETOS (js/retos-xp.js).
export const MEJOR = { carta: 'menos', caro: 'mas', ordena: 'menos', expansion: 'mas', silueta: 'menos', parejas: 'menos' }

const CUENTA_VALIDA = /^(\d{1,3}|X)(\/\d{1,2}| mov\.)$/
const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/

export function enlaceDeReta({ ruta, usuario = null, p = null, cuenta = '', dia = '', origen = 'https://pokedoc.es' }) {
  const q = new URLSearchParams()
  if (usuarioValido(usuario)) q.set('reta', usuario)
  else q.set('reta', '')
  q.set('p', Number.isInteger(p) ? String(p) : 'x')
  if (CUENTA_VALIDA.test(cuenta)) q.set('c', cuenta)
  if (DIA_VALIDO.test(dia)) q.set('d', dia)
  return `${String(origen).replace(/\/$/, '')}${ruta}?${q.toString()}`
}

// Lo que trae la dirección, o null si no es un reto. `usuario` puede venir
// vacío (quien reta sin cuenta): entonces es «te han retado».
export function retaDeLaDireccion(search) {
  const q = new URLSearchParams(search || '')
  if (!q.has('reta')) return null
  const usuario = q.get('reta')
  const pTxt = q.get('p')
  const p = /^\d{1,3}$/.test(pTxt || '') ? Number(pTxt) : null
  const cuenta = CUENTA_VALIDA.test(q.get('c') || '') ? q.get('c') : null
  const dia = DIA_VALIDO.test(q.get('d') || '') ? q.get('d') : null
  return { usuario: usuarioValido(usuario) ? usuario : null, p, cuenta, dia }
}

// Quién gana: «ganas», «pierdes» o «empate». Un null es no haberlo acertado,
// que pierde contra cualquier marcador (y empata con otro null).
export function duelo(juego, mio, suyo) {
  if (mio === null && suyo === null) return 'empate'
  if (mio === null) return 'pierdes'
  if (suyo === null) return 'ganas'
  if (mio === suyo) return 'empate'
  const masEsMejor = MEJOR[juego] === 'mas'
  return (masEsMejor ? mio > suyo : mio < suyo) ? 'ganas' : 'pierdes'
}

export const TITULO_DEL_DUELO = { ganas: '¡Le has ganado!', pierdes: 'Esta vez gana', empate: '¡Empate!' }

// Lo que se manda con el enlace: corto, con tu marcador y que se juega sin cuenta.
export function textoDeReta({ titulo, cuenta = null }) {
  return `${cuenta ? `He hecho ${cuenta} en «${titulo}» de PokeDoc.` : `Te reto a «${titulo}» de PokeDoc.`} ¿Me ganas? Es el mismo reto para los dos y se juega sin cuenta.`
}

// La frase de la llegada: con nombre y marcador del MISMO día, la del cara a
// cara; si no, una invitación a jugar.
export function fraseDeLlegada(reta, { hoy, nombre = null, titulo }) {
  const quien = nombre || reta?.usuario || null
  if (reta?.cuenta && reta.dia === hoy) return `${quien ? `${quien} ha hecho` : 'Te retan con'} ${reta.cuenta} hoy. ¿Le ganas?`
  return `${quien ? `${quien} te reta` : 'Te han retado'} a «${titulo}». ¿Le ganas?`
}
