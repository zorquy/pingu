import { useEffect, useState } from 'react'
import Animated, { FadeOutDown } from 'react-native-reanimated'
import { aparecer } from '../base/muelle'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { alAvisar } from '../base/avisar'
import { usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'

export function Avisador() {
  const t = usarTema()
  const s = useSafeAreaInsets()
  const [a, setA] = useState(null)
  useEffect(() => alAvisar((x) => { setA(x); vibrar(x.tipo === 'error' ? 'mal' : 'bien') }), [])
  useEffect(() => { if (!a) return; const r = setTimeout(() => setA(null), a.accion ? 5000 : 2600); return () => clearTimeout(r) }, [a])
  if (!a) return null
  return (
    <Animated.View key={a.en} entering={aparecer()} exiting={FadeOutDown.duration(160)} accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, bottom: s.bottom + 92, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingLeft: 18, paddingRight: 8, borderRadius: 27, backgroundColor: t.oscuro ? '#e8eef2' : '#14202b', boxShadow: '0 10px 28px rgba(0,0,0,.3)' }}>
      <Icono nombre={a.tipo === 'error' ? 'triangleAlert' : 'checkCircle'} tamano={20} color={a.tipo === 'error' ? '#e5484d' : '#0b8a60'} />
      <Texto tipo="chico" color={t.oscuro ? '#14202b' : '#fff'} estilo={{ flex: 1, fontFamily: 'Inter_600SemiBold' }} numberOfLines={2}>{a.texto}</Texto>
      {a.accion ? <Toque onPress={() => { a.accion.hacer(); setA(null) }} estilo={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 }}><Texto tipo="boton" color={t.oscuro ? '#1e5175' : '#7cbae4'}>{a.accion.texto}</Texto></Toque> : null}
    </Animated.View>
  )
}
