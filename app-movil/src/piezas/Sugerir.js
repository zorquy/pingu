// Las cartas tuyas que mejor quedan en una página del álbum, por sus colores y su escena: la misma
// nota que en la web (js/mi-coleccion/armonia.js), con las huellas que ya tiene la base.
import { useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated'
import { useQuery } from '@tanstack/react-query'
import { M, usarTema } from '../base/tema'
import { usarLineas } from '../datos/coleccion'
import { cartasPorClaves } from '../../../js/mi-coleccion/datos.js'
import { huellasDelServidor } from '../../../js/mi-coleccion/colores-servidor.js'
import { paletaDePagina, puntosDe, sugerir, vecinasDe } from '../../../js/mi-coleccion/armonia.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { Carta } from './Carta'
import { Trio } from './Trio'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Siluetas, Vacio } from './base'
import { anchoDe } from './bloques'

// `pagina`: las cartas de la página en su orden (null en un hueco). `dentro`: los ids del álbum.
export function Sugerir({ pagina, hueco, columnas, dentro, elegir }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const [modo, setModo] = useState('las-dos'); const [cuantas, setCuantas] = useState(18)
  const { data: lineas } = usarLineas()
  const q = useQuery({ queryKey: ['huellas-mias', lineas?.length], enabled: Boolean(lineas?.length), staleTime: 36e5, meta: { guardar: false }, queryFn: async () => {
    const C = [...new Map((await cartasPorClaves(lineas)).entries())].map(([, c]) => c), mias = [...new Map(C.map((c) => [c.id, c])).values()]
    return { mias, H: await huellasDelServidor(mias) }
  } })
  const p = useQuery({ queryKey: ['huellas-pagina', pagina.map((c) => c?.id || '-').join()], enabled: pagina.some(Boolean), staleTime: 36e5, meta: { guardar: false }, queryFn: () => huellasDelServidor(pagina.filter(Boolean)) })
  const { L, paleta } = useMemo(() => {
    if (!q.data || !p.data) return { L: null }
    const HP = pagina.map((c) => (c && p.data.get(c.id)) || null), hay = HP.filter(Boolean); if (!hay.length) return { L: [], sinPagina: true }
    const vecinas = vecinasDe(hueco, columnas, pagina.length).map((v) => ({ ...v, huella: HP[v.indice] || null, nombre: pagina[v.indice] ? nombreDeCarta(pagina[v.indice]) : '' }))
    const candidatas = q.data.mias.filter((c) => !dentro.has(c.id) && q.data.H.has(c.id)).map((c) => ({ id: c.id, carta: c, huella: q.data.H.get(c.id) }))
    return { L: sugerir({ candidatas, huellasDePagina: HP, vecinas, modo }), paleta: paletaDePagina(hay) }
  }, [q.data, p.data, modo, hueco, pagina, dentro])
  if (!pagina.some(Boolean)) return <Vacio icono="palette" titulo="Pon antes una carta" texto="Las sugerencias salen de los colores de esta página." />
  if (!L) return q.isError || p.isError ? <Vacio icono="refreshCw" titulo="No ha llegado" /> : <Siluetas n={3} alto={120} />
  if (!L.length) return <Vacio icono="palette" titulo="Ninguna a juego" texto="Prueba con otra carta en la página." />
  return <View style={{ gap: 14, paddingHorizontal: M, paddingTop: 4 }}>
    {paleta && <View accessibilityLabel="Los colores de la página" style={{ flexDirection: 'row', height: 30, borderRadius: 15, overflow: 'hidden' }}>{paleta.hex.map((h, i) => <View key={i} style={{ flex: Math.max(0.6, paleta.pesos[i] * 3), backgroundColor: h }} />)}</View>}
    <Trio opciones={[['las-dos', 'Las dos'], ['color', 'Color'], ['escena', 'Escena']]} elegida={modo} alElegir={setModo} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 12 }}>{L.slice(0, cuantas).map((s) => { const n = puntosDe(s.nota); return <Animated.View key={s.carta.id} layout={LinearTransition.springify().damping(20)} entering={FadeIn}><Toque accessibilityLabel={`${nombreDeCarta(s.carta)}, ${n} de 5`} onPress={() => elegir(s.carta)}><Carta carta={s.carta} ancho={w} /><View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4, paddingTop: 7 }}>{[1, 2, 3, 4, 5].map((k) => <View key={k} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: k <= n ? '#e4b44a' : t.cajaAlta }} />)}</View></Toque></Animated.View> })}</View>
    {L.length > cuantas && <Toque onPress={() => setCuantas(cuantas + 18)} estilo={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Texto tipo="fuerte" color="#e4b44a">Ver más</Texto></Toque>}
  </View>
}
