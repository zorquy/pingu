// LO QUE SE HACE CON UNA CARTA, a la vista: que te avise de su precio, a un álbum, TCGplayer, lo que hace (sus
// ataques) y qué tiendas la venden. Está en la web y en la app faltaba (1679). A Cardmarket se va tocando la
// bandera del idioma, como en la web: no lleva botón aparte (PINGU).
import { useState } from 'react'
import { Linking, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { avisar } from '../base/avisar'
import { lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { M, usarTema } from '../base/tema'
import { usarAlbumes } from '../pantallas/Album'
import { Avatar, Boton, Fila, Silueta, Tramo, nombreDe } from './base'
import { Bandera } from './Bandera'
import { CampoDePrecio, Chapa, E, Segmento } from './dinero'
import { Energia } from './Marcas'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { meterEnAlbum } from '../datos/meterEnAlbum'
import { enlaceCardmarket, enlaceTcgplayer, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { cameosDeCarta, precioDeLinea } from '../../../js/mi-coleccion/datos.js'
import { especiePorDex } from '../../../js/pokedex-especies.js'
import { Deslizable } from './Deslizable'
import { Pokemon } from './Pokemon'
import { faseEs, tipoEs } from '../../../js/carta-traducciones.js'

export const abrirFuera = (u) => Linking.openURL(u).catch(() => avisar('No se ha podido abrir', 'error'))
export function Baldosa({ icono, dibujo, texto, onPress, fondo, color, puesta }) {
  const t = usarTema()
  return <Toque vibra="toque" accessibilityLabel={texto} accessibilityState={{ selected: Boolean(puesta) }} onPress={onPress} estilo={{ flex: 1, height: 74, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: fondo || t.caja }}>{dibujo || <Icono nombre={icono} tamano={23} color={color || (puesta ? 'ambar' : 'texto')} />}<Texto tipo="nota" color={color || 'texto'} numberOfLines={1} maxFontSizeMultiplier={1.15} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{texto}</Texto></Toque>
}

// El precio en cada idioma. Tocar una bandera abre Cardmarket con ese idioma puesto: [idioma, precio, enlace].
export function PreciosPorIdioma({ L, puesta }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 10, paddingTop: 12 }}>{L.map(([l, v, u]) => <Toque key={l} vibra="toque" accessibilityRole="link" accessibilityLabel={`${idiomaDe(l).nombre}: ${v ? E(v) : 'sin precio'}. Ver en Cardmarket`} onPress={() => u && abrirFuera(u)} estilo={{ flex: 1, minWidth: 54, paddingTop: 10, paddingBottom: 9, borderRadius: 16, alignItems: 'center', gap: 5, backgroundColor: t.cajaAlta }}><Bandera idioma={l} ancho={26} /><Texto tipo="nota" color={v ? (l === puesta ? 'ambar' : 'texto') : 'tenue'} numberOfLines={1} adjustsFontSizeToFit estilo={{ fontFamily: 'Inter_600SemiBold', fontSize: 11.5 }}>{v ? E(v) : '—'}</Texto><View style={{ position: 'absolute', right: 5, top: 5, opacity: 0.55 }}><Icono nombre="externalLink" tamano={10} color="medio" /></View></Toque>)}</View>
}
// Su página de Cardmarket, ya filtrada por el idioma.
export function enCardmarket(carta, precios, idioma) {
  const p = precios ? precioDeLinea({ card_id: carta.id, idioma, variante: carta.__variante || 'normal' }, precios, new Map()) : null
  return enlaceCardmarket({ idProduct: p?.idProduct, url: p?.url, dudoso: p?.dudoso, idioma, nombre: [carta.name_en || carta.name, carta.local_id].filter(Boolean).join(' ') })
}
export function DeLaCarta({ carta, market, idioma, valor }) {
  const nav = useNavigation(); const yo = usarYo(); const [aviso, setAviso] = useState(false); const [album, setAlbum] = useState(false)
  const tp = enlaceTcgplayer(carta.tp_id_product_propio)
  const avisos = useQuery({ queryKey: ['avisos-precio', yo, carta.id], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_price_alerts').select('id,tipo,umbral,idioma,activo,precio_disparo').eq('card_id', carta.id).order('created_at', { ascending: false })) || [] })
  const con = (fn) => () => (yo ? fn() : nav.navigate('Entrar')); const activos = (avisos.data || []).filter((x) => x.activo).length
  return <>
    <View style={{ flexDirection: 'row', gap: 8, marginHorizontal: M, marginTop: 10 }}>
      <Baldosa texto={activos ? (activos > 1 ? `${activos} avisos` : 'Avisado') : 'Avísame'} icono="bell" puesta={activos > 0} onPress={con(() => setAviso(true))} />
      <Baldosa texto="A un álbum" icono="layers" onPress={con(() => setAlbum(true))} />
      {tp && <Baldosa texto="TCGplayer" icono="externalLink" onPress={() => abrirFuera(tp)} />}
    </View>
    <AvisoDePrecio abierta={aviso} cerrar={() => setAviso(false)} carta={carta} market={market} idioma={idioma} valor={valor} avisos={avisos.data || []} />
    <AlAlbum abierta={album} cerrar={() => setAlbum(false)} carta={carta} />
  </>
}

function AvisoDePrecio({ abierta, cerrar, carta, market, idioma, valor, avisos }) {
  const yo = usarYo(); const qc = useQueryClient(); const t = usarTema(); const [tipo, setTipo] = useState('baja'); const [n, setN] = useState(null)
  const k = ['avisos-precio', yo, carta.id]; const propuesto = valor ? Math.floor(valor * (tipo === 'baja' ? 0.9 : 1.1) * 100) / 100 : null; const umbral = n ?? propuesto
  const guardar = async () => { if (!(umbral > 0)) return avisar('Pon un precio', 'error'); cerrar(); const r = await supabase.from('user_price_alerts').insert({ user_id: yo, card_id: carta.id, market: market || 'WEST', idioma, tipo, umbral }); qc.invalidateQueries({ queryKey: k }); setN(null); if (r.error) avisar('No se ha podido guardar', 'error'); else avisar(`Te avisamos si ${tipo === 'baja' ? 'baja de' : 'sube de'} ${E(umbral)}`) }
  const quitar = async (id) => { qc.setQueryData(k, (L) => (L || []).filter((x) => x.id !== id)); const r = await supabase.from('user_price_alerts').delete().eq('id', id); if (r.error) { avisar('No se ha podido quitar', 'error'); qc.invalidateQueries({ queryKey: k }) } }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Avísame del precio" pie={<Boton ancho icono="bell" texto={umbral > 0 ? `Si ${tipo === 'baja' ? 'baja de' : 'sube de'} ${E(umbral)}` : 'Pon un precio'} desactivado={!(umbral > 0)} onPress={guardar} />}>
    <Segmento opciones={[['baja', 'Si baja de'], ['sube', 'Si sube de']]} elegida={tipo} alElegir={(x) => { setTipo(x); setN(null) }} estilo={{ marginHorizontal: M }} />
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 20 }}><CampoDePrecio grande key={tipo} nombre="El precio" valor={umbral} alCambiar={setN} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Bandera idioma={idioma} ancho={22} /><Texto tipo="chico" color="medio">{valor ? `Ahora está a ${E(valor)}` : 'Ahora no tiene precio'}</Texto></View></View>
    {avisos.map((x) => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, minHeight: 54, borderTopWidth: 1, borderColor: t.raya, opacity: x.activo ? 1 : 0.6 }}><Bandera idioma={x.idioma} ancho={24} /><Texto estilo={{ flex: 1 }}>{x.tipo === 'baja' ? 'Si baja de' : 'Si sube de'} {E(x.umbral)}{x.activo ? '' : ` · ya saltó${x.precio_disparo ? ` a ${E(x.precio_disparo)}` : ''}`}</Texto><Toque accessibilityLabel="Quitar este aviso" onPress={() => quitar(x.id)} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="trash" tamano={19} color="medio" /></Toque></View>)}
  </Hoja>
}

