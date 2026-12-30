// VALORAR Y LAS OPINIONES (1751, lo mismo que la web en la 1750): la pregunta de dos caritas con su hoja, lo que dicen de una
// tienda o de una persona, y la nota. Los motivos y los textos, de ../js/valoraciones-puro.js; todo pasa por la base
// (supabase-migration-1750-valoraciones.sql), y sin ella no se pinta nada.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { mensajeDe } from '../tienda/datos'
import { Avatar, Boton, Siluetas } from './base'
import { Carita } from './Carita'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { MasDePersona } from './MasDePersona'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { haceCuanto } from '../../../js/foro-comun.js'
import { MAX_TEXTO, MOTIVOS, TIPO_DE_TRATO, comprasValoradas, cuantosBien, dondeSale, motivosPara, notaDe, yaValorado } from '../../../js/valoraciones-puro.js'

const VERDE = '#22b573', ROJO = '#e5484d', TINTA = '#06231a'
const rpc = async (f, a) => { const r = await supabase.rpc(f, a); if (r.error) throw r.error; return r.data }

// Qué puedes hacer con cada trato o compra: { [id]: { puede, mia, en_mano, … } }.
export const usarEstados = (ids) => { const L = [...new Set((ids || []).filter(Boolean))].sort(); return useQuery({ queryKey: ['valoraciones-estado', L.join()], enabled: L.length > 0, staleTime: 0, retry: false, queryFn: () => rpc('valoraciones_estado', { p_ids: L }).then((d) => d || {}) }) }
// La nota de varias tiendas: una función que da la de una, o null si no se puede saber.
export const usarNotas = (ids) => { const L = [...new Set((ids || []).filter(Boolean))].sort(); const q = useQuery({ queryKey: ['valoraciones-notas', L.join()], enabled: L.length > 0, retry: false, queryFn: () => rpc('valoraciones_notas', { p_ids: L }) }); return q.data ? (id) => notaDe(q.data.find((x) => x.id === id) || {}) : null }

const Dos = ({ v, alTocar, alto = 62 }) => { const t = usarTema(); return <View style={{ flexDirection: 'row', gap: 10 }}>{[['bien', 'excelente', 'Todo bien', VERDE], ['problema', 'mal', 'Algo falló', ROJO]].map(([k, cara, x, color]) => <Toque key={k} vibra="toque" accessibilityLabel={x} accessibilityState={{ selected: v === k }} onPress={() => alTocar(k)} estilo={{ flex: 1, minHeight: alto, borderRadius: 20, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta, borderWidth: 2, borderColor: v === k ? color : 'transparent' }}><Carita clave={cara} tamano={30} /><Texto tipo="fuerte">{x}</Texto></Toque>)}</View> }

