// El campo de buscar de toda la app.
import { TextInput, View } from 'react-native'
import { LETRA, M, usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Toque } from './Toque'

export function CampoDeBuscar({ valor, alCambiar, pista, foco, alEnviar, campo }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginHorizontal: M, paddingHorizontal: 16, borderRadius: 24, backgroundColor: t.caja }}><Icono nombre="search" tamano={20} color="medio" /><TextInput ref={campo} value={valor} onChangeText={alCambiar} placeholder={pista} placeholderTextColor={t.medio} autoFocus={foco} autoCorrect={false} autoCapitalize="none" returnKeyType="search" onSubmitEditing={alEnviar} style={{ flex: 1, height: 48, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, padding: 0 }} />{valor ? <Toque accessibilityLabel="Borrar" onPress={() => alCambiar('')} estilo={{ padding: 8, marginRight: -8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque> : null}</View>
}
