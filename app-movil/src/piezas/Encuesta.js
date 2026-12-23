// La encuesta de un tema: se vota tocando y las barras crecen. Los datos y las reglas, los de la
// web (js/encuesta.js).
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { MAX_OPCIONES, MIN_OPCIONES, cargarEncuesta } from '../../../js/encuesta.js'
import { Boton } from './base'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'

export function Encuesta({ tema }) {
  const t = usarTema(); const a = usarAcento('Comunidad'); const yo = usarYo(); const nav = useNavigation(); const qc = useQueryClient(); const [marcadas, setMarcadas] = useState([])
  const k = ['encuesta', tema, yo]
  const { data: d } = useQuery({ queryKey: k, queryFn: () => cargarEncuesta(tema) })
  if (!d?.resultados?.length) return null
  const { encuesta: e, resultados: R, mios } = d, cerrada = e.closes_at && new Date(e.closes_at) <= new Date(), visto = mios.length > 0 || cerrada
  const total = R.reduce((n, r) => n + Number(r.votos || 0), 0), top = Math.max(1, ...R.map((r) => Number(r.votos || 0)))
  const votar = async (L) => {
    if (!L.length) return
    vibrar('bien'); const antes = d
    qc.setQueryData(k, { ...d, mios: L, resultados: R.map((r) => (L.includes(r.option_id) ? { ...r, votos: Number(r.votos || 0) + 1 } : r)) }); setMarcadas([])
    const { error } = await supabase.from('forum_poll_votes').insert(L.map((option_id) => ({ option_id, user_id: yo, thread_id: tema, multiple: e.multiple })))
    if (error) { qc.setQueryData(k, antes); avisar(error.code === '23505' ? 'Ya habías votado' : 'No se ha podido votar', 'error') }
    qc.invalidateQueries({ queryKey: k })
  }
  const toca = (id) => { if (!yo) return nav.navigate('Entrar'); if (!e.multiple) return votar([id]); vibrar(); setMarcadas((L) => (L.includes(id) ? L.filter((x) => x !== id) : [...L, id])) }
  const cambiar = async () => { vibrar(); qc.setQueryData(k, { ...d, mios: [], resultados: R.map((r) => (mios.includes(r.option_id) ? { ...r, votos: Math.max(0, Number(r.votos) - 1) } : r)) }); await supabase.from('forum_poll_votes').delete().eq('thread_id', tema).eq('user_id', yo) }
  return <View style={{ marginTop: 14, marginBottom: 6, padding: 16, gap: 10, borderRadius: 24, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', gap: 10 }}><Icono nombre="barChart" tamano={22} color={a.color} /><Texto tipo="titulo" estilo={{ flex: 1, fontSize: 18, lineHeight: 23 }}>{e.question}</Texto></View>
    {R.map((r) => <Opcion key={r.option_id} r={r} visto={visto} pct={total ? Number(r.votos || 0) / total : 0} gana={visto && Number(r.votos) === top} mia={mios.includes(r.option_id)} marcada={marcadas.includes(r.option_id)} multiple={e.multiple} tocar={visto ? null : () => toca(r.option_id)} />)}
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 36 }}><Texto tipo="chico" color="medio" estilo={{ flex: 1 }}>{total} {total === 1 ? 'voto' : 'votos'}{cerrada ? ' · Cerrada' : e.multiple && !visto ? ' · Marca las que quieras' : ''}</Texto>
      {visto && !cerrada && mios.length > 0 && <Toque onPress={cambiar} estilo={{ minHeight: 44, justifyContent: 'center', paddingLeft: 14 }}><Texto tipo="chico" color={a.color} estilo={{ fontFamily: LETRA.fuerte }}>Cambiar mi voto</Texto></Toque>}
      {marcadas.length > 0 && <Boton texto="Votar" icono="check" onPress={() => votar(marcadas)} estilo={{ minHeight: 44 }} />}</View>
  </View>
}
function Opcion({ r, visto, pct, gana, mia, marcada, multiple, tocar }) {
  const t = usarTema(); const a = usarAcento('Comunidad'); const p = useSharedValue(0)
  useEffect(() => { p.value = withSpring(visto ? pct : 0, { damping: 18, stiffness: 120 }) }, [visto, pct])
  const barra = useAnimatedStyle(() => ({ width: `${Math.max(0, p.value) * 100}%` }))
  return <Toque disabled={!tocar} hunde={0.985} onPress={tocar} accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityState={{ checked: mia || marcada }} estilo={{ minHeight: 52, borderRadius: 16, overflow: 'hidden', justifyContent: 'center', backgroundColor: t.cajaAlta, borderWidth: 2, borderColor: mia || marcada ? a.color : 'transparent' }}>
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: a.color, opacity: gana ? 0.42 : 0.2 }, barra]} />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 }}>{(mia || marcada) && <Icono nombre="check" tamano={18} color={a.color} />}<Texto tipo="fuerte" estilo={{ flex: 1 }}>{r.label}</Texto>{visto && <Texto tipo="fuerte">{Math.round(pct * 100)} %</Texto>}</View>
  </Toque>
}
// Ponerla al escribir un tema.
export const encuestaVacia = () => ({ pregunta: '', etiquetas: Array(MIN_OPCIONES).fill(''), multiple: false })
export function falloDeEncuesta(x) {
  if (!x) return null
  const E = x.etiquetas.map((s) => s.trim()).filter(Boolean)
  if (!x.pregunta.trim()) return 'Ponle una pregunta a la encuesta'
  if (E.length < MIN_OPCIONES) return `La encuesta necesita ${MIN_OPCIONES} opciones`
  return new Set(E.map((s) => s.toLowerCase())).size !== E.length ? 'Hay dos opciones iguales' : null
}
export function CrearEncuesta({ x, poner }) {
  const t = usarTema(); const letra = { fontSize: 16, fontFamily: LETRA.normal, color: t.texto, minHeight: 48, paddingHorizontal: 14, borderRadius: 15, backgroundColor: t.cajaAlta }
  return <Animated.View entering={FadeInDown.springify().damping(20)} style={{ padding: 14, gap: 9, borderRadius: 22, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><Texto tipo="fuerte" estilo={{ flex: 1 }}>Encuesta</Texto><Toque accessibilityLabel="Quitar la encuesta" onPress={() => poner(null)} estilo={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={20} color="medio" /></Toque></View>
    <TextInput value={x.pregunta} onChangeText={(pregunta) => poner({ ...x, pregunta })} maxLength={150} placeholder="La pregunta" placeholderTextColor={t.medio} style={{ ...letra, fontFamily: LETRA.fuerte }} />
    {x.etiquetas.map((v, i) => <TextInput key={i} value={v} onChangeText={(s) => poner({ ...x, etiquetas: x.etiquetas.map((y, k) => (k === i ? s : y)) })} maxLength={80} placeholder={`Opción ${i + 1}`} placeholderTextColor={t.medio} style={letra} />)}
    <View style={{ flexDirection: 'row', gap: 9 }}>{x.etiquetas.length < MAX_OPCIONES && <Boton suave texto="Otra opción" icono="plus" onPress={() => poner({ ...x, etiquetas: [...x.etiquetas, ''] })} estilo={{ flex: 1, minHeight: 46 }} />}<Boton suave={!x.multiple} texto="Varias" icono="check" onPress={() => poner({ ...x, multiple: !x.multiple })} estilo={{ flex: 1, minHeight: 46 }} /></View>
  </Animated.View>
}
