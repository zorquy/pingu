// METER CARTAS EN EL STOCK, o sacar las de un lote: el mismo sitio de elegir que al comprar. Al
// acabar, de un lote van a «Por poner»; las demás entran con SU precio: sale el del mercado y encima se escribe el tuyo,
// línea a línea (1731: solo se podía elegir un tanto por ciento, y un producto sin precio de mercado no salía a la venta).
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HAY_LECTOR } from '../../modules/lector'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Hoja } from '../piezas/Hoja'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Ficha } from '../piezas/base'
import { Deslizable } from '../piezas/Deslizable'
import { precioSugerido } from '../../../js/tiendas-puro.js'
import { mensajeDe, releer } from './datos'
import { meterEn } from './albumes-datos'
import { guardar, leerDe, paraLaBase, recordarIdiomaSellado, usarLineasDeCompra, valeDe } from './lineas'
import { Elegir } from './Mostrador'
import { Bola, CampoDePrecio, Dibujo, E, Grande, IdiomaDeSellado, Marcas, nombreDeLinea } from './piezas'

export default function EntrarStock({ route, navigation }) {
  const lote = route.params?.lote; const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const C = usarLineasDeCompra(100); const [entrada, setEntrada] = useState(() => (HAY_LECTOR && !route.params?.sellado ? leerDe('pd-mostrador-entrada', ['buscar', 'camara'], 'buscar') : 'buscar')); const [como, setComo] = useState(false); const [pct, setPct] = useState(() => Number(leerDe('pd-tienda-meter-pct', ['0', '-5', '10', '20'], '0'))); const [va, setVa] = useState(false)
  // Desde una expansión, con las que se han marcado ya puestas.
  useEffect(() => { (route.params?.cartas || []).forEach((carta, i) => C.meter({ carta, idioma: route.params.idiomas?.[i] })) }, [])
  // Las que faltaban al leer una página de un álbum: al entrar, cada una a su hueco (1746).
  const enAlbum = route.params?.enAlbum
  const alAlbum = async (N) => { const S = [...enAlbum.sitios], ids = [], p = []; for (const n of N) { const k = S.findIndex((y) => y.card_id === n.card_id && y.market === (n.market || 'WEST')); if (k >= 0) { ids.push(n.id); p.push(S.splice(k, 1)[0].posicion) } } if (ids.length) await meterEn(enAlbum.id, ids, { posiciones: p }).catch((e) => avisar(mensajeDe(e, 'Están en tu stock, pero no en el álbum'), 'error')) }
  const poner = (x) => { setEntrada(x); guardar('pd-mostrador-entrada', x) }
  const desglosar = async () => { setVa(true); try { const r = await supabase.rpc('tienda_lote_desglosar', { p_lote: lote.id, p_lineas: paraLaBase(C.L, 100) }); if (r.error) throw r.error; releer(); vibrar('bien'); avisar('Lote desglosado: están en Por poner'); navigation.goBack() } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se ha podido desglosar'), 'error'); setVa(false) } }
  // Lo escrito a mano manda; si no, el del mercado con el tanto por ciento elegido.
  const precioDe = (l) => (l.precio != null ? l.precio : valeDe(l) != null ? precioSugerido(valeDe(l), pct, 'centimo') : null)
  const con = C.L.filter((l) => precioDe(l) != null).length, suma = C.L.reduce((a, l) => a + (precioDe(l) || 0) * l.unidades, 0)
  const meter = async (conPrecio) => {
    setComo(false); setVa(true)
    const F = C.L.map((l) => { const v = valeDe(l), precio = conPrecio ? precioDe(l) : null; return { tienda_id: yo, market: l.market, ...(l.carta ? { card_id: l.carta.id, idioma: l.idioma, estado: l.gradeo ? 'NM' : l.estado, variante: l.variante, gradeo: l.gradeo || null } : { product_id: Number(l.product_id), idioma: l.idioma, estado: 'sellado', variante: 'normal', gradeo: null }), unidades: l.unidades, coste: l.coste ?? null, precio, valorado: v, por_poner: precio == null, visible: precio != null } })
    try { const r = await supabase.from('tienda_stock').insert(F).select('id, card_id, market'); if (r.error) throw r.error; if (enAlbum) await alAlbum(r.data); releer(); vibrar('bien'); const sin = F.filter((x) => x.por_poner).length; avisar(`${F.length === 1 ? 'Dentro' : `${F.length} dentro`}${sin ? `. ${sin === 1 ? 'Una espera' : `${sin} esperan`} precio en Por poner` : ''}`); navigation.goBack() } catch (e) { vibrar('mal'); avisar(mensajeDe(e), 'error'); setVa(false) }
  }
  const camara = entrada === 'camara'
  return <Seccion value="Tienda"><View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: camara ? 0 : s.top }}>
    <Elegir que="comprar" sellado={route.params?.sellado} C={C} pct={100} sinPagar conCoste={!lote} entrada={entrada} ponerEntrada={poner} listo={() => (lote ? desglosar() : setComo(true))} textoListo={va ? 'Guardando…' : lote ? 'Terminar' : 'Meterlas'} iconoListo="check" />
    <View style={{ position: 'absolute', left: 12, right: 12, top: s.top + 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Bola icono="x" nombre="Cerrar" fondo={camara ? 'rgba(0,0,0,.5)' : t.caja} color={camara ? '#fff' : t.texto} onPress={navigation.goBack} /><Texto tipo="titulo" numberOfLines={1} color={camara ? '#fff' : 'texto'} estilo={{ flex: 1 }}>{lote ? `Lote de ${E(lote.coste)}${lote.cartas ? ` · ${C.L.reduce((a, l) => a + l.unidades, 0)} de ${lote.cartas}` : ''}` : 'Meter en el stock'}</Texto></View>
    <Hoja abierta={como} alCerrar={() => setComo(false)} titulo={C.L.length === 1 ? '¿A qué precio la vendes?' : '¿A qué precio las vendes?'} pie={<View style={{ gap: 4 }}><Grande texto={con ? `A la venta · ${E(suma)}` : 'Escribe un precio'} icono="tag" desactivado={!con} onPress={() => meter(true)} /><Toque vibra="toque" onPress={() => meter(false)} estilo={{ height: 46, alignItems: 'center', justifyContent: 'center' }}><Texto tipo="fuerte" color="medio">Sin precio: ya lo pondré</Texto></Toque></View>}>
      <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M, paddingBottom: 6 }}>{[[0, 'Como el mercado'], [-5, '−5 %'], [10, '+10 %'], [20, '+20 %']].map(([k, x]) => <Ficha key={k} texto={x} puesta={pct === k} onPress={() => { setPct(k); guardar('pd-tienda-meter-pct', k) }} />)}</Deslizable>
      {C.L.map((l) => { const p = precioDe(l); return <View key={l.clave} style={{ paddingVertical: 9, marginHorizontal: M, gap: 10, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Dibujo x={l} ancho={42} /><View style={{ flex: 1, gap: 5 }}><Texto tipo="fuerte" numberOfLines={2}>{nombreDeLinea(l)}{l.unidades > 1 ? ` × ${l.unidades}` : ''}</Texto><Marcas x={l} /></View><View style={{ minWidth: 104, height: 50, borderRadius: 18, justifyContent: 'center', paddingHorizontal: 10, backgroundColor: t.caja, borderWidth: 1.5, borderColor: p == null ? t.ambar || '#e4b44a' : 'transparent' }}><CampoDePrecio valor={p} pista="¿?" nombre={`Precio de ${nombreDeLinea(l)}`} alCambiar={(x) => C.cambiar(l.clave, { precio: x })} /></View></View>{l.producto && C.L.length < 4 && <View style={{ marginHorizontal: -M }}><IdiomaDeSellado producto={l.producto} idioma={l.idioma} poner={(i) => { recordarIdiomaSellado(i); C.cambiar(l.clave, { idioma: i }) }} /></View>}</View> })}
      {con > 0 && con < C.L.length && <Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M, paddingTop: 12 }}>{C.L.length - con === 1 ? 'La que no tiene precio espera' : 'Las que no tienen precio esperan'} en Por poner.</Texto>}
    </Hoja>
  </View></Seccion>
}
