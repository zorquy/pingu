// Una expansión: su logo y su color, lo que llevas y todas sus cartas. La lista solo crea las que
// se ven, así que una de 300 va igual de suelta que una de 20.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { Texto } from '../piezas/Texto'
import { Fallo, Ficha, Silueta, Vacio } from '../piezas/base'
import { CartaConPrecio } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { logosDe, nombreSet, usarCartasDeSet, usarCuantas, usarLineas, usarSets } from '../datos/coleccion'
import { FiltrosDeCartas, cuantosPuestos, filtrar } from '../piezas/FiltrosDeCartas'
import { Icono } from '../piezas/Icono'
import { Toque } from '../piezas/Toque'
import { useQuery } from '@tanstack/react-query'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { precioRealDe } from '../datos/precio'
import { usarYo } from '../base/sesion'
import { celebrar } from '../base/escena'
import { Share } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import { useQueryClient } from '@tanstack/react-query'
import { WEB } from '../base/arranque'
import { avisar } from '../base/avisar'
import { vibrar } from '../piezas/Toque'
import { Boton, Fila } from '../piezas/base'
import { Hoja } from '../piezas/Hoja'
import { usarDeseos } from '../datos/coleccion'
import { favoritosDeSets, marcarFavorito } from '../../../js/mi-coleccion/datos.js'
import { anadirDeseos } from '../../../js/mi-coleccion/cambios.js'
import { textoDeLoQueFalta } from '../../../js/mi-coleccion/lo-que-falta.js'

