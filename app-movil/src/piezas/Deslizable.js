// Una fila que se desliza de lado DENTRO de una parte que también se pasa de lado (tanda 1667).
// Con el ScrollView normal, en Android el dedo se lo llevaba el paginador y saltaba a la parte
// siguiente: este avisa antes de que el gesto es suyo.
import { ScrollView } from 'react-native-gesture-handler'

export const Deslizable = (p) => <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...p} />
