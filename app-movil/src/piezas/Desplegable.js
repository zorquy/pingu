// Un botón que dice lo elegido y abre una hoja con las opciones. Es lo que en la web son los
// filtros de una fila: aquí no ocupan sitio hasta que se tocan.
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { M, usarAcento, usarTema } from '../base/tema'
import { Bandera } from './Bandera'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'

const Marca = ({ o, color, tamano = 20 }) => (o.bandera ? <Bandera idioma={o.bandera} ancho={tamano + 6} /> : o.icono ? <Icono nombre={o.icono} tamano={tamano} color={color} /> : null)
export function Desplegable({ titulo, opciones, elegida, alElegir, soloIcono, neutra }) {
  const t = usarTema(); const a = usarAcento()
  const [abierto, setAbierto] = useState(false)
  const o = opciones.find((x) => x.id === elegida) || opciones[0]
  const movida = !neutra && o !== opciones[0]
  const c = movida ? a.color : t.texto
  return <>
    <Toque vibra="toque" onPress={() => setAbierto(true)} accessibilityLabel={`${titulo}: ${o.texto}`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: movida ? `${a.color}26` : t.caja }}>
      <Marca o={o} color={c} tamano={18} />
      {!soloIcono && <Texto tipo="chico" color={c} estilo={{ fontFamily: 'Inter_600SemiBold' }} numberOfLines={1}>{o.corto || o.texto}</Texto>}
      <Icono nombre="chevronDown" tamano={15} color={movida ? a.color : 'medio'} />
    </Toque>
    <Hoja abierta={abierto} alCerrar={() => setAbierto(false)} titulo={titulo}>{opciones.map((x) => { const si = x === o; return <Toque key={String(x.id)} vibra="toque" hunde={0.985} onPress={() => { alElegir(x.id); setAbierto(false) }} accessibilityState={{ selected: si }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, marginHorizontal: M, borderBottomWidth: 1, borderColor: t.raya }}>{(x.icono || x.bandera) && <View style={{ width: 30, alignItems: 'center' }}><Marca o={x} color={si ? a.color : 'medio'} tamano={22} /></View>}<Texto tipo="fuerte" color={si ? a.color : 'texto'} estilo={{ flex: 1 }}>{x.texto}</Texto>{x.n != null && <Texto tipo="chico" color="medio">{Number(x.n).toLocaleString('es-ES')}</Texto>}{si && <Icono nombre="check" tamano={20} color={a.color} />}</Toque> })}</Hoja>
  </>
}
export const FilaDeFiltros = ({ children, estilo }) => <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[{ gap: 8, paddingHorizontal: M, paddingVertical: 10 }, estilo]}>{children}</ScrollView>
