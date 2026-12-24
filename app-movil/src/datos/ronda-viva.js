// Tu ronda, en la pantalla de bloqueo (tanda 1682): mientras juegas, un aviso fijo con tu mesa, tu rival y lo que queda, que
// suena al empezar cada ronda. En Android lo lleva un servicio propio (`modules/casa`, Ronda.kt), que sigue con la app
// cerrada. En el iPhone sale también en la isla (targets/widgets), pero una app cerrada no puede mirar sola: la cuenta atrás sigue,
// y la ronda siguiente se ve al abrirla. Para que cambie sola hacen falta avisos desde el servidor, y para eso, la cuenta de Apple.
import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { HAY_ISLA, HAY_SERVICIO, empezarRonda, pararRonda, pintarRonda, quitarRonda } from '../../modules/casa'
import { BASE, CLAVE } from '../base/supabase'
import { comoEstanLosAvisos, pedirAvisos } from './avisos-movil'
import { laRonda, quitar, tocaRonda } from './avisos-reglas'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'

export function usarRondaViva(x, yo) {
  const T = x.d?.T, toca = (HAY_SERVICIO || (HAY_ISLA && T?.status === 'in_progress')) && tocaRonda(T, x.mia), [puede, setPuede] = useState(null), [quiere, setQuiere] = useState(leerPreferencia('ronda-viva') !== 'no')
  useEffect(() => { if (!toca) return; if (HAY_ISLA) return setPuede('si'); const m = () => comoEstanLosAvisos().then(setPuede, () => {}); m(); const s = AppState.addEventListener('change', (e) => e === 'active' && m()); return () => s.remove() }, [toca])
  const va = toca && quiere && puede === 'si'
  const isla = va && HAY_ISLA ? JSON.stringify(laRonda(x, yo)) : null
  useEffect(() => { if (isla) pintarRonda(JSON.parse(isla)) }, [isla])
  useEffect(() => { if (HAY_ISLA && T && (['finished', 'cancelled'].includes(T.status) || (va && !x.mia))) quitarRonda() }, [T?.status, va, Boolean(x.mia)])
  useEffect(() => { if (va && HAY_SERVICIO) empezarRonda({ torneo: T.id, slug: T.slug, nombre: quitar(T.name), yo, base: BASE, clave: CLAVE }) }, [va, T?.id, yo])
  useEffect(() => { if (HAY_SERVICIO && T && x.mia === null && T.status === 'in_progress') pararRonda() }, [T?.status, x.mia === null])
  return { toca, va, puede, poner: async (si) => { guardarPreferencia('ronda-viva', si ? 'si' : 'no'); setQuiere(si); if (!si) { pararRonda(); if (HAY_ISLA) quitarRonda(); return true } const p = puede === 'si' || await pedirAvisos(); setPuede(p ? 'si' : 'no'); return p } }
}
