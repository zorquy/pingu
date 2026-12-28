// El «+» de una conversación: unas fotos, una foto de ahora, una carta (tuya o del catálogo) o una propuesta de cambio.
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { M, usarTema } from '../base/tema'
import { avisar } from '../base/avisar'
import { usarBusqueda } from '../datos/buscar'
import { usarLineas, valorDeUna } from '../datos/coleccion'
import { elegirFotos } from '../datos/adjuntos'
import { CampoDeBuscar } from './CampoDeBuscar'
import { Carta } from './Carta'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Marcas } from '../tienda/piezas'
import { cartasPorClaves, claveDeLineaEnMercado, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { casaConLoEscrito } from '../../../js/busqueda-pistas.js'

export function MandarAlgo({ abierta, cerrar, conFotos, conCarta, proponer }) {
  const t = usarTema(); const [carta, setCarta] = useState(false)
  const fotos = async (deCamara) => { cerrar(); try { const L = await elegirFotos(deCamara); if (L?.length) conFotos(L) } catch { avisar('No se ha podido abrir', 'error') } }
  const C = [['image', 'Fotos', () => fotos(false), '#4a7dd6'], ['camera', 'Hacer una', () => fotos(true), '#34b67f'], ['cards', 'Una carta', () => { cerrar(); setTimeout(() => setCarta(true), 240) }, '#e4b44a'], ['arrowLeftRight', 'Un cambio', () => { cerrar(); proponer() }, '#9d7bf5']]
  return <>
    <Hoja abierta={abierta} alCerrar={cerrar}><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingVertical: 8 }}>{C.map(([i, x, f, c]) => <Toque key={x} vibra="toque" onPress={f} accessibilityLabel={x} estilo={{ flex: 1, alignItems: 'center', gap: 9, paddingVertical: 8 }}><View style={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: c }}><Icono nombre={i} tamano={26} color="#fff" /></View><Texto tipo="nota" color="medio" numberOfLines={1}>{x}</Texto></Toque>)}</View></Hoja>
    <ElegirCarta abierta={carta} cerrar={() => setCarta(false)} elegir={(x) => { setCarta(false); conCarta(x) }} />
  </>
}
function ElegirCarta({ abierta, cerrar, elegir }) {
  const t = usarTema(); const [b, setB] = useState(''); const { data: lineas } = usarLineas(); const n = b.trim().toLowerCase()
  const mias = useQuery({ queryKey: ['mandar-mias', lineas?.length], enabled: abierta && lineas?.length > 0, queryFn: async () => { const [C, P] = await Promise.all([cartasPorClaves(lineas), preciosGuardados(lineas.map((l) => l.card_id))]); return lineas.map((l) => ({ l, carta: C.get(claveDeLineaEnMercado(l)), precio: valorDeUna(l, P) })).filter((x) => x.carta) } }).data
  const L = useMemo(() => (mias || []).filter((x) => casaConLoEscrito(x.carta, n)).slice(0, 30), [mias, n]); const q = usarBusqueda(b, 'WEST', 15)
  const una = (carta, l, precio) => elegir({ tipo: 'carta', de: l ? 'coleccion' : 'catalogo', card_id: carta.id, market: carta.market || 'WEST', product_id: null, nombre: nombreDeCarta(carta).slice(0, 120), idioma: l?.idioma || null, estado: l?.estado || null, variante: l?.variante || null, precio: precio || null })
  const Una = ({ carta, l, precio }) => <Toque hunde={0.985} vibra="toque" onPress={() => una(carta, l, precio)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, minHeight: 74, borderBottomWidth: 1, borderColor: t.raya }}><Carta carta={carta} ancho={42} /><View style={{ flex: 1, gap: 4 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeCarta(carta)}</Texto>{l ? <Marcas x={l} /> : <Texto tipo="nota" color="medio">{carta.tcg_sets?.name} · {carta.local_id}</Texto>}</View></Toque>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿Qué carta?"><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca una carta" />{L.map((x) => <Una key={x.l.id} {...x} />)}{n.length > 1 && (q.data || []).map((c) => <Una key={`c${c.id}`} carta={c} />)}{!L.length && n.length < 2 && <Texto color="medio" centro estilo={{ padding: 26 }}>Escribe su nombre y te la buscamos.</Texto>}</Hoja>
}