function AlAlbum({ abierta, cerrar, carta }) {
  const { data } = usarAlbumes(); const qc = useQueryClient()
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿A cuál?">{(data || []).map((x) => <Fila key={x.id} titulo={x.nombre} izquierda={<View style={{ width: 34, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1e5175' }}><Icono nombre="layers" tamano={18} color="#fff" /></View>} onPress={() => { cerrar(); meterEnAlbum(x, carta, qc) }} />)}{data && !data.length && <Texto color="medio" centro estilo={{ padding: 24 }}>Aún no tienes ninguno. Créalo en Cartas, Álbumes.</Texto>}</Hoja>
}

// Lo que hace la carta. Plegado: quien colecciona no lo necesita, y quien juega lo tiene a un toque.
const Coste = ({ L }) => <View style={{ flexDirection: 'row', gap: 3 }}>{(L || []).map((x, i) => <Energia key={i} tipo={x} tamano={20} />)}</View>
export function LoQueHace({ carta, market }) {
  const t = usarTema(); const [abierto, setAbierto] = useState(false)
  const q = useQuery({ queryKey: ['lo-que-hace', carta.id, market], enabled: abierto, staleTime: 864e5, queryFn: async () => lanzar(await supabase.from('tcg_cards').select('hp,stage,evolve_from,retreat,attacks,abilities,weaknesses,resistances,description,regulation_mark,category,trainer_type').eq('id', carta.id).eq('market', market).maybeSingle()) })
  const d = q.data, linea = { borderTopWidth: 1, borderColor: t.raya, paddingHorizontal: 16, paddingVertical: 14, gap: 6 }
  const nada = d && !d.attacks?.length && !d.abilities?.length && !d.description
  return <View style={{ marginHorizontal: M, marginTop: 10, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
    <Toque hunde={0.985} vibra="toque" accessibilityState={{ expanded: abierto }} onPress={() => setAbierto(!abierto)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, height: 60 }}><Icono nombre="zap" tamano={22} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Lo que hace</Texto><View style={{ transform: [{ rotate: abierto ? '180deg' : '0deg' }] }}><Icono nombre="chevronDown" tamano={18} color="tenue" /></View></Toque>
    {abierto && (q.isPending ? <View style={{ padding: 16 }}><Silueta alto={90} /></View> : <>
      {(d?.hp || d?.stage || d?.regulation_mark) && <View style={{ ...linea, flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{d.hp ? <Texto tipo="fuerte">{d.hp} PS</Texto> : null}{d.stage ? <Texto color="medio">{faseEs(d.stage)}{d.evolve_from ? ` · de ${d.evolve_from}` : ''}</Texto> : null}{d.regulation_mark ? <Texto color="medio">Marca {d.regulation_mark}</Texto> : null}</View>}
      {(d?.abilities || []).map((x, i) => <View key={`h${i}`} style={linea}><Texto tipo="fuerte" color="#f16da4">{x.name}</Texto>{!!x.effect && <Texto tipo="chico">{x.effect}</Texto>}</View>)}
      {(d?.attacks || []).map((x, i) => <View key={`a${i}`} style={linea}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Coste L={x.cost} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{x.name}</Texto>{!!x.damage && <Texto tipo="titulo">{x.damage}</Texto>}</View>{!!x.effect && <Texto tipo="chico" color="medio">{x.effect}</Texto>}</View>)}
      {!!d?.description && <View style={linea}><Texto tipo="chico">{d.description}</Texto></View>}
      {(d?.weaknesses?.length || d?.resistances?.length || d?.retreat > 0) ? <View style={{ ...linea, flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>{[['Debilidad', d.weaknesses], ['Resistencia', d.resistances]].filter(([, L]) => L?.length).map(([n, L]) => <View key={n} style={{ gap: 5 }}><Texto tipo="nota" color="medio">{n}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{L.map((x, i) => <Energia key={i} tipo={x.type} tamano={20} />)}<Texto tipo="chico">{L[0].value}</Texto></View></View>)}{d.retreat > 0 && <View style={{ gap: 5 }}><Texto tipo="nota" color="medio">Retirada</Texto><Coste L={Array(d.retreat).fill('Colorless')} /></View>}</View> : null}
      {nada && <View style={linea}><Texto color="medio">Aún no tenemos el texto de esta carta.</Texto></View>}
    </>)}
  </View>
}

// Las tiendas de PokeDoc que la tienen a la venta ahora.
// Quién más sale en la ilustración (1760). Tocarlo lleva a todas las cartas en las que sale ese Pokémon.
export function TambienSalen({ carta, market }) {
  const nav = useNavigation(); const t = usarTema()
  const q = useQuery({ queryKey: ['cameos', carta.id, market], staleTime: 864e5, queryFn: () => cameosDeCarta(carta.id, market) })
  const L = (q.data || []).filter((x) => especiePorDex(x.dex))
  if (!L.length) return null
  return <><Tramo titulo="También salen" /><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{L.map(({ dex, leve }) => <Toque key={dex} accessibilityLabel={`${especiePorDex(dex)}${leve ? ', como dibujo, muñeco o solo en parte' : ''}. Ver sus cameos`} onPress={() => nav.navigate('Especie', { dex, market, cameos: true })} estilo={{ width: 96, height: 112, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6, backgroundColor: t.caja }}>
    <View style={{ opacity: leve ? 0.55 : 1 }}><Pokemon dex={dex} tamano={66} /></View><Texto tipo="nota" color={leve ? 'medio' : 'texto'} numberOfLines={1}>{especiePorDex(dex)}</Texto></Toque>)}</Deslizable></>
}
export function EnTiendas({ carta }) {
  const nav = useNavigation(); const q = useQuery({ queryKey: ['en-tiendas', carta.id], staleTime: 60_000, retry: false, queryFn: async () => { const r = await supabase.rpc('tiendas_con_la_carta', { p_card_id: carta.id, p_limite: 24 }); return r.error ? [] : r.data || [] } })
  if (!q.data?.length) return null
  return <><Tramo titulo="En las tiendas" />{q.data.slice(0, 6).map((x) => <Fila key={x.stock_id} izquierda={<Avatar perfil={{ ...x, id: x.tienda_id }} tamano={44} />} titulo={nombreDe(x)} debajo={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Bandera idioma={x.idioma} ancho={20} /><Chapa estado={x.estado} gradeo={x.gradeo} />{!!x.ciudad && <Texto tipo="nota" color="medio" numberOfLines={1}>{x.ciudad}</Texto>}</View>} derecha={<Texto tipo="titulo">{x.precio == null ? 'Pregunta' : E(x.precio)}</Texto>} onPress={() => nav.navigate('Tienda', { id: x.tienda_id, username: x.username, perfil: { ...x, id: x.tienda_id } })} />)}</>
}