// La hoja: cómo fue, qué destacas y un comentario si quieres. `que`: 'oferta' (una tienda) o 'trato' (una persona).
export function HojaDeValorar({ abierta, valor = null, cerrar, que = 'trato', id, nombre, e, alAcabar }) {
  const t = usarTema(); const qc = useQueryClient(); const [v, setV] = useState(null); const [p, setP] = useState([]); const [x, setX] = useState(''); const [va, setVa] = useState(false)
  useEffect(() => { if (!abierta) return; const m = e?.mia, igual = m && (!valor || valor === m.valor); setV(valor || m?.valor || null); setP(igual ? m.motivos || [] : []); setX(m?.texto || '') }, [abierta])
  const enviar = async () => { setVa(true); try { const d = await rpc('valorar', { ...(que === 'oferta' ? { p_oferta: id } : { p_trato: id }), p_valor: v, p_motivos: p, p_texto: x.trim() || null }); vibrar('bien'); cerrar(); for (const k of ['valoraciones-estado', 'valoraciones-notas', 'opiniones']) qc.invalidateQueries({ queryKey: [k] }); alAcabar?.(d) } catch (err) { vibrar('mal'); avisar(mensajeDe(err, err.message), 'error') } setVa(false) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={`¿Qué tal con ${nombre}?`} pie={<Boton ancho texto={va ? 'Enviando…' : 'Enviar'} desactivado={!v || va} onPress={enviar} />}><View style={{ paddingHorizontal: M, gap: 18, paddingBottom: 14 }}>
    <Dos v={v} alto={70} alTocar={(k) => { if (k !== v) { setV(k); setP([]) } }} />
    {!!v && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{motivosPara(v, { enMano: Boolean(e?.en_mano), sinLlegar: Boolean(e?.sin_llegar) }).map((k) => { const si = p.includes(k), [i, y] = MOTIVOS[k]; return <Toque key={k} vibra="toque" accessibilityRole="checkbox" accessibilityState={{ checked: si }} onPress={() => setP(si ? p.filter((z) => z !== k) : [...p, k])} estilo={{ minHeight: 46, paddingHorizontal: 15, borderRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: si ? (v === 'problema' ? ROJO : VERDE) : t.cajaAlta }}><Icono nombre={i} tamano={17} color={si ? TINTA : 'medio'} /><Texto tipo="fuerte" color={si ? TINTA : 'texto'}>{y}</Texto></Toque> })}</View>}
    <TextInput value={x} onChangeText={setX} multiline maxLength={MAX_TEXTO} accessibilityLabel="Tu comentario" placeholder={v === 'problema' ? 'Cuenta qué pasó, si quieres' : 'Cuéntalo si quieres'} placeholderTextColor={t.medio} style={{ minHeight: 92, borderRadius: 20, padding: 15, backgroundColor: t.cajaAlta, color: t.texto, fontFamily: LETRA.normal, fontSize: 17, textAlignVertical: 'top' }} />
    <Texto tipo="chico" color="medio">{dondeSale(que === 'oferta' ? 'tienda' : 'persona', nombre)}</Texto></View></Hoja>
}

// «¿Qué tal con…?» con sus dos caritas o, si ya lo dijiste, lo que dijiste y «Cambiar». Nada si no toca.
export function Valorar({ que = 'trato', id, nombre, e, alAcabar, estilo }) {
  const t = usarTema(); const [abre, setAbre] = useState(null)
  if (!e || (!e.mia && !e.puede)) return null
  const dicho = yaValorado(e, nombre)
  return <View style={[{ gap: 12 }, estilo]}>
    {e.mia ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Carita clave={e.mia.valor === 'bien' ? 'excelente' : 'mal'} tamano={34} /><View style={{ flex: 1 }}><Texto tipo="fuerte">{dicho?.[0]}</Texto>{!!dicho?.[1] && <Texto tipo="chico" color="medio">{dicho[1]}</Texto>}</View>{e.puede && <Boton suave texto="Cambiar" onPress={() => setAbre('cambiar')} estilo={{ backgroundColor: t.cajaAlta }} />}</View>
      : <><Texto tipo="titulo">¿Qué tal con {nombre}?</Texto><Dos alTocar={setAbre} /></>}
    <HojaDeValorar abierta={Boolean(abre)} valor={abre === 'cambiar' ? null : abre} cerrar={() => setAbre(null)} que={que} id={id} nombre={nombre} e={e} alAcabar={alAcabar} /></View>
}

// Los motivos contados y las opiniones, con «Contestar» si son tuyas. `alCerrar`: para ir al perfil de quien opina.
export function Opiniones({ id, nombre, propia, alCerrar, cabecera }) {
  const t = usarTema(); const yo = usarYo(); const nav = useNavigation(); const qc = useQueryClient(); const [contesta, setContesta] = useState(null); const [x, setX] = useState(''); const [va, setVa] = useState(false); const [reporta, setReporta] = useState(null)
  const q = useInfiniteQuery({ queryKey: ['opiniones', id], enabled: Boolean(id), staleTime: 0, retry: false, initialPageParam: 0, getNextPageParam: (u, P) => { const n = P.reduce((a, y) => a + (y?.lista?.length || 0), 0); return u?.lista?.length && n < u.total ? n : undefined }, queryFn: ({ pageParam }) => rpc('valoraciones_de', { p_user: id, p_desde: pageParam, p_cuantas: 20 }) })
  const d = q.data?.pages[0], L = (q.data?.pages || []).flatMap((y) => y?.lista || [])
  const responder = async () => { setVa(true); try { await rpc('valoracion_responder', { p_id: contesta.id, p_texto: x.trim() }); vibrar('bien'); setContesta(null); qc.invalidateQueries({ queryKey: ['opiniones', id] }) } catch (e) { vibrar('mal'); avisar(mensajeDe(e, e.message), 'error') } setVa(false) }
  const puntos = Object.entries(d?.motivos || {}).filter(([k]) => MOTIVOS[k]).sort((a, b) => b[1] - a[1])
  if (q.isPending) return <Siluetas n={3} alto={90} />
  return <View style={{ gap: 18 }}>{cabecera?.(d)}
    {puntos.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{puntos.map(([k, n]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingHorizontal: 13, borderRadius: 19, backgroundColor: t.cajaAlta }}><Icono nombre={MOTIVOS[k][0]} tamano={16} color="medio" /><Texto tipo="chico">{MOTIVOS[k][1]}</Texto><Texto tipo="chico" color="medio">{n}</Texto></View>)}</View>}
    {L.map((v) => { const quien = v.quien && { id: v.quien.id, username: v.quien.username, display_name: v.quien.nombre, avatar_url: v.quien.avatar_url }, [icono, tipo] = TIPO_DE_TRATO[v.tipo] || TIPO_DE_TRATO.cambio
      return <View key={v.id} style={{ gap: 10, paddingTop: 16, borderTopWidth: 1, borderColor: t.raya }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
        {quien ? <Toque accessibilityLabel={`Ver a ${v.quien.nombre}`} onPress={() => { alCerrar?.(); nav.push('Persona', { username: quien.username, id: quien.id, perfil: quien }) }}><Avatar perfil={quien} tamano={38} /></Toque> : <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Icono nombre={icono} tamano={18} color="medio" /></View>}
        <View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{quien ? v.quien.nombre : tipo}</Texto><Texto tipo="nota" color="medio">{haceCuanto(v.cuando)}</Texto></View>
        {Boolean(yo) && !v.mia && <Toque accessibilityLabel="Reportar esta opinión" onPress={() => setReporta(v)} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="flag" tamano={17} color="medio" /></Toque>}
        <View accessible accessibilityLabel={v.valor === 'bien' ? 'Todo bien' : 'Algo falló'}><Carita clave={v.valor === 'bien' ? 'excelente' : 'mal'} tamano={28} /></View></View>
        {!!v.texto && <Texto>{v.texto}</Texto>}
        {v.motivos?.length > 0 && <Texto tipo="nota" color="medio">{v.motivos.map((m) => MOTIVOS[m]?.[1]).filter(Boolean).join(' · ')}</Texto>}
        {!!v.respuesta && <View style={{ borderRadius: 18, padding: 13, gap: 3, backgroundColor: t.cajaAlta }}><Texto tipo="nota" color="medio" estilo={{ fontFamily: LETRA.fuerte }}>{propia ? 'Tu respuesta' : nombre}</Texto><Texto tipo="chico">{v.respuesta}</Texto></View>}
        {v.puedo_contestar && <Boton suave icono="messageSquare" texto="Contestar" onPress={() => { setX(''); setContesta(v) }} estilo={{ alignSelf: 'flex-start', backgroundColor: t.cajaAlta }} />}</View> })}
    {q.hasNextPage && <Boton suave texto={q.isFetchingNextPage ? 'Un momento…' : 'Ver más'} desactivado={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} estilo={{ alignSelf: 'center' }} />}
    <Hoja abierta={Boolean(contesta)} alCerrar={() => setContesta(null)} titulo="Tu respuesta" pie={<Boton ancho texto={va ? 'Enviando…' : 'Contestar'} desactivado={va || !x.trim()} onPress={responder} />}><View style={{ paddingHorizontal: M, gap: 14, paddingBottom: 14 }}>{!!contesta?.texto && <Texto color="medio">{contesta.texto}</Texto>}
      <TextInput value={x} onChangeText={setX} multiline maxLength={MAX_TEXTO} accessibilityLabel="Tu respuesta" placeholder="Se ve debajo de la opinión" placeholderTextColor={t.medio} style={{ minHeight: 92, borderRadius: 20, padding: 15, backgroundColor: t.cajaAlta, color: t.texto, fontFamily: LETRA.normal, fontSize: 17, textAlignVertical: 'top' }} /></View></Hoja>
    <MasDePersona abierta={Boolean(reporta)} cerrar={() => setReporta(null)} persona={{ id, display_name: 'esta opinión' }} compartir={false} soloReportar reporte={['valoracion', reporta?.id]} /></View>
}

// Las opiniones de una tienda, desde su nota.
export function HojaDeOpiniones({ abierta, cerrar, id, nombre, propia }) {
  return <Hoja abierta={abierta} alCerrar={cerrar}><View style={{ paddingHorizontal: M, paddingBottom: 16 }}><Opiniones id={id} nombre={nombre} propia={propia} alCerrar={cerrar} cabecera={(d) => { const n = notaDe(d || {}); return <View style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Carita clave={n.clave} tamano={70} /><View style={{ flex: 1 }}><Texto tipo="grande" estilo={{ fontSize: 26 }}>{n.total ? n.texto : 'Opiniones'}</Texto><Texto color="medio">{!d ? 'No se han podido cargar' : !n.total ? 'Aún nadie ha valorado' : n.nueva ? `${comprasValoradas(n.total)}. La nota sale a partir de tres.` : cuantosBien(n, true)}</Texto></View></View>
    {d && !n.total && propia && <Texto color="medio">Cuando alguien te compre y confirme que le ha llegado, podrá valorarte.</Texto>}</View> }} /></View></Hoja>
}

// La nota, en la página de la tienda y en la tuya. `n` null: no se sabe, no se pinta.
export function FilaDeNota({ n, onPress }) {
  const t = usarTema(); if (!n) return null
  const x = n.nueva ? 'Nueva' : `${n.texto} · ${n.pct} %`
  return <Toque hunde={0.985} onPress={onPress} accessibilityLabel={`${x}, ver las opiniones`} estilo={{ marginHorizontal: M, padding: 14, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: n.nueva ? t.caja : `${VERDE}22` }}><Carita clave={n.nueva ? 'nuevo' : n.clave} tamano={46} /><View style={{ flex: 1 }}><Texto tipo="titulo" color={t.oscuro && !n.nueva ? VERDE : 'texto'}>{x}</Texto><Texto tipo="chico" color="medio">{comprasValoradas(n.total)}</Texto></View><Icono nombre="chevronRight" color="medio" /></Toque>
}
export function Pastilla({ n }) {
  const t = usarTema(); if (!n) return null
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: n.nueva ? 11 : 9, paddingLeft: n.nueva ? 11 : 5, borderRadius: 17, backgroundColor: n.nueva ? t.cajaAlta : t.oscuro ? '#0f2a22' : '#dcf5ea' }}>{!n.nueva && <Carita clave={n.clave} tamano={20} />}<Texto tipo="chico" color={n.nueva ? 'medio' : t.oscuro ? '#5fdba4' : '#0b6b43'} estilo={{ fontFamily: LETRA.fuerte }}>{n.nueva ? 'Nueva' : `${n.pct} %`}</Texto></View>
}
