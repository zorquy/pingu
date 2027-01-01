// Cómo quieres una carta que buscas: en qué idioma, con qué nota para quien la tenga y en qué lista.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Bandera } from './Bandera'
import { usarIdiomas } from '../datos/idiomas'
import { Boton, Fila } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { cambiarDeseo } from '../../../js/mi-coleccion/cambios.js'
import { COLORES_LISTA, cargarListas, cartasDe, claveDeCarta, crearLista, meterEnLista, sacarDeLista } from '../../../js/mi-coleccion/listas-deseo.js'

// Las listas, con lo que lleva cada una dentro.
export function usarListas() { const yo = usarYo(); return useQuery({ queryKey: ['listas-deseo', yo], enabled: Boolean(yo), queryFn: async () => ((await cargarListas(yo)) || []).map((l) => ({ ...l, dentro: [...cartasDe(l.id)] })) }) }

export function ComoLaQuiero({ carta, deseo }) {
  const t = usarTema(); const a = usarAcento(); const yo = usarYo(); const qc = useQueryClient(); const market = carta.market || 'WEST'
  const listas = usarListas(); const idiomas = usarIdiomas(carta, deseo.idioma).L; const [abre, setAbre] = useState(false); const [nota, setNota] = useState(''); const [idioma, setIdioma] = useState(null); const [nueva, setNueva] = useState(null)
  useEffect(() => { if (abre) { setNota(deseo.notas || ''); setIdioma(deseo.idioma || null); setNueva(null) } }, [abre])
  const guardar = async () => {
    setAbre(false); const c = { idioma, notas: nota.trim() || null }; if (c.idioma === (deseo.idioma || null) && c.notas === (deseo.notas || null)) return
    const k = ['deseos', yo]; const antes = qc.getQueryData(k); qc.setQueryData(k, (L) => (L || []).map((d) => (d.id === deseo.id ? { ...d, ...c } : d))); vibrar('bien')
    try { await cambiarDeseo(deseo.id, c) } catch (e) { qc.setQueryData(k, antes); avisar(e.message || 'No se ha podido guardar', 'error') }
  }
  const clave = claveDeCarta(carta.id, market), C = [{ card_id: carta.id, market }], en = (listas.data || []).filter((l) => l.dentro.includes(clave))
  const enLista = async (l) => { vibrar('toque'); try { await (l.dentro.includes(clave) ? sacarDeLista(l.id, C) : meterEnLista(l.id, C)) } catch (e) { avisar(e.message, 'error') } listas.refetch() }
  const crear = async () => { const nombre = nueva.trim(); if (!nombre) return; setNueva(null); try { const l = await crearLista({ nombre, color: COLORES_LISTA[(listas.data?.length || 0) % COLORES_LISTA.length] }); await meterEnLista(l.id, C); vibrar('bien') } catch (e) { avisar(e.message, 'error') } listas.refetch() }
  const campo = { minHeight: 52, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 20, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }
  const provisional = String(deseo.id).startsWith('nueva-')
  return <>
    <Toque disabled={provisional} vibra="toque" hunde={0.985} onPress={() => setAbre(true)} accessibilityLabel="Cómo la quieres" estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, marginTop: 14, minHeight: 60, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#f472b622' }}><Icono nombre="heartLleno" tamano={21} color="#f472b6" /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flexShrink: 1 }}>{deseo.idioma ? 'La quieres en' : 'La quieres en cualquier idioma'}</Texto>{deseo.idioma && <Bandera idioma={deseo.idioma} ancho={24} />}<View style={{ flex: 1 }} />{en.map((l) => <View key={l.id} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: l.color }} />)}<Icono nombre="edit" tamano={18} color="medio" /></Toque>
    <Hoja abierta={abre} alCerrar={guardar} titulo="¿Cómo la quieres?" pie={<Boton ancho texto="Listo" onPress={guardar} />}><View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}>{[null, ...idiomas].map((i) => { const si = idioma === i; return <Toque key={i || 'todos'} vibra="toque" accessibilityRole="radio" accessibilityLabel={i || 'Cualquier idioma'} accessibilityState={{ selected: si }} onPress={() => setIdioma(i)} estilo={{ minWidth: 60, height: 50, paddingHorizontal: 14, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}>{i ? <Bandera idioma={i} ancho={28} /> : <Texto tipo="chico" estilo={{ fontFamily: LETRA.fuerte }}>Cualquiera</Texto>}</Toque> })}</View>
      <TextInput value={nota} onChangeText={setNota} maxLength={200} multiline placeholder="Una nota: solo NM, sin prisa…" placeholderTextColor={t.medio} style={[campo, { marginHorizontal: M }]} />
      <View>{(listas.data || []).map((l) => <Fila key={l.id} titulo={l.nombre} izquierda={<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: l.color }} />} derecha={<Icono nombre={l.dentro.includes(clave) ? 'checkCircle' : 'plus'} tamano={23} color={l.dentro.includes(clave) ? 'bien' : 'medio'} />} onPress={() => enLista(l)} />)}
        {nueva == null ? <Fila sinRaya titulo="Lista nueva" izquierda={<Icono nombre="plus" tamano={22} color="medio" />} onPress={() => setNueva('')} /> : <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 12 }}><TextInput autoFocus value={nueva} onChangeText={setNueva} onSubmitEditing={crear} maxLength={40} placeholder="Para el máster set…" placeholderTextColor={t.medio} style={[campo, { flex: 1 }]} /><Boton texto="Crear" desactivado={!nueva.trim()} onPress={crear} /></View>}</View>
    </View></Hoja>
  </>
}
