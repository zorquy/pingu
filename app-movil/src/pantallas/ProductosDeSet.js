// Lo sellado de una expansión (1719): sobres, cajas y ETB, con su foto y su precio. Al tocar, la ficha del producto.
import { useLayoutEffect, useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { M, Seccion, usarTema } from '../base/tema'
import { fondoDeFoto } from '../piezas/FotoProducto'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { FilaDeFiltros } from '../piezas/Desplegable'
import { E } from '../piezas/dinero'
import { usarProductosDeSet, usarSellado } from '../datos/sellado'
import { nombreSet, usarSets } from '../datos/coleccion'
import { nombreCortoDeSet } from '../../../js/catalogo-series.js'
import { TIPOS, nombreDeTipo, precioDeProducto, tipoDeProducto } from '../../../js/productos.js'

const tipoDe = (p) => p.tipo || tipoDeProducto(p.name)
export default function ProductosDeSet({ route, navigation }) {
  const { id, market = 'WEST' } = route.params; const t = usarTema(); const { width } = useWindowDimensions(); const w = (width - 2 * M - 12) / 2
  const set = usarSets(market).sets.find((s) => s.id === id) || route.params.set
  const q = usarProductosDeSet(set); const [tipo, setTipo] = useState('')
  const mios = new Map(); for (const x of usarSellado().data || []) mios.set(x.product_id, (mios.get(x.product_id) || 0) + x.cantidad)
  useLayoutEffect(() => navigation.setOptions({ title: set ? nombreCortoDeSet(set) : '' }), [set])
  // Lo gordo primero: la caja y la ETB antes que un sobre suelto, que es como se buscan.
  const T = useMemo(() => (q.data || []).map((p) => ({ p, tipo: tipoDe(p), precio: precioDeProducto(p)?.valor || 0 })).sort((a, b) => b.precio - a.precio), [q.data])
  const tipos = TIPOS.map((x) => x.id).concat('otro').filter((x) => T.some((y) => y.tipo === x)); const L = tipo ? T.filter((x) => x.tipo === tipo) : T
  return <Seccion value="Colección"><FlashList data={L} numColumns={2} keyExtractor={(x) => String(x.p.id)} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={tipos.length > 1 ? <FilaDeFiltros><Ficha texto="Todo" n={T.length} puesta={!tipo} onPress={() => setTipo('')} />{tipos.map((x) => <Ficha key={x} texto={nombreDeTipo(x)} puesta={tipo === x} onPress={() => setTipo(tipo === x ? '' : x)} />)}</FilaDeFiltros> : null}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={4} alto={170} /> : <Vacio icono="package" titulo="Aún no hay productos" texto="Cuando tengamos los de esta expansión, saldrán aquí." />}
    renderItem={({ item: { p, precio }, index }) => <View style={{ width: w, marginLeft: index % 2 ? 6 : M, marginBottom: 18 }}><Toque onPress={() => navigation.navigate('Producto', { producto: p })} accessibilityLabel={`${p.name}${precio ? `, ${E(precio)}` : ''}`} estilo={{ gap: 7 }}><View style={{ height: w, borderRadius: 22, padding: 14, backgroundColor: fondoDeFoto(t) }}>{!!(p.image_tcggo || p.image) && <Image source={p.image_tcggo || p.image} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory-disk" recyclingKey={String(p.id)} />}{mios.get(p.id) > 0 && <View style={{ position: 'absolute', right: 8, top: 8, minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b7a56' }}><Texto tipo="fuerte" color="#fff">{mios.get(p.id)}</Texto></View>}</View><Texto tipo="chico" numberOfLines={2}>{p.name}</Texto><Texto tipo="fuerte" color={precio ? 'texto' : 'medio'}>{precio ? E(precio) : 'Sin precio'}</Texto></Toque></View>} /></Seccion>
}
