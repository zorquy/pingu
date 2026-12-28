// En una lista larga, el botón redondo que baja al final; y, cuando estás abajo del todo, el que sube al principio (1735).
// `usarFlechas(lista)` da lo que lleva la lista (`p`) y el botón (`flecha`), que va encima, en el mismo hueco.
import { useRef, useState } from 'react'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Toque } from './Toque'

const CERCA = 90 // hasta aquí se cuenta como «abajo del todo»
export function usarFlechas(lista) {
  const t = usarTema(); const [hacia, setHacia] = useState(null), [lejos, setLejos] = useState(false), v = useRef({ y: 0, alto: 0, todo: 0 }).current
  // Solo si hay de verdad por dónde moverse: con pantalla y media, el dedo llega antes.
  const mirar = () => { if (!v.alto) return; setHacia(v.todo < v.alto * 1.5 ? null : v.y + v.alto > v.todo - CERCA ? 'arriba' : 'abajo'); setLejos(v.y > v.alto) }
  const ir = () => {
    const cuanto = hacia === 'abajo' ? v.todo - v.alto - v.y : v.y, animated = cuanto < v.alto * 6
    if (hacia === 'abajo') lista.current?.scrollToEnd({ animated }); else lista.current?.scrollToOffset({ offset: 0, animated })
  }
  return {
    lejos, // más de una pantalla por debajo del principio
    p: {
      scrollEventThrottle: 32,
      onScroll: (e) => { const n = e.nativeEvent; v.y = n.contentOffset.y; v.alto = n.layoutMeasurement.height; v.todo = n.contentSize.height; mirar() },
      onLayout: (e) => { v.alto = e.nativeEvent.layout.height; mirar() },
      onContentSizeChange: (_, h) => { v.todo = h; mirar() },
    },
    flecha: hacia && <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={{ position: 'absolute', right: 14, bottom: 14 }}>
      <Toque hunde={0.92} vibra="toque" accessibilityLabel={hacia === 'abajo' ? 'Ir al último mensaje' : 'Volver al principio'} onPress={ir} estilo={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.oscuro ? '#2b3b49' : '#fff', borderWidth: 1, borderColor: t.raya, elevation: 4, shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
        <Icono nombre={hacia === 'abajo' ? 'arrowDown' : 'abrir'} tamano={22} color="texto" />
      </Toque>
    </Animated.View>,
  }
}
