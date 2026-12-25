// Pedir los avisos (tanda 1682). Al hacer algo que tendrá respuesta (1696, base/ofrecer.js), que es cuando se entiende
// para qué sirven. Una vez; luego queda en Avisos y en Ajustes. El móvil solo deja preguntar una o dos veces en la vida: antes va esto.
import { useEffect, useState } from 'react'
import { AppState, Linking, Switch, View } from 'react-native'
import { M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { alOfrecer } from '../base/ofrecer'
import { HAY_SERVICIO } from '../../modules/casa'
import { comoEstanLosAvisos, HAY_AVISOS, pedirAvisos } from '../datos/avisos-movil'
import { Boton } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'

export function usarAvisosDelMovil() {
  const [como, setComo] = useState(null)
  useEffect(() => { const m = () => comoEstanLosAvisos().then(setComo, () => {}); m(); const s = AppState.addEventListener('change', (e) => e === 'active' && m()); return () => s.remove() }, [])
  return [como, async () => { if (como === 'no') { Linking.openSettings(); return false } const si = await pedirAvisos(); setComo(await comoEstanLosAvisos()); return si }]
}
const DE = [['mail', 'Te escriben', '#f16da4'], ['trophy', 'Tu ronda', '#9d7bf5'], ['arrowLeftRight', 'Un cambio', '#34b67f']]
const POR = { torneo: '¿Te avisamos de tu ronda?', mensaje: '¿Te avisamos si contesta?', trato: '¿Te avisamos si contesta?', tienda: '¿Te avisamos cuando conteste?' }
export function OfrecerAvisos() {
  const yo = usarYo(), t = usarTema(), [abierta, setAbierta] = useState(false), [por, setPor] = useState('')
  useEffect(() => alOfrecer((q) => { if (!HAY_AVISOS || !yo || leerPreferencia('avisos-ofrecidos')) return; setTimeout(() => comoEstanLosAvisos().then((x) => { if (x === 'nada') { guardarPreferencia('avisos-ofrecidos', 'si'); setPor(q); setAbierta(true) } }, () => {}), 1400) }), [yo])
  return <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo={POR[por] || '¿Te avisamos?'}><View style={{ paddingHorizontal: M, gap: 18, paddingBottom: 8 }}>
    <View style={{ flexDirection: 'row', gap: 10 }}>{DE.map(([i, x, c]) => <View key={i} style={{ flex: 1, height: 108, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: t.caja }}><Icono nombre={i} tamano={34} color={c} /><Texto tipo="nota">{x}</Texto></View>)}</View>
    <Boton texto="Sí, avísame" icono="bell" onPress={async () => { setAbierta(false); await pedirAvisos().catch(() => {}) }} /><Boton suave texto="Ahora no" onPress={() => setAbierta(false)} />
  </View></Hoja>
}
// En la pantalla de Avisos, mientras el móvil no los deje pasar.
export function AvisosApagados() {
  const t = usarTema(), [como, pedir] = usarAvisosDelMovil(); if (!HAY_AVISOS || !como || como === 'si') return null
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, margin: M, padding: 16, borderRadius: 24, backgroundColor: t.caja }}><Icono nombre="bell" tamano={26} color="#f0a940" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Tu móvil no te avisa</Texto><Toque vibra="toque" onPress={pedir} estilo={{ height: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', backgroundColor: t.texto }}><Texto tipo="chico" color={t.fondo} estilo={{ fontFamily: 'Inter_600SemiBold' }}>Activar</Texto></Toque></View>
}
// En tu torneo: la ronda en la pantalla de bloqueo (solo Android; `v` es `usarRondaViva`).
export function AvisarRonda({ v }) {
  const t = usarTema(); if (!v.toca || v.puede == null) return null
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, padding: 16, borderRadius: 24, backgroundColor: t.caja }}><Icono nombre="bell" tamano={26} color={v.va ? '#9d7bf5' : 'medio'} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte">Tu ronda, con el móvil bloqueado</Texto><Texto tipo="chico" color="medio">{HAY_SERVICIO ? "Mesa, rival y tiempo. Suena al empezar" : "Mesa, rival y tiempo, también en la isla"}</Texto></View><Switch accessibilityLabel="Tu ronda en la pantalla de bloqueo" value={v.va} onValueChange={async (si) => { if (!(await v.poner(si)) && si) Linking.openSettings() }} trackColor={{ true: '#7d5bd0', false: t.cajaAlta }} thumbColor="#fff" /></View>
}
