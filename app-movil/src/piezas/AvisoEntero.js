// Un aviso que no lleva a otra pantalla, entero. Si es del equipo, con su foto y su botón (los de `js/aviso-pop.js`).
import { useRef, useState } from 'react'
import { Image } from 'expo-image'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { M } from '../base/tema'
import { lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { abrirEnlace } from '../enlaces'
import { Hoja } from './Hoja'
import { Texto } from './Texto'
import { Boton } from './base'
import { vibrar } from './Toque'

export function AvisoEntero({ x: ahora, cerrar }) {
  // Mientras se cierra sigue enseñando el que había.
  const ultimo = useRef(ahora); if (ahora) ultimo.current = ahora; const x = ultimo.current
  const nav = useNavigation(); const [dentro, setDentro] = useState(false); const id = x?.aviso
  const q = useQuery({ queryKey: ['aviso-equipo', id], enabled: Boolean(id), queryFn: async () => { const [a, p] = await Promise.all([supabase.from('avisos').select('id, titulo, texto, imagen, boton_texto, boton_enlace, participar, enlace_texto, enlace').eq('id', id).maybeSingle(), supabase.rpc('aviso_participacion', { p_aviso: id })]); const d = lanzar(a); return d && { ...d, dentro: Boolean(p.data?.yo) } } })
  const a = q.data, ya = dentro || a?.dentro
  const ir = (u) => { cerrar(); setTimeout(() => abrirEnlace(nav, u), 230) }
  const apuntarme = async () => { setDentro(true); vibrar('bien'); const { error } = await supabase.rpc('aviso_apuntarme', { p_aviso: id }); if (error) { setDentro(false); avisar(/terminado/.test(error.message) ? 'Este concurso ya ha terminado' : 'No se ha podido apuntar', 'error') } }
  // De un aviso de la web que no tiene pantalla en la app.
  const pie = x?.fuera ? <Boton suave texto={/^\/admin/.test(x.fuera) ? 'Abrir el panel en la web' : 'Abrirlo en la web'} onPress={() => ir(x.fuera)} /> : a && (a.participar || a.boton_enlace || a.enlace) ? <View style={{ gap: 10 }}>{a.participar ? <Boton texto={ya ? 'Ya estás dentro' : 'Me apunto'} icono={ya ? 'check' : undefined} desactivado={ya} onPress={apuntarme} /> : !!a.boton_enlace && <Boton texto={a.boton_texto?.trim() || 'Ver más'} onPress={() => ir(a.boton_enlace)} />}{!!a.enlace && <Boton suave texto={a.enlace_texto?.trim() || 'Más información'} onPress={() => ir(a.enlace)} />}</View> : null
  return <Hoja abierta={Boolean(ahora)} alCerrar={cerrar} titulo={a?.titulo || x?.titulo} pie={pie}><View style={{ gap: 14, paddingHorizontal: M, paddingBottom: 14 }}>
    {!!a?.imagen && <Image source={a.imagen} style={{ width: '100%', aspectRatio: 1.6, borderRadius: 20 }} contentFit="cover" cachePolicy="memory-disk" />}
    {!!(a?.texto || x?.texto) && <Texto>{a?.texto || x.texto}</Texto>}
  </View></Hoja>
}
