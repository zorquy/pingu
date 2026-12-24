// Tu ronda, en la pantalla de bloqueo (tanda 1682): mientras juegas, un aviso fijo con tu mesa, tu rival y lo que queda, que
// suena al empezar cada ronda. En Android lo lleva un servicio propio (`modules/casa`, Ronda.kt), que sigue con la app
// cerrada. En el iPhone, una app cerrada no puede mirar sola: necesita avisos enviados desde el servidor.
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { HAY_CASA, empezarRonda, pararRonda } from '../../modules/casa'
import { BASE, CLAVE } from '../base/supabase'
import { comoEstanLosAvisos, pedirAvisos } from './avisos-movil'
import { quitar, tocaRonda } from './avisos-reglas'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'

export function usarRondaViva(x, yo) {
  const T = x.d?.T, toca = HAY_CASA && tocaRonda(T, x.mia), [puede, setPuede] = useState(null), [quiere, setQuiere] = useState(leerPreferencia('ronda-viva') !== 'no')
  useEffect(() => { if (!toca) return; const m = () => comoEstanLosAvisos().then(setPuede, () => {}); m(); const s = AppState.addEventListener('change', (e) => e === 'active' && m()); return () => s.remove() }, [toca])
  const va = toca && quiere && puede === 'si'
  useEffect(() => { if (va) empezarRonda({ torneo: T.id, slug: T.slug, nombre: quitar(T.name), yo, base: BASE, clave: CLAVE }) }, [va, T?.id, yo])
  useEffect(() => { if (HAY_CASA && T && x.mia === null && T.status === 'in_progress') pararRonda() }, [T?.status, x.mia === null])
  return { toca, va, puede, poner: async (si) => { guardarPreferencia('ronda-viva', si ? 'si' : 'no'); setQuiere(si); if (!si) { pararRonda(); return true } const p = puede === 'si' || await pedirAvisos(); setPuede(p ? 'si' : 'no'); return p } }
}
