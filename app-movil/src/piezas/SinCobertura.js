// La píldora de «Sin cobertura», o de que PokeDoc no contesta: lo dice, dice de cuándo es lo que ves y a los pocos
// segundos se encoge para no estorbar.
import { useEffect, useRef, useState } from 'react'
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { deCuandoEsLoQueVes, usarCaido, usarHayRed, usarPorEnviar } from '../base/conexion'
import { avisar } from '../base/avisar'
import { Icono } from './Icono'
import { Texto } from './Texto'

const hace = (en) => { const m = Math.round((Date.now() - en) / 6e4); return !Number.isFinite(m) || m < 2 ? '' : m < 60 ? `lo de hace ${m} min` : m < 1440 ? `lo de hace ${Math.round(m / 60)} h` : m < 2880 ? 'lo de ayer' : `lo de hace ${Math.round(m / 1440)} días` }
export function SinCobertura() {
  const red = usarHayRed(), caido = usarCaido(), mal = !red || caido, n = usarPorEnviar(); const s = useSafeAreaInsets()
  const [larga, setLarga] = useState(true); const [viejo, setViejo] = useState(''); const habia = useRef(0)
  useEffect(() => { if (!mal) return; setLarga(true); setViejo(hace(deCuandoEsLoQueVes())); const r = setTimeout(() => setLarga(false), 5000); return () => clearTimeout(r) }, [mal, red, n])
  useEffect(() => { if (red && habia.current && !n) avisar(habia.current === 1 ? 'Ya se ha enviado lo que apuntaste' : `Enviadas las ${habia.current} cosas que apuntaste`); habia.current = red ? (n ? habia.current : 0) : n }, [red, n])
  if (!mal) return null
  return <Animated.View entering={FadeInUp} exiting={FadeOutUp} layout={LinearTransition.duration(220)} accessible accessibilityLabel={red ? 'PokeDoc no contesta' : 'Sin cobertura'} accessibilityLiveRegion="polite" pointerEvents="none" style={{ position: 'absolute', top: s.top + 56, alignSelf: 'center', height: 34, borderRadius: 17, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f0a940', boxShadow: '0 6px 18px rgba(0,0,0,.35)' }}>
    <Icono nombre="sinRed" tamano={17} color="#2a1a04" />
    {(larga || n > 0) && <Texto tipo="chico" color="#2a1a04" estilo={{ fontFamily: 'Inter_700Bold' }}>{larga ? [red ? 'PokeDoc no contesta' : 'Sin cobertura', n ? `${n} por enviar` : viejo].filter(Boolean).join(' · ') : n}</Texto>}
  </Animated.View>
}
