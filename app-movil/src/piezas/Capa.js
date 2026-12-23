// Lo que va por encima de toda la pantalla: hojas, menús, celebraciones (tanda 1675). En Android es una ventana (`Modal`),
// que además coge el botón de atrás. En el iPhone NO: allí solo cabe una a la vez, así que una hoja abierta mientras otra se
// cerraba no llegaba a salir, y una carta abierta desde una hoja se cerraba con ella. Una capa propia no tiene ese límite.
import { Modal, Platform } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

const LLENA = { flex: 1 }
export function Capa({ alCerrar, animacion = 'none', children }) {
  const dentro = <GestureHandlerRootView style={LLENA}>{children}</GestureHandlerRootView>
  if (Platform.OS === 'ios') return <FullWindowOverlay>{dentro}</FullWindowOverlay>
  return <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={alCerrar} animationType={animacion}>{dentro}</Modal>
}