export default function Expansion({ route, navigation }) {
  const { id, market = 'WEST' } = route.params
  const t = usarTema(); const a = usarAcento('Colección')
  const yo = usarYo()
  const { width } = useWindowDimensions()
  const { sets } = usarSets(market)
  const set = sets.find((s) => s.id === id) || route.params.set
  const q = usarCartasDeSet(id, market)
  const mias = usarCuantas()
  const [f, setF] = useState({}); const [hoja, setHoja] = useState(false)
  const [i, setI] = useState(0)
  useLayoutEffect(() => { navigation.setOptions({ title: set ? nombreSet(set) : '', headerRight: () => <Toque accessibilityLabel="Filtros" vibra="toque" onPress={() => setHoja(true)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: cuantosPuestos(f) ? a.color : t.caja }}><Icono nombre="sliders" tamano={18} color={cuantosPuestos(f) ? a.tinta : 'texto'} /><Texto tipo="chico" color={cuantosPuestos(f) ? a.tinta : 'texto'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{cuantosPuestos(f) || 'Filtros'}</Texto></Toque> }) }, [set, f, t])
  const cartas = q.data || []
  const tengo = (c) => mias.get(`${c.id}|${c.market || market}`) || 0
  const n = useMemo(() => cartas.filter(tengo).length, [cartas, mias])
  // La que faltaba: solo se celebra si se ve llegar, no al abrir una que ya tenías entera.
  const { data: lineas } = usarLineas(); const antes = useRef(null)
  useEffect(() => { if (!lineas || !cartas.length) return; if (antes.current != null && antes.current < cartas.length && n === cartas.length) celebrar({ arriba: 'Expansión completa', titulo: '¡La tienes entera!', texto: `${n} de ${n} cartas`, logo: set && logosDe(set)[0], color: '#e4b44a' }, 1300); antes.current = n }, [n, lineas, cartas.length])
  const P = useQuery({ queryKey: ['precios-set', id, market, cartas.length], enabled: cartas.length > 0, staleTime: 36e5, queryFn: () => preciosGuardados(cartas.map((c) => c.id)) }).data
  const precios = useMemo(() => new Map(P ? cartas.map((c) => [c.id, precioRealDe(P, c) || 0]) : []), [P, cartas])
  const L = useMemo(() => filtrar(cartas, f, tengo, precios), [cartas, f, mias, precios]); const puestos = cuantosPuestos(f)
  const ver = f.ver || 'todas'
  const col = width > 600 ? 6 : 3, w = (width - M * 2 - 10 * (col - 1)) / col
  const logo = set && logosDe(set)[i]
  const total = cartas.length || set?.card_count_total || 0
  const [mas, setMas] = useState(false); const [segura, setSegura] = useState(false); const qc = useQueryClient(); const kF = ['sets-favoritos', yo]
  const favorita = useQuery({ queryKey: kF, enabled: Boolean(yo), queryFn: async () => [...((await favoritosDeSets(yo)) || [])] }).data?.includes(id)
  const deseos = usarDeseos().data; const faltan = useMemo(() => cartas.filter((c) => !tengo(c)), [cartas, mias]); const porPedir = useMemo(() => { const Q = new Set((deseos || []).map((d) => d.card_id)); return faltan.filter((c) => !Q.has(c.id)) }, [faltan, deseos])
  const marcar = async () => { const si = !favorita; vibrar('golpe'); qc.setQueryData(kF, (L = []) => (si ? [...L, id] : L.filter((x) => x !== id))); try { await marcarFavorito(yo, id, si) } catch { qc.invalidateQueries({ queryKey: kF }); avisar('No se ha podido guardar', 'error') } }
  const quererlas = async () => { setMas(false); setSegura(false); avisar(`Apuntando ${porPedir.length}…`); try { await anadirDeseos(yo, porPedir.map((c) => ({ card_id: c.id }))); vibrar('bien'); avisar('Las que te faltan, en Quiero', 'bien') } catch (e) { avisar(e.message || 'No se ha podido guardar', 'error') } qc.invalidateQueries({ queryKey: ['deseos', yo] }) }
  const copiar = async () => { setMas(false); await Portapapeles.setStringAsync(textoDeLoQueFalta(faltan, { nombreDelSet: set && nombreSet(set), codigo: set?.tcg_online_code, total: cartas.length })); vibrar('bien'); avisar(`${faltan.length} copiadas: pégalas donde quieras`, 'bien') }
  const cabeza = (
    <View style={{ paddingHorizontal: M, paddingBottom: 14, gap: 14 }}>
      {logo && <Image source={logo} style={{ height: 92, width: '78%', alignSelf: 'center' }} contentFit="contain" cachePolicy="memory-disk" onError={() => setI(i + 1)} />}
      {yo && total > 0 && (!lineas ? <Texto tipo="fuerte" color="medio">{total} cartas</Texto> : <View style={{ gap: 7 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="fuerte">{n} de {total}</Texto><Texto tipo="fuerte" color="bien">{Math.round((n / total) * 100)} %</Texto></View><View style={{ height: 8, borderRadius: 4, backgroundColor: t.caja, overflow: 'hidden' }}><View style={{ width: `${(n / total) * 100}%`, height: 8, borderRadius: 4, backgroundColor: t.bien }} /></View></View>)}
      {total > 0 && <View style={{ flexDirection: 'row', gap: 8 }}>{[yo && [favorita ? 'starLlena' : 'star', 'Favorita', marcar, favorita && '#f5c542'], yo && faltan.length > 0 && ['heart', 'Me faltan', () => { vibrar('toque'); setMas(true) }], ['share', 'Compartir', () => Share.share({ message: `${set ? nombreSet(set) : 'Expansión'}${yo ? `: llevo ${n} de ${total}` : ''}\n${WEB}/coleccion/${id}` })]].filter(Boolean).map(([i, x, f2, c]) => <Toque key={x} vibra={null} onPress={f2} estilo={{ flex: 1, height: 46, borderRadius: 23, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={i} tamano={18} color={c || 'medio'} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x}</Texto></Toque>)}</View>}
      {puestos > 0 && <Texto tipo="chico" color="medio">{L.length} {L.length === 1 ? 'carta' : 'cartas'} con estos filtros</Texto>}
    </View>
  )
  if (q.isError && !cartas.length) return <Fallo reintentar={q.refetch} />
  return (
    <Seccion value="Colección">
      <Vecinas L={L}><FlashList data={L} numColumns={col} keyExtractor={(c) => `${c.id}|${c.market}`} ListHeaderComponent={cabeza} contentContainerStyle={{ paddingTop: 8, paddingBottom: 60 }} showsVerticalScrollIndicator={false} drawDistance={500}
        ListEmptyComponent={q.isPending ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{Array.from({ length: 12 }, (_, k) => <Silueta key={k} ancho={w} alto={w * 1.4} radio={7} />)}</View> : <Vacio icono="cards" titulo={ver === 'faltan' ? '¡La tienes entera!' : 'Ninguna así'} texto={ver === 'tengo' ? 'Aún no tienes cartas de esta expansión.' : ''} />}
        renderItem={({ item: c, index }) => <View style={{ paddingLeft: M - ((index % col) * (2 * M - 10)) / col, paddingBottom: 14 }}><CartaConPrecio carta={c} ancho={w} n={tengo(c)} apagada={Boolean(yo) && ver === 'todas' && !tengo(c)} debajo={c.local_id} /></View>} /></Vecinas>
      <Hoja abierta={mas} alCerrar={() => { setMas(false); setSegura(false) }} titulo={`Te faltan ${faltan.length}`} pie={segura ? <Boton ancho texto={`Sí, poner ${porPedir.length} en Quiero`} onPress={quererlas} /> : null}><Fila titulo="Ponerlas todas en Quiero" debajo={porPedir.length ? 'Te diremos quién las da' : 'Ya están todas'} izquierda={<Icono nombre="heart" color="#f472b6" />} onPress={() => porPedir.length && setSegura(true)} /><Fila titulo="Copiar la lista" debajo="Para pegarla en un mensaje" izquierda={<Icono nombre="copy" color="medio" />} onPress={copiar} /><Fila sinRaya titulo="Ver solo esas" izquierda={<Icono nombre="eye" color="medio" />} onPress={() => { setMas(false); setF((x) => ({ ...x, ver: 'faltan' })) }} /></Hoja>
      <FiltrosDeCartas abierta={hoja} cerrar={() => setHoja(false)} cartas={cartas} f={f} poner={setF} precios={precios} cuantas={L.length} conVer={yo ? [['todas', 'Todas', total], ['tengo', 'Las tengo', n], ['faltan', 'Me faltan', total - n]] : []} />
    </Seccion>
  )
}
