// UNA COPIA TUYA: idioma, si está suelta o gradeada, versión, cuántas, lo que pagaste, lo que vale para ti
// y una nota. Lo mismo que en la web, tocando. Vale para añadir y para editar.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { LETRA, M, usarTema } from '../base/tema'
import { Bandera } from './Bandera'
import { usarIdiomas } from '../datos/idiomas'
import { CampoDePrecio, Chapa, E, Segmento } from './dinero'
import { Deslizable } from './Deslizable'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Boton, Ficha } from './base'
import { avisar } from '../base/avisar'
import { usarCambiarLinea, usarPrecioDeCarta, usarSepararLinea, valorDeUna } from '../datos/coleccion'
import { ESTADOS, ESTADO_POR_DEFECTO, estadoDe, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeVariante } from '../../../js/mi-coleccion/variantes.js'
import { usarVersiones } from '../datos/versiones'
import { CASAS, OTRA, escribirGradeo, leerGradeo, notasDeCasa } from '../../../js/mi-coleccion/gradeo.js'

const Paso = ({ icono, nombre, onPress, apagado }) => <Toque accessibilityLabel={nombre} vibra="toque" hunde={0.85} disabled={apagado} onPress={onPress} estilo={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center', opacity: apagado ? 0.35 : 1 }}><Icono nombre={icono} tamano={19} color="medio" /></Toque>
export function Cuantas({ nombre, n, min = 0, max = 999, poner, icono }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, minHeight: 58 }}><Icono nombre={icono} tamano={21} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{nombre}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, backgroundColor: t.caja }}><Paso icono="minus" nombre={`${nombre}: una menos`} apagado={n <= min} onPress={() => poner(Math.max(min, n - 1))} /><Texto tipo="titulo" estilo={{ minWidth: 32, textAlign: 'center' }}>{n}</Texto><Paso icono="plus" nombre={`${nombre}: una más`} apagado={n >= max} onPress={() => poner(Math.min(max, n + 1))} /></View></View>
}
const Grupo = ({ titulo, children }) => <View style={{ gap: 10, marginBottom: 20 }}>{!!titulo && <Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>{titulo}</Texto>}<Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{children}</Deslizable></View>
const Elegible = ({ si, onPress, nombre, children, ancho }) => { const t = usarTema(); return <Toque vibra="toque" accessibilityLabel={nombre} accessibilityState={{ selected: si }} onPress={onPress} estilo={{ minWidth: ancho || 58, height: 52, paddingHorizontal: ancho ? 0 : 14, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja, borderWidth: 2, borderColor: si ? '#e4b44a' : 'transparent' }}>{children}</Toque> }

// `v.gradeo` es el texto de siempre («PSA 9»); aquí se elige en dos toques: la casa y la nota.
function Gradeo({ v, poner }) {
  const t = usarTema(); const { casa, nota, libre } = leerGradeo(v.gradeo); const [elegida, setElegida] = useState(casa || 'PSA')
  useEffect(() => { if (casa) setElegida(casa) }, [casa])
  return <>
    <Grupo titulo="¿Quién la ha gradeado?">{[...CASAS.map((c) => c.id), OTRA].map((c) => <Elegible key={c} nombre={c === OTRA ? 'Otra casa' : c} si={elegida === c} onPress={() => { setElegida(c); poner({ gradeo: c === OTRA ? '' : escribirGradeo(c, notasDeCasa(c).includes(nota) ? nota : notasDeCasa(c)[c === 'BGS' || c === 'CGC' ? 1 : 0]) }) }}>{c === OTRA ? <Texto tipo="fuerte">Otra</Texto> : <Chapa gradeo={c} />}</Elegible>)}</Grupo>
    {elegida === OTRA ? <TextInput value={libre || v.gradeo || ''} onChangeText={(x) => poner({ gradeo: x.slice(0, 20) })} autoFocus placeholder="La casa y la nota: «AGS 9»" placeholderTextColor={t.medio} style={{ marginHorizontal: M, marginBottom: 20, height: 52, borderRadius: 17, paddingHorizontal: 18, backgroundColor: t.caja, color: t.texto, fontFamily: LETRA.normal, fontSize: 16 }} />
      : <Grupo titulo="La nota">{notasDeCasa(elegida).map((n) => <Elegible key={n} nombre={`Nota ${n}`} si={nota === n && casa === elegida} onPress={() => poner({ gradeo: escribirGradeo(elegida, n) })}><Texto tipo="titulo">{n}</Texto></Elegible>)}</Grupo>}
  </>
}

