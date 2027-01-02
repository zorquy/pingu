// Una expansión: su logo y su color, lo que llevas y todas sus cartas. La lista solo crea las que
// se ven, así que una de 300 va igual de suelta que una de 20.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { Texto } from '../piezas/Texto'
import { Fallo, Ficha, Silueta, Vacio } from '../piezas/base'
import { CartaConPrecio } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { BarraDeElegir, BotonDeElegir, Elegir, cabeceraDeElegir, usarActiva } from '../piezas/Elegir'
import { claveDeCasilla, usarEleccion } from '../piezas/eleccion'
import { logosDe, nombreSet, usarCartasDeSet, usarCuantas, usarLineas, usarSets } from '../datos/coleccion'
import { FiltrosDeCartas, OrdenDeCartas, cuantosPuestos, filtrar } from '../piezas/FiltrosDeCartas'
import { PieDeCarta } from '../piezas/PieDeCarta'
import { Trio } from '../piezas/Trio'
import { separarVersiones, usarVersionesDeSet } from '../datos/versiones'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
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
import { nombreCortoDeSet } from '../../../js/catalogo-series.js'
import { usarProductosDeSet } from '../datos/sellado'
import { usarFiltros } from '../base/recordado'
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
  const [hoja, setHoja] = useState(false)
  const [separar, setSeparar] = useState(() => leerPreferencia('separar') === '1')
  const [i, setI] = useState(0)
  const cartas = q.data || []
  const tengo = (c) => mias.get(`${c.id}|${c.market || market}`) || 0
  const n = useMemo(() => cartas.filter(tengo).length, [cartas, mias])
  // La que faltaba: solo se celebra si se ve llegar, no al abrir una que ya tenías entera.
  const { data: lineas } = usarLineas(); const antes = useRef(null)
  useEffect(() => { if (!lineas || !cartas.length) return; if (antes.current != null && antes.current < cartas.length && n === cartas.length) celebrar({ arriba: 'Expansión completa', titulo: '¡La tienes entera!', texto: `${n} de ${n} cartas`, logo: set && logosDe(set)[0], color: '#e4b44a' }, 1300); antes.current = n }, [n, lineas, cartas.length])
  const P = useQuery({ queryKey: ['precios-set', id, market, cartas.length], enabled: cartas.length > 0, staleTime: 36e5, queryFn: () => preciosGuardados(cartas.map((c) => c.id)) }).data
  const precios = useMemo(() => new Map(P ? cartas.map((c) => [c.id, precioRealDe(P, c) || 0]) : []), [P, cartas])
  // Lo que filtras en una expansión sigue puesto en la siguiente (1756).
  const [f, setF] = usarFiltros('expansion', 'numero', cartas, precios)
  // Separadas (1710): se filtra por carta y luego cada una da sus versiones; Tengo y Faltan miran la versión.
  const filas = usarVersionesDeSet(id, market, separar).data
  const S = useMemo(() => (separar && cartas.length ? separarVersiones(cartas, filas, lineas) : null), [separar, cartas, filas, lineas])
  const cuanto = S ? S.tengo : tengo
  const ver = (yo && f.ver) || 'todas', puestos = cuantosPuestos({ ...f, ver: null })
  const { L, nada } = useMemo(() => {
    const base = filtrar(cartas, { ...f, ver: null }, tengo, precios)
    const T = S ? base.flatMap((c) => S.casillas.get(`${c.id}|${c.market || market}`) || []).filter((c) => !f.impresion || c.__variante === f.impresion) : base
    const si = T.filter(cuanto).length
    return { L: ver === 'todas' ? T : T.filter((c) => (ver === 'tengo') === Boolean(cuanto(c))), nada: [T.length, si] }
  }, [cartas, f, mias, precios, S])
  const [enTotal, enTengo] = useMemo(() => { if (!S) return [cartas.length || set?.card_count_total || 0, n]; const T = [...S.casillas.values()].flat(); return [T.length, T.filter(S.tengo).length] }, [S, cartas, n, set])
  const col = width > 600 ? 6 : 3, w = (width - M * 2 - 10 * (col - 1)) / col
  const logo = set && logosDe(set)[i]
  const total = cartas.length || set?.card_count_total || 0
  const poner = (si) => { setSeparar(si); guardarPreferencia('separar', si ? '1' : '0') }
  const [mas, setMas] = useState(false); const [segura, setSegura] = useState(false); const qc = useQueryClient(); const kF = ['sets-favoritos', yo]
  const favorita = useQuery({ queryKey: kF, enabled: Boolean(yo), queryFn: async () => [...((await favoritosDeSets(yo)) || [])] }).data?.includes(id)
  const sellado = usarProductosDeSet(set, cartas.length > 0).data || []
  const deseos = usarDeseos().data; const faltan = useMemo(() => cartas.filter((c) => !tengo(c)), [cartas, mias]); const porPedir = useMemo(() => { const Q = new Set((deseos || []).map((d) => d.card_id)); return faltan.filter((c) => !Q.has(c.id)) }, [faltan, deseos])
  const marcar = async () => { const si = !favorita; vibrar('golpe'); qc.setQueryData(kF, (L = []) => (si ? [...L, id] : L.filter((x) => x !== id))); try { await marcarFavorito(yo, id, si) } catch { qc.invalidateQueries({ queryKey: kF }); avisar('No se ha podido guardar', 'error') } }
  const quererlas = async () => { setMas(false); setSegura(false); avisar(`Apuntando ${porPedir.length}…`); try { await anadirDeseos(yo, porPedir.map((c) => ({ card_id: c.id }))); vibrar('bien'); avisar('Las que te faltan, en Quiero', 'bien') } catch (e) { avisar(e.message || 'No se ha podido guardar', 'error') } qc.invalidateQueries({ queryKey: ['deseos', yo] }) }
  const compartir = () => { setMas(false); Share.share({ message: `${set ? nombreSet(set) : 'Expansión'}${yo ? `: llevo ${n} de ${total}` : ''}\n${WEB}/coleccion/${id}` }) }
  const copiar = async () => { setMas(false); await Portapapeles.setStringAsync(textoDeLoQueFalta(faltan, { nombreDelSet: set && nombreSet(set), codigo: set?.tcg_online_code, total: cartas.length })); vibrar('bien'); avisar(`${faltan.length} copiadas: pégalas donde quieras`, 'bien') }
  const redondo = (nombre, icono, alTocar, puesto) => <Toque key={nombre} accessibilityLabel={nombre} accessibilityState={{ selected: Boolean(puesto) }} vibra={null} onPress={alTocar} estilo={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={icono} tamano={20} color={puesto ? '#f5c542' : 'texto'} /></Toque>
  // Elegir varias (1722).
  const E = usarEleccion(), activa = usarActiva(E), lista = useRef(null), porElegir = useMemo(() => L.map((c) => ({ k: claveDeCasilla(c), carta: c })), [L])
  useLayoutEffect(() => { navigation.setOptions(cabeceraDeElegir(E, activa, { title: set ? nombreCortoDeSet(set) : '', headerRight: () => <View style={{ flexDirection: 'row', gap: 8 }}><BotonDeElegir E={E} />{yo && redondo(favorita ? 'Quitar de favoritas' : 'Favorita', favorita ? 'starLlena' : 'star', marcar, favorita)}{redondo('Más', 'moreHorizontal', () => { vibrar('toque'); setMas(true) })}</View> })) }, [set, favorita, yo, t, activa])
  const mando = { height: 42, paddingHorizontal: width > 370 ? 11 : 8, borderRadius: 21, flexGrow: 1, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' }, letra = { fontFamily: 'Inter_600SemiBold', fontSize: 13 }
  const cabeza = (
    <View style={{ paddingHorizontal: M, paddingBottom: 14, gap: 14 }}>
      {logo && <Image source={logo} style={{ height: 92, width: '78%', alignSelf: 'center' }} contentFit="contain" cachePolicy="memory-disk" onError={() => setI(i + 1)} />}
      {yo && total > 0 && (!lineas ? <Texto tipo="fuerte" color="medio">{total} cartas</Texto> : <View style={{ gap: 7 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="fuerte">{enTengo} de {enTotal}{S ? ' versiones' : ''}</Texto><Texto tipo="fuerte" color="bien">{enTotal ? Math.round((enTengo / enTotal) * 100) : 0} %</Texto></View><View style={{ height: 8, borderRadius: 4, backgroundColor: t.caja, overflow: 'hidden' }}><View style={{ width: `${enTotal ? (enTengo / enTotal) * 100 : 0}%`, height: 8, borderRadius: 4, backgroundColor: t.bien }} /></View></View>)}
      {total > 0 && <View style={{ gap: 10 }}>
        {yo && <Trio opciones={[['todas', 'Todas', nada[0]], ['tengo', 'Tengo', nada[1]], ['faltan', 'Faltan', nada[0] - nada[1]]]} elegida={ver} alElegir={(v) => setF((x) => ({ ...x, ver: v }))} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          <View style={{ flexDirection: 'row', flexGrow: 2, padding: 4, borderRadius: 21, backgroundColor: t.caja }}>{[[false, 'Apilar', 'cards'], [true, 'Separar', 'separar']].map(([v, x, i]) => <Toque key={x} vibra="toque" accessibilityLabel={v ? 'Separar: cada versión en su casilla' : 'Apilar: una casilla por carta'} accessibilityState={{ selected: separar === v }} onPress={() => poner(v)} estilo={[mando, { height: 34, paddingHorizontal: 9, borderRadius: 17, backgroundColor: separar === v ? a.color : 'transparent' }]}>{width > 370 && <Icono nombre={i} tamano={15} color={separar === v ? a.tinta : 'medio'} />}<Texto tipo="chico" color={separar === v ? a.tinta : 'medio'} numberOfLines={1} estilo={letra}>{x}</Texto></Toque>)}</View>
          <OrdenDeCartas f={f} poner={setF} estilo={[mando, { backgroundColor: t.caja }]} letra={letra} />
          <Toque accessibilityLabel={puestos ? `Filtros: ${puestos} puestos` : 'Filtros'} vibra="toque" onPress={() => setHoja(true)} estilo={[mando, { backgroundColor: puestos ? a.color : t.caja }]}>{width > 370 && <Icono nombre="sliders" tamano={15} color={puestos ? a.tinta : 'texto'} />}<Texto tipo="chico" color={puestos ? a.tinta : 'texto'} numberOfLines={1} estilo={letra}>{puestos ? `Filtros ${puestos}` : 'Filtros'}</Texto></Toque>
        </View>
      </View>}
      {yo && ver === 'faltan' && porPedir.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingLeft: 14, borderRadius: 24, backgroundColor: `${a.color}26` }}><Icono nombre="heart" tamano={18} color={a.color} /><Texto tipo="chico" estilo={{ flex: 1 }}>Te {faltan.length === 1 ? 'falta' : 'faltan'} {faltan.length} {faltan.length === 1 ? 'carta' : 'cartas'}</Texto><Toque vibra="toque" onPress={() => { setSegura(true); setMas(true) }} estilo={{ height: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="chico" color={a.tinta} estilo={letra}>Ponerlas en Quiero</Texto></Toque></View>}
      {puestos > 0 && <Texto tipo="chico" color="medio">{L.length} {S ? (L.length === 1 ? 'versión' : 'versiones') : L.length === 1 ? 'carta' : 'cartas'} con estos filtros</Texto>}
    </View>
  )
  if (q.isError && !cartas.length) return <Fallo reintentar={q.refetch} />
  return (
    <Seccion value="Colección">
      <Vecinas L={L}><Elegir E={E} items={porElegir} lista={lista} lados><FlashList ref={lista} data={L} numColumns={col} keyExtractor={(c) => `${c.id}|${c.market}|${c.__variante || ''}`} ListHeaderComponent={cabeza} contentContainerStyle={{ paddingTop: 8, paddingBottom: activa ? 150 : 60 }} showsVerticalScrollIndicator={false} drawDistance={500}
        ListEmptyComponent={q.isPending ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{Array.from({ length: 12 }, (_, k) => <Silueta key={k} ancho={w} alto={w * 1.4} radio={7} />)}</View> : <Vacio icono="cards" titulo={ver === 'faltan' ? '¡La tienes entera!' : 'Ninguna así'} texto={ver === 'tengo' ? 'Aún no tienes cartas de esta expansión.' : ''} />}
        renderItem={({ item: c, index }) => <View style={{ paddingLeft: M - ((index % col) * (2 * M - 10)) / col, paddingBottom: 14 }}><CartaConPrecio carta={c} ancho={w} n={cuanto(c)} apagada={Boolean(yo) && ver === 'todas' && !cuanto(c)} debajo={<PieDeCarta carta={c} apagada={Boolean(yo) && ver === 'todas' && !cuanto(c)} />} /></View>} /></Elegir></Vecinas>
      <BarraDeElegir E={E} />
      <Hoja abierta={mas} alCerrar={() => { setMas(false); setSegura(false) }} titulo={segura ? '¿Ponerlas en Quiero?' : set ? nombreSet(set) : ''} pie={segura ? <Boton ancho texto={`Sí, poner ${porPedir.length} en Quiero`} onPress={quererlas} /> : null}>{segura
        ? <Texto color="medio" estilo={{ paddingHorizontal: M, paddingBottom: 14 }}>Te avisaremos cuando alguien dé una de ellas.</Texto>
        : <>{sellado.length > 0 && <Fila titulo="Sus productos" debajo={`${sellado.length}, con su precio`} izquierda={<Icono nombre="package" color="medio" />} onPress={() => { setMas(false); navigation.navigate('ProductosDeSet', { id, market, set }) }} />}<Fila titulo="Compartir" debajo={yo ? 'La expansión y lo que llevas' : 'El enlace a esta expansión'} izquierda={<Icono nombre="share" color="medio" />} onPress={compartir} sinRaya={!yo || !faltan.length} />{yo && faltan.length > 0 && <><Fila titulo="Poner lo que me falta en Quiero" debajo={porPedir.length ? `${porPedir.length} ${porPedir.length === 1 ? 'carta' : 'cartas'}` : 'Ya están todas'} izquierda={<Icono nombre="heart" color="#f472b6" />} onPress={() => porPedir.length && setSegura(true)} /><Fila sinRaya titulo="Copiar la lista de lo que me falta" debajo="Para pegarla en un mensaje" izquierda={<Icono nombre="copy" color="medio" />} onPress={copiar} /></>}</>}</Hoja>
      <FiltrosDeCartas abierta={hoja} cerrar={() => setHoja(false)} cartas={cartas} f={f} poner={setF} precios={precios} cuantas={L.length} sinOrden />
    </Seccion>
  )
}
