// CÓMO SE MUEVE LA APP (1721, PINGU: «muy exageradas… más fluiditas y más discretas»). Nada rebota salvo lo que se
// celebra. Un muelle sin decirle el peso usa 4 desde Reanimated 4: con nuestras cifras el corazón se pasaba un 73 % y
// cada botón un 51 %. Por eso no se escribe `withSpring` ni `.springify()` en ningún otro fichero: se pide aquí.
import { Easing, FadeInDown, LinearTransition, ZoomIn, withSequence, withSpring, withTiming } from 'react-native-reanimated'

const SALE = Easing.out(Easing.cubic)
// Llega a su sitio y se para. Sigue siendo un muelle para poder heredar la velocidad del dedo.
export const muelle = (valor, { rigidez = 420, velocidad = 0 } = {}) => { 'worklet'; return withSpring(valor, { mass: 1, stiffness: rigidez, damping: 2 * Math.sqrt(rigidez), velocity: velocidad, overshootClamping: true }) }
// Abrir algo desde donde está: 0,26 s.
export const abrir = (valor, fin) => { 'worklet'; return withTiming(valor, { duration: 260, easing: Easing.out(Easing.cubic) }, fin) }
// Guardar: el icono da un latido, uno.
export const latido = (hasta = 1.18) => { 'worklet'; return withSequence(withTiming(hasta, { duration: 110 }), withTiming(1, { duration: 170 })) }
// Lo que aparece en la pantalla: se aclara y sube 10 puntos.
export const aparecer = (espera = 0) => FadeInDown.duration(240).delay(espera).easing(SALE).withInitialValues({ opacity: 0, transform: [{ translateY: 10 }] })
// Lo que cambia de sitio en una lista.
export const recolocar = () => LinearTransition.duration(240).easing(SALE)
// Solo para lo grande: completar una expansión, subir de nivel, un logro y ganar un torneo.
export const fiesta = (espera = 0) => ZoomIn.delay(espera).springify().damping(11)
