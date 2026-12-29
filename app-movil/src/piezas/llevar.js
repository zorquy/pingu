// Llevar una carta de un bolsillo a otro con el dedo, en un álbum abierto: mantenida, se levanta; en el borde pasa de
// página; al soltar, cambia de sitio. Lo usan los álbumes de cada uno y los de una tienda (1746).
import { useEffect, useRef, useState } from 'react'
import { Gesture } from 'react-native-gesture-handler'
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { muelle } from '../base/muelle'
import { vibrar } from './Toque'

// `margen`: del borde de la hoja al primer bolsillo; `hay(n)`: si en ese hueco hay algo que llevar.
export function usarLlevar({ activo, i, setI, paginas, porPagina, columnas, filas, w, h, ancho, margen = 14, hay, alCoger, alMover, alSoltarIgual }) {
  const [lleva, setLleva] = useState(null); const fx = useSharedValue(0), fy = useSharedValue(0), alza = useSharedValue(0), borde = useSharedValue(0)
  const estilo = useAnimatedStyle(() => ({ opacity: alza.value > 0.02 ? 1 : 0, transform: [{ translateX: fx.value }, { translateY: fy.value }, { scale: 0.96 + alza.value * 0.2 }, { rotate: `${alza.value * -3}deg` }] }))
  const reloj = useRef(null); const viva = useRef({})
  useEffect(() => () => clearInterval(reloj.current), [])
  viva.current = { i, lleva, paginas }
  const bolsillo = (x, y) => { const c = Math.floor((x - margen) / (w + 8)), f = Math.floor((y - margen) / (h + 8)); return c < 0 || f < 0 || c >= columnas || f >= filas ? -1 : viva.current.i * porPagina + f * columnas + c }
  const coger = (x, y) => { const n = bolsillo(x, y); if (n < 0 || !hay(n)) return; vibrar('golpe'); alCoger?.(); setLleva(n); alza.value = muelle(1) }
  const enBorde = (d) => { clearInterval(reloj.current); if (!d) return; reloj.current = setInterval(() => { const v = viva.current; const k = v.i + d; if (v.lleva != null && k >= 0 && k < v.paginas) { vibrar('toque'); setI(k) } }, 700) }
  const soltar = (x, y) => { clearInterval(reloj.current); borde.value = 0; const de = viva.current.lleva; alza.value = withTiming(0, { duration: 130 }); setLleva(null); if (de == null) return; const n = bolsillo(x, y); if (n === de) alSoltarIgual?.(de); else if (n >= 0) alMover(de, n) }
  const gesto = Gesture.Pan().enabled(Boolean(activo)).activateAfterLongPress(280)
    .onStart((e) => { fx.value = e.x - w / 2; fy.value = e.y - h * 0.62; scheduleOnRN(coger, e.x, e.y) })
    .onUpdate((e) => { fx.value = e.x - w / 2; fy.value = e.y - h * 0.62; const d = e.x < 16 ? -1 : e.x > ancho - 16 ? 1 : 0; if (d !== borde.value) { borde.value = d; scheduleOnRN(enBorde, d) } })
    .onEnd((e, bien) => { scheduleOnRN(soltar, bien ? e.x : -99, bien ? e.y : -99) })
  return { lleva, gesto, estilo }
}
