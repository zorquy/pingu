// Un evento: su color, cuándo y dónde, quién va y «Voy».
import { useLayoutEffect } from 'react'
import { Linking, ScrollView, Share, View } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BotonDeCabecera } from '../navegacion'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Avatar, Boton, Fallo, Fila, Tramo, Vacio, nombreDe } from '../piezas/base'
import { Html } from '../piezas/Html'
import { CrucesDelEvento } from '../piezas/Encontrar'

export default function Evento({ route, navigation }) {
  const { slug, evento } = route.params
  const t = usarTema(); const yo = usarYo(); const qc = useQueryClient(); const k = ['evento', slug, yo]
  const q = useQuery({ queryKey: k, queryFn: async () => lanzar(await supabase.rpc('evento_ficha', { p_slug: slug })) })
  const e = q.data || evento
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => <BotonDeCabecera icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${e?.nombre || ''}\n${WEB}/eventos/${slug}` })} /> }), [e?.nombre])
  if (q.isError && !e) return <Fallo reintentar={q.refetch} />
  if (q.data === null) return <Vacio icono="calendar" titulo="Este evento ya no está" />
  if (!e) return null
  const d = new Date(e.empieza), pasado = new Date(e.termina || e.empieza) < Date.now() - 12 * 36e5
  const voy = async () => { if (!yo) return navigation.navigate('Entrar'); const si = !e.voy; vibrar('bien'); qc.setQueryData(k, (x) => x && { ...x, voy: si, van: Number(x.van) + (si ? 1 : -1) }); const { error } = await supabase.rpc('evento_voy', { p_evento: e.id, p_voy: si, p_oculto: false }); if (error) avisar('No se ha podido guardar', 'error'); q.refetch(); qc.invalidateQueries({ queryKey: ['evento-cruces', e.id] }); qc.invalidateQueries({ queryKey: ['eventos'] }) }
  const texto = e.descripcion
  return <Seccion value="Comunidad"><ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
    <View style={{ marginHorizontal: M, minHeight: 210, borderRadius: 28, overflow: 'hidden', padding: 20, justifyContent: 'flex-end', gap: 4, backgroundColor: '#17324a' }}><View style={{ position: 'absolute', inset: 0, backgroundColor: e.color || '#be185d', opacity: 0.55 }} />{e.cartel_url ? <Image source={e.cartel_url} style={{ position: 'absolute', inset: 0, opacity: 0.55 }} contentFit="cover" /> : e.logo_url ? <Image source={e.logo_url} style={{ position: 'absolute', top: 14, right: 14, width: 110, height: 110, borderRadius: 24 }} contentFit="contain" /> : null}<Texto tipo="cifra" color="#fff">{d.getDate()} {d.toLocaleDateString('es-ES', { month: 'long' })}</Texto><Texto tipo="grande" color="#fff" estilo={{ fontSize: 25 }}>{e.nombre}</Texto></View>
    <View style={{ paddingTop: 10 }}><Fila izquierda={<Icono nombre="clock" color="medio" />} titulo={d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} debajo={`A las ${d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`} />{(e.sitio || e.ciudad) && <Fila izquierda={<Icono nombre="mapPin" color="medio" />} titulo={e.sitio || e.ciudad} debajo={e.direccion || e.ciudad} derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} onPress={() => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent([e.sitio, e.direccion, e.ciudad].filter(Boolean).join(', '))}`)} />}{!!e.web && <Fila izquierda={<Icono nombre="globe" color="medio" />} titulo="Entradas y web" derecha={<Icono nombre="externalLink" tamano={18} color="tenue" />} onPress={() => Linking.openURL(e.web)} />}</View>
    {!pasado && <Boton texto={e.voy ? 'Vas' : 'Voy'} icono={e.voy ? 'check' : 'plus'} suave={e.voy} onPress={voy} estilo={{ margin: M }} />}
    {!pasado && <CrucesDelEvento evento={e.id} voy={Boolean(e.voy)} />}
    {!!texto && <View style={{ padding: M }}><Html html={/</.test(texto) ? texto : `<p>${texto}</p>`} chico /></View>}
    {e.caras?.length > 0 && <><Tramo titulo={`${pasado ? 'Fueron' : 'Van'} ${e.van}`} estilo={{ marginTop: 12, marginBottom: 0 }} />{e.caras.map((c) => <Fila key={c.id} izquierda={<Avatar perfil={c} />} titulo={nombreDe(c)} onPress={() => navigation.navigate('Persona', { username: c.username, id: c.id, perfil: c })} />)}</>}
  </ScrollView></Seccion>
}
