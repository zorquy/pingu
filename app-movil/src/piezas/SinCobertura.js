// La píldora de «Sin cobertura»: lo dice, y a los pocos segundos se encoge para no estorbar.
import { useEffect, useRef, useState } from 'react'
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usarHayRed, usarPorEnviar } from '../base/conexion'
import { avisar } from '../base/avisar'
import { Icono } from './Icono'
import { Texto } from './Texto'

export function SinCobertura() {
  const red = usarHayRed(), n = usarPorEnviar(); const s = useSafeAreaInsets()
  const [larga, setLarga] = useState(true); const habia = useRef(0)
  useEffect(() => { if (red) return; setLarga(true); const r = setTimeout(() => setLarga(false), 4200); return () => clearTimeout(r) }, [red, n])
  useEffect(() => { if (red && habia.current) avisar(habia.current === 1 ? 'Ya se ha enviado lo que apuntaste' : `Enviadas las ${habia.current} cosas que apuntaste`); habia.current = red ? 0 : n }, [red, n])
  if (red) return null
  return <Animated.View entering={FadeInUp} exiting={FadeOutUp} layout={LinearTransition.duration(220)} accessibilityLiveRegion="polite" pointerEvents="none" style={{ position: 'absolute', top: s.top + 56, alignSelf: 'center', height: 34, borderRadius: 17, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f0a940', boxShadow: '0 6px 18px rgba(0,0,0,.35)' }}>
    <Icono nombre="sinRed" tamano={17} color="#2a1a04" />
    {(larga || n > 0) && <Texto tipo="chico" color="#2a1a04" estilo={{ fontFamily: 'Inter_700Bold' }}>{larga ? `Sin cobertura${n ? ` · ${n} por enviar` : ' · todo sigue aquí'}` : n}</Texto>}
  </Animated.View>
}