// `corta` es la hoja de añadir, que ya ha preguntado la versión arriba.
// `varias`: la de elegir varias (1722), que solo dice idioma, estado y cuántas de cada una.
export function Copia({ v, poner, carta, cartas, sinCantidad: sinEllas, vale, corta, varias }) {
  const sinCantidad = sinEllas || varias
  const t = usarTema(); const idiomas = usarIdiomas(cartas || carta || { market: v.market }, v.idioma).L; const suyas = usarVersiones(carta, !corta).de(v.idioma), puesta = v.variante || 'normal', versiones = suyas.some((x) => x.id === puesta) ? suyas : [...suyas, { id: puesta, nombre: nombreDeVariante(puesta) }]; const gradeada = v.gradeo != null; const [masDatos, setMasDatos] = useState(!corta); const conNota = masDatos || Boolean(v.notas)
  return (
    <View>
      <Grupo titulo="Idioma">{idiomas.map((i) => <Elegible key={i} ancho={58} nombre={idiomaDe(i)?.nombre} si={v.idioma === i} onPress={() => poner({ idioma: i })}><Bandera idioma={i} ancho={32} /></Elegible>)}</Grupo>
      {!varias && <Segmento opciones={[['no', 'Suelta'], ['si', 'Gradeada']]} elegida={gradeada ? 'si' : 'no'} alElegir={(x) => poner(x === 'si' ? { gradeo: v.gradeo || 'PSA 10' } : { gradeo: null })} estilo={{ marginHorizontal: M, marginBottom: 16 }} />}
      {gradeada ? <Gradeo v={v} poner={poner} /> : <Grupo titulo={`Estado · ${estadoDe(v.estado)?.que || estadoDe(v.estado)?.nombre || ''}`}>{ESTADOS.map((e) => <Elegible key={e.id} ancho={58} nombre={e.nombre} si={v.estado === e.id} onPress={() => poner({ estado: e.id })}><Chapa estado={e.id} /></Elegible>)}</Grupo>}
      {!corta && versiones.length > 1 && <Grupo titulo="Versión">{versiones.map((x) => <Ficha key={x.id} texto={x.nombre} puesta={puesta === x.id} onPress={() => poner({ variante: x.id })} />)}</Grupo>}
      {varias && <Cuantas nombre="De cada una" icono="cards" n={v.cantidad || 1} min={1} max={99} poner={(n) => poner({ cantidad: n })} />}
      {!sinCantidad && <Cuantas nombre="Tienes" icono="cards" n={v.cantidad || 1} min={1} poner={(n) => poner({ cantidad: n, cambio: Math.min(v.cambio || 0, n) })} />}
      {!sinCantidad && <Cuantas nombre="Das para cambiar" icono="arrowLeftRight" n={v.cambio || 0} max={v.cantidad || 1} poner={(n) => poner({ cambio: n })} />}
      {!sinCantidad && !masDatos && <Toque vibra="toque" onPress={() => setMasDatos(true)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: M }}><Icono nombre="edit" tamano={20} color="medio" /><Texto color="medio">Lo que pagaste, tu valor o una nota</Texto></Toque>}
      {!sinCantidad && masDatos && <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, marginTop: 10 }}>
        {[['Pagaste', 'precio_compra', '—'], ['Vale para ti', 'valor_manual', vale ? E(vale).replace(/\s*€/, '') : '—']].map(([n, k, pista]) => <View key={k} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 22, backgroundColor: t.caja }}><Texto tipo="nota" color="medio">{n}</Texto><CampoDePrecio nombre={n} valor={v[k] == null ? null : Number(v[k])} pista={pista} alCambiar={(x) => poner({ [k]: x })} /></View>)}
      </View>}
      {!sinCantidad && masDatos && !!vale && <Texto tipo="nota" color="medio" centro estilo={{ marginTop: 8 }}>{v.valor_manual > 0 ? `Contamos ${E(v.valor_manual)} en vez de los ${E(vale)} del mercado` : 'Sin tu valor, contamos el del mercado'}</Texto>}
      {!sinCantidad && conNota && <TextInput value={v.notas || ''} onChangeText={(x) => poner({ notas: x })} maxLength={280} multiline placeholder="Una nota: dónde la conseguiste, un detalle…" placeholderTextColor={t.medio} style={{ marginHorizontal: M, marginTop: 12, minHeight: 74, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 14, textAlignVertical: 'top', backgroundColor: t.caja, color: t.texto, fontFamily: LETRA.normal, fontSize: 16, lineHeight: 22 }} />}
    </View>
  )
}
// Lo que se guarda, limpio: un gradeo a medias o un cero no valen.
export const deCopia = (v) => ({ idioma: v.idioma, estado: v.estado || ESTADO_POR_DEFECTO, variante: v.variante || 'normal', cantidad: v.cantidad || 1, cambio: Math.min(v.cambio || 0, v.cantidad || 1), gradeo: String(v.gradeo || '').trim() || null, valor_manual: Number(v.valor_manual) > 0 ? Number(v.valor_manual) : null, precio_compra: v.precio_compra == null || v.precio_compra === '' ? null : Number(v.precio_compra), notas: String(v.notas || '').trim() || null })

