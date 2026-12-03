import { usuarioValido } from './invitar-puro.js'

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

export function fraseDeLlegada(reta, { hoy, nombre = null, titulo }) {
  const quien = nombre || reta?.usuario || null
  if (reta?.cuenta && reta.dia === hoy) return `${quien ? `${quien} ha hecho` : 'Te retan con'} ${reta.cuenta} hoy. ¿Le ganas?`
  return `${quien ? `${quien} te reta` : 'Te han retado'} a «${titulo}». ¿Le ganas?`
}
