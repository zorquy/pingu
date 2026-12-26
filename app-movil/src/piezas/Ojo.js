// El ojo que tapa lo que vales (1707). Va pegado al borde derecho, con la cifra ocupando el resto: al taparla se hace más corta, y si el
// ojo fuera detrás se movería debajo del dedo.
import { Icono } from './Icono'
import { Toque } from './Toque'
import { usarOculto } from '../datos/oculto'

export function Ojo() {
  const [oculto, alternar] = usarOculto()
  return <Toque accessibilityLabel={oculto ? 'Enseñar lo que vale' : 'Ocultar lo que vale'} accessibilityState={{ checked: oculto }} vibra="toque" onPress={alternar} estilo={{ width: 46, height: 46, marginRight: -11, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={oculto ? 'eyeOff' : 'eye'} tamano={24} color="medio" /></Toque>
}
