// Los filtros de un puñado de cartas, en una hoja: los mismos que la web (js/coleccion-filtros.js).
// Solo salen los que esas cartas tienen.
import { useMemo, useState } from 'react'
import { TextInput, View } from 'react-native'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { ORDENES, cumpleFiltros, opcionesDeFiltros, ordenarCartas } from '../../../js/coleccion-filtros.js'
import { rarezaDeCarta } from '../../../js/rarezas-nombres.js'
import { tipoEs } from '../../../js/carta-traducciones.js'
import { normalizeSearch } from '../../../js/texto.js'
import { nombreDeSet } from '../../../js/catalogo-series.js'
import { Boton } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Energia, Rareza } from './Marcas'
import { Texto } from './Texto'
import { Toque } from './Toque'

export const cuantosPuestos = (f) => ['rareza', 'tipo', 'impresion', 'ilustrador', 'precio', 'expansion'].filter((k) => f[k]).length + (f.ver && f.ver !== 'todas' ? 1 : 0)
export function filtrar(cartas, f, tengo, precios) {
  const ctx = { precios: precios || new Map(), tengo: new Set() }
  return ordenarCartas(cartas.filter((c) => (!f.ver || f.ver === 'todas' || (f.ver === 'tengo') === Boolean(tengo(c))) && cumpleFiltros(c, f, ctx)), f.orden || 'numero', ctx)
}
const ICONO_ORDEN = { numero: 'hash', precio: 'coins', rareza: 'gem', nombre: 'alignLeft' }
export function FiltrosDeCartas({ abierta, cerrar, cartas, f, poner, precios, cuantas, conVer = [], sinOrden }) {
  const t = usarTema(); const a = usarAcento(); const [b, setB] = useState(''); const [be, setBe] = useState('')
  const O = useMemo(() => (abierta ? opcionesDeFiltros(cartas, precios) : null), [abierta, cartas, precios])
  const n = useMemo(() => { const r = new Map(), k = new Map(), e = new Map(); for (const c of cartas) { const s = e.get(c.set_id); if (s) s.n++; else if (c.set_id) e.set(c.set_id, { id: c.set_id, n: 1, nombre: nombreDeSet(c.tcg_sets || { id: c.set_id }) || c.set_id, codigo: c.tcg_sets?.tcg_online_code || '' }); const x = rarezaDeCarta(c); r.set(x, (r.get(x) || 0) + 1); if (c.illustrator) k.set(c.illustrator.trim(), (k.get(c.illustrator.trim()) || 0) + 1) } return { r, k, e } }, [cartas])
  if (!O) return <Hoja abierta={false} />
  const pon = (k, v) => poner({ ...f, [k]: f[k] === v ? null : v })
  const pieza = (k, v, dentro, nombre) => { const si = k === 'ver' || k === 'orden' ? (f[k] || (k === 'ver' ? 'todas' : 'numero')) === v : f[k] === v; return <Toque key={v} vibra="toque" accessibilityLabel={nombre} accessibilityState={{ selected: si }} onPress={() => (k === 'ver' || k === 'orden' ? poner({ ...f, [k]: v }) : pon(k, v))} estilo={{ minHeight: 46, paddingHorizontal: 13, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: si ? `${a.color}2e` : t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent' }}>{dentro}</Toque> }
  const txt = (x) => <Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x}</Texto>, cu = (x) => <Texto tipo="nota" color="medio">{x}</Texto>
  const G = ({ titulo, children }) => <View style={{ gap: 10, marginBottom: 20 }}><Texto tipo="fuerte">{titulo}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View></View>
  const q = normalizeSearch(b), IL = [...n.k].filter(([x]) => !q || normalizeSearch(x).includes(q)).sort((x, y) => y[1] - x[1]).slice(0, q ? 20 : 6)
  const qe = normalizeSearch(be), EX = [...n.e.values()].filter((x) => !qe || normalizeSearch(`${x.nombre} ${x.codigo}`).includes(qe)).sort((x, y) => (y.id === f.expansion) - (x.id === f.expansion) || y.n - x.n).slice(0, qe ? 20 : 6)
  const campo = (v, pon2, m) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: 16, backgroundColor: t.caja }}><Icono nombre="search" tamano={18} color="medio" /><TextInput value={v} onChangeText={pon2} placeholder={`Busca entre ${m}`} placeholderTextColor={t.medio} style={{ flex: 1, height: 46, padding: 0, fontSize: 15, fontFamily: LETRA.normal, color: t.texto }} /></View>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Filtros" pie={<View style={{ flexDirection: 'row', gap: 10 }}>{cuantosPuestos(conVer.length ? f : { ...f, ver: null }) > 0 && <Boton suave texto="Quitar todos" onPress={() => poner({ orden: f.orden, ver: f.ver })} estilo={{ flex: 1 }} />}<Boton texto={`Ver ${cuantas} ${cuantas === 1 ? 'carta' : 'cartas'}`} onPress={cerrar} estilo={{ flex: 1.3 }} /></View>}><View style={{ paddingHorizontal: M }}>
    {conVer.length > 0 && <G titulo="Enseñar">{conVer.map(([k, x, m]) => pieza('ver', k, <>{txt(x)}{cu(m)}</>, x))}</G>}
    {!sinOrden && <G titulo="Ordenar">{ORDENES.map((o) => pieza('orden', o.id, <><Icono nombre={ICONO_ORDEN[o.id]} tamano={17} />{txt(o.nombre.replace(', de más a menos', ''))}</>, o.nombre))}</G>}
    {O.tipos.length > 1 && <G titulo="Energía">{O.tipos.map((x) => pieza('tipo', x, <Energia tipo={x} tamano={28} />, tipoEs(x)))}</G>}
    {O.rarezas.length > 1 && <G titulo="Rareza">{O.rarezas.map((x) => pieza('rareza', x, <><Rareza valor={x} />{txt(x)}{cu(n.r.get(x))}</>, x))}</G>}
    {O.impresiones.length > 1 && <G titulo="Versión">{O.impresiones.map((x) => pieza('impresion', x.id, txt(x.nombre), x.nombre))}</G>}
    {O.precios.length > 0 && <G titulo="Precio">{O.precios.map((x) => pieza('precio', x.id, txt(x.nombre), x.nombre))}</G>}
    {n.e.size > 1 && <View style={{ gap: 10, marginBottom: 20 }}><Texto tipo="fuerte">Expansión</Texto>{n.e.size > 6 && campo(be, setBe, n.e.size)}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{EX.map((x) => pieza('expansion', x.id, <>{txt(x.nombre)}{cu(x.n)}</>, x.nombre))}</View></View>}
    {n.k.size > 1 && <View style={{ gap: 10 }}><Texto tipo="fuerte">Ilustrador</Texto>{n.k.size > 6 && campo(b, setB, n.k.size)}<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{IL.map(([x, m]) => pieza('ilustrador', x, <>{txt(x)}{cu(m)}</>, x))}</View></View>}
  </View></Hoja>
}
// El orden, fuera de los filtros (1710): dice el puesto y abre su hoja.
const CORTO = { numero: 'Número', precio: 'Precio', rareza: 'Rareza', nombre: 'Nombre' }
export function OrdenDeCartas({ f, poner, estilo, letra, sin }) {
  const [abierta, setAbierta] = useState(false); const t = usarTema(); const a = usarAcento(); const v = f.orden || 'numero'
  return <><Toque vibra="toque" accessibilityLabel={`Ordenar: ${CORTO[v]}`} onPress={() => setAbierta(true)} estilo={estilo}><Texto tipo="chico" numberOfLines={1} estilo={letra}>{sin && !f.orden ? sin : CORTO[v]}</Texto><Icono nombre="chevronDown" tamano={14} color="medio" /></Toque>
    <Hoja abierta={abierta} alCerrar={() => setAbierta(false)} titulo="Ordenar">{ORDENES.map((o, i) => <Toque key={o.id} vibra="toque" hunde={0.985} accessibilityState={{ selected: v === o.id }} onPress={() => { poner({ ...f, orden: o.id }); setAbierta(false) }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, marginHorizontal: M, borderBottomWidth: i < ORDENES.length - 1 ? 1 : 0, borderColor: t.raya }}><Icono nombre={ICONO_ORDEN[o.id]} tamano={20} color={v === o.id ? a.color : 'medio'} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{o.nombre}</Texto>{v === o.id && <Icono nombre="check" tamano={20} color={a.color} />}</Toque>)}</Hoja></>
}
