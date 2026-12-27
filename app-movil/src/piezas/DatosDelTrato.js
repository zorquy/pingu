// LO QUE SABE LA WEB DE UN TRATO Y LA APP CALLABA (1715): cada envío con su seguimiento, quién manda qué y cómo,
// cuánto vale hoy y los datos de los dos. Las cuentas son las de la web (js/cambio-propuesta-puro.js).
import { useState } from 'react'
import { View } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { M, usarAcento, usarTema } from '../base/tema'
import { avisar } from '../base/avisar'
import { abrirFuera } from './DeLaCarta'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { cuandoCorto, enCorreos, enviadoDe, enviosDelTrato, euros, seguimientoDe } from '../../../js/cambio-propuesta-puro.js'

export const TIPO = { normal: 'Ordinario', certificado: 'Certificado' }
export function Envios({ o, yo }) {
  const E = enviosDelTrato(o).map((e) => ({ ...e, mio: e.quien === yo, seg: seguimientoDe(o, e.quien), cuando: enviadoDe(o, e.quien) })).filter((e) => e.cuando || e.seg).sort((a, b) => a.mio - b.mio)
  return E.map((e) => <Envio key={e.quien} e={e} llego={Boolean(o.estado === 'hecha' || (yo === o.de ? o.recibido_de_at : o.recibido_para_at))} />)
}
function Envio({ e, llego }) {
  const t = usarTema(), a = usarAcento('Colección')
  const copiar = () => Portapapeles.setStringAsync(e.seg).then(() => avisar('Número copiado', 'bien'))
  return <Animated.View entering={FadeInDown.duration(180)} style={{ marginHorizontal: M, padding: 16, borderRadius: 26, gap: 14, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: e.mio ? t.cajaAlta : `${a.color}2b` }}><Icono nombre={e.mio ? 'send' : 'package'} tamano={24} color={e.mio ? 'medio' : a.color} /></View>
      <View style={{ flex: 1 }}><Texto tipo="titulo">{e.mio ? 'Tu envío' : llego ? 'Lo que te mandó' : 'Viene de camino'}</Texto><Texto tipo="chico" color="medio">{[TIPO[e.tipo], euros(e.precio), e.cuando && cuandoCorto(e.cuando)].filter(Boolean).join(' · ')}</Texto></View>
    </View>
    {!!e.seg && <View style={{ flexDirection: 'row', gap: 10 }}>
      <Toque vibra="toque" onPress={() => { copiar(); abrirFuera(enCorreos(e.seg)) }} accessibilityLabel={`Seguir en Correos el envío ${e.seg}`} estilo={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, height: 56, borderRadius: 18, backgroundColor: '#ffcd00' }}><Icono nombre="mapPin" tamano={22} color="#002453" /><View style={{ flex: 1 }}><Texto tipo="fuerte" color="#002453">Seguir en Correos</Texto><Texto tipo="nota" color="#24406b" numberOfLines={1}>{e.seg}</Texto></View><Icono nombre="externalLink" tamano={18} color="#002453" /></Toque>
      <Toque vibra="bien" onPress={copiar} accessibilityLabel="Copiar el número" estilo={{ width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Icono nombre="copy" tamano={21} /></Toque>
    </View>}
  </Animated.View>
}
// Todo lo demás, plegado: quien lo busca lo tiene, y no tapa lo que toca ahora.
export function Desglose({ filas, abierto = false }) {
  const t = usarTema(); const [abre, setAbre] = useState(abierto); const F = filas.filter(Boolean)
  return <View style={{ marginHorizontal: M, borderRadius: 26, backgroundColor: t.caja, overflow: 'hidden' }}>
    <Toque hunde={1} onPress={() => setAbre(!abre)} accessibilityState={{ expanded: abre }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16 }}><Icono nombre="info" tamano={22} color="medio" /><Texto tipo="titulo" estilo={{ flex: 1 }}>Datos del trato</Texto><Icono nombre={abre ? 'chevronUp' : 'chevronDown'} tamano={20} color="medio" /></Toque>
    {abre && F.map((f) => <Toque key={f.k} disabled={!f.copia} vibra="bien" hunde={0.99} onPress={() => Portapapeles.setStringAsync(f.copia).then(() => avisar('Copiado', 'bien'))} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, marginHorizontal: 16, borderTopWidth: 1, borderColor: t.raya }}><Icono nombre={f.icono} tamano={21} color="medio" /><View style={{ flex: 1 }}><Texto tipo="nota" color="medio">{f.k}</Texto><Texto tipo="fuerte">{f.v}</Texto>{!!f.d && <Texto tipo="chico" color="medio">{f.d}</Texto>}</View>{f.bien && <Icono nombre="check" tamano={20} color="bien" />}{f.copia && <Icono nombre="copy" tamano={18} color="medio" />}</Toque>)}
  </View>
}
