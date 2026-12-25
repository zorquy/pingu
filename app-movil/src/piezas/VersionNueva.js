// Una versión nueva (1696): una hoja con lo que trae, una vez. Y si la que tienes ya no funciona, una pantalla que no
// deja seguir: antes que dejarte apuntar cosas que no van a llegar.
import { useEffect, useState } from 'react'
import { AppState, Linking, Platform, View } from 'react-native'
import { Image } from 'expo-image'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarAcento, usarTema } from '../base/tema'
import { WEB } from '../base/arranque'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { PAQUETE } from '../base/version'
import { queHacer } from '../base/version-reglas'
import { Boton } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'

const SEIS_H = 216e5
const guardada = () => { try { return JSON.parse(leerPreferencia('version-web') || 'null') } catch { return null } }
export function VersionNueva() {
  const t = usarTema(), a = usarAcento('Inicio'), s = useSafeAreaInsets(); const [info, setInfo] = useState(guardada); const [vista, setVista] = useState(() => leerPreferencia('version-vista')); const [lista, setLista] = useState(false)
  useEffect(() => {
    const mirar = () => { const g = guardada(); if (g && Date.now() - g.en < SEIS_H && queHacer(g, PAQUETE, Platform.OS) !== 'obliga') return; fetch(`${WEB}/app-version.json`).then((r) => (r.ok ? r.json() : null)).then((x) => { if (!x) return; const n = { ...x, en: Date.now() }; guardarPreferencia('version-web', JSON.stringify(n)); setInfo(n) }, () => {}) }
    const r = setTimeout(() => { setLista(true); mirar() }, 3500); const q = AppState.addEventListener('change', (e) => e === 'active' && mirar())
    return () => { clearTimeout(r); q.remove() }
  }, [])
  const que = queHacer(info, PAQUETE, Platform.OS, vista), ir = () => Linking.openURL(info?.[Platform.OS] || WEB).catch(() => {})
  const visto = () => { guardarPreferencia('version-vista', String(info.ultima)); setVista(String(info.ultima)) }
  if (que === 'obliga') return <View accessibilityViewIsModal style={{ position: 'absolute', inset: 0, zIndex: 50, backgroundColor: t.fondo, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 32, paddingTop: s.top, paddingBottom: s.bottom + 20 }}><Image source={require('../../recursos/mascota-saluda.webp')} style={{ width: 130, height: 206 }} contentFit="contain" /><Texto tipo="grande" centro>Hay que actualizar</Texto><Texto color="medio" centro>Esta versión ya no funciona con PokeDoc. Lo tuyo está a salvo: sigue en tu cuenta.</Texto><Boton ancho icono="refreshCw" texto="Actualizar" onPress={ir} /></View>
  return <Hoja abierta={lista && que === 'avisa'} alCerrar={visto} titulo={`PokeDoc ${info?.version || ''}`} pie={<View style={{ gap: 8 }}><Boton ancho icono="refreshCw" texto="Actualizar" onPress={() => { visto(); ir() }} /><Boton suave ancho texto="Luego" onPress={visto} /></View>}><View style={{ paddingHorizontal: M, gap: 14, paddingBottom: 8 }}>{(info?.novedades || []).slice(0, 5).map((x) => <View key={x} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icono nombre="sparkles" tamano={20} color={a.color} /><Texto estilo={{ flex: 1 }}>{x}</Texto></View>)}</View></Hoja>
}