export function EditarCopia({ linea, carta, alCerrar }) {
  const cambiar = usarCambiarLinea(); const separar = usarSepararLinea(); const precios = usarPrecioDeCarta(linea?.card_id)
  const [v, setV] = useState(linea || {}); const [quita, setQuita] = useState(false)
  useEffect(() => { if (linea) { setV(linea); setQuita(false) } }, [linea])
  const guardar = () => { cambiar.mutate({ id: linea.id, ...deCopia(v) }); alCerrar(); avisar('Guardada') }
  const vale = precios.data && v.idioma ? valorDeUna({ ...v, valor_manual: null }, precios.data) : null
  return <Hoja abierta={Boolean(linea)} alCerrar={alCerrar} titulo="Esta copia" pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave icono="trash" texto={quita ? 'Sí, quitarla' : undefined} color={quita ? '#b42828' : undefined} tinta={quita ? '#fff' : undefined} onPress={() => { if (!quita) return setQuita(true); cambiar.mutate({ id: linea.id, cantidad: 0 }); alCerrar() }} estilo={quita ? { flex: 1 } : { width: 58, paddingHorizontal: 0 }} /><Boton texto="Guardar" onPress={guardar} estilo={{ flex: 1 }} /></View>}>
    <Copia v={{ ...v, cantidad: v.cantidad || 1 }} carta={carta} vale={vale} poner={(c) => setV((x) => ({ ...x, ...c }))} />
    {linea?.cantidad > 1 && <Toque vibra="golpe" onPress={() => { separar.mutate({ linea }); alCerrar(); avisar('Separada: ya puedes editarla sola') }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, marginTop: 8, paddingHorizontal: M }}><Icono nombre="layers" tamano={21} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">Separar una</Texto><Texto tipo="chico" color="medio">Esto cambia las {linea.cantidad}. Si una es distinta, sepárala.</Texto></View><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>}
  </Hoja>
}
