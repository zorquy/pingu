// Tu ronda, en la pantalla de bloqueo (tanda 1682): mientras juegas, un aviso fijo con tu mesa, tu rival y lo que queda. En el iPhone
// sale también en la isla (targets/widgets); en Android es un aviso normal (`modules/casa`, Ronda.kt; hasta la 1727, un servicio). Una app
// cerrada no puede mirar sola: la cuenta atrás sigue, y la ronda siguiente se ve al abrirla. Para que cambie sola hacen falta
// avisos desde el servidor.
import { useEffect, useState } from 'react'
import { AppState, Platform } from 'react-native'
import { HAY_RONDA, pintarRonda, quitarRonda } from '../../modules/casa'
import { comoEstanLosAvisos, pedirAvisos } from './avisos-movil'
import { laRonda, tocaRonda } from './avisos-reglas'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'

// La isla del iPhone no necesita el permiso de avisos; el aviso de Android, sí.
const SIN_PERMISO = Platform.OS === 'ios'

export function usarRondaViva(x, yo) {
  const T = x.d?.T, toca = HAY_RONDA && T?.status === 'in_progress' && tocaRonda(T, x.mia), [puede, setPuede] = useState(null), [quiere, setQuiere] = useState(leerPreferencia('ronda-viva') !== 'no')
  useEffect(() => { if (!toca) return; if (SIN_PERMISO) return setPuede('si'); const m = () => comoEstanLosAvisos().then(setPuede, () => {}); m(); const s = AppState.addEventListener('change', (e) => e === 'active' && m()); return () => s.remove() }, [toca])
  const va = toca && quiere && puede === 'si'
  const pinta = va ? JSON.stringify(laRonda(x, yo)) : null
  useEffect(() => { if (pinta) pintarRonda(JSON.parse(pinta)) }, [pinta])
  useEffect(() => { if (HAY_RONDA && T && (['finished', 'cancelled'].includes(T.status) || (va && !x.mia))) quitarRonda() }, [T?.status, va, Boolean(x.mia)])
  return { toca, va, puede, poner: async (si) => { guardarPreferencia('ronda-viva', si ? 'si' : 'no'); setQuiere(si); if (!si) { quitarRonda(); return true } const p = puede === 'si' || await pedirAvisos(); setPuede(p ? 'si' : 'no'); return p } }
}
