// El botón redondo de la esquina: lo que más se hace en esa parte. Va por encima de la burbuja.
import { M, usarAcento } from '../base/tema'
import { Icono } from './Icono'
import { Toque } from './Toque'

export function Flotante({ nombre, icono = 'plus', onPress, sube = 92 }) {
  const a = usarAcento()
  return <Toque accessibilityLabel={nombre} vibra="golpe" hunde={0.9} onPress={onPress} estilo={{ position: 'absolute', right: M, bottom: sube, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color, boxShadow: '0 8px 22px rgba(0,0,0,.3)' }}><Icono nombre={icono} tamano={27} color={a.tinta} /></Toque>
}
