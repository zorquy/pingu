// La bienvenida (una vez) y contar un fallo o una idea, que llega a Admin → Errores
// con la pantalla en la que estabas y tu móvil, para no tener que preguntarlo.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import { M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { donde, movil } from '../base/fallos'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { PAQUETE } from '../base/version'
import { Boton } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Trio } from './Trio'
import { vibrar } from './Toque'

export function ContarFallo({ abierta, cerrar }) {
  const t = usarTema(); const yo = usarYo(); const [que, setQue] = useState('fallo'); const [x, setX] = useState(''); const [va, setVa] = useState(false); const [en, setEn] = useState('')
  useEffect(() => { if (abierta) setEn(donde.pantalla === 'Ajustes' ? donde.antes : donde.pantalla) }, [abierta])
  const mandar = async () => {
    setVa(true)
    const { error } = await supabase.from('client_errors').insert({ user_id: yo || null, message: `${que === 'idea' ? 'IDEA' : 'FALLO'} (app): ${x.trim()}`.slice(0, 480), stack: x.trim().length > 460 ? x.trim().slice(0, 2000) : '', page_url: `/app/${en}`, user_agent: `PokeDoc app ${PAQUETE} · ${movil()}` }).then((r) => r, (error) => ({ error }))
    setVa(false)
    if (error) return avisar('No ha llegado: mira tu conexión', 'error')
    vibrar('bien'); setX(''); cerrar(); avisar('¡Gracias! Lo miramos')
  }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Cuéntanoslo" pie={<Boton texto={va ? 'Enviando…' : 'Enviar'} icono="mail" desactivado={va || x.trim().length < 4} onPress={mandar} />}><View style={{ paddingHorizontal: M, gap: 12 }}>
    <Trio opciones={[['fallo', 'Algo va mal'], ['idea', 'Una idea']]} elegida={que} alElegir={setQue} />
    <TextInput value={x} onChangeText={setX} multiline textAlignVertical="top" maxLength={1800} placeholder={que === 'idea' ? '¿Qué cambiarías?' : '¿Qué has tocado y qué ha pasado?'} placeholderTextColor={t.medio} style={{ minHeight: 150, padding: 16, borderRadius: 20, fontSize: 16, lineHeight: 22, color: t.texto, backgroundColor: t.caja }} />
    <Texto tipo="nota" color="medio">Se envía con la pantalla en la que estabas y el modelo de tu móvil.</Texto>
  </View></Hoja>
}
export function Bienvenida() {
  const [ver, setVer] = useState(false)
  // Quien ya la vio en la beta no la vuelve a ver.
  useEffect(() => { if (leerPreferencia('hola') === '1' || leerPreferencia('hola-beta') === '1') return; const r = setTimeout(() => setVer(true), 2300); return () => clearTimeout(r) }, [])
  const cerrar = () => { setVer(false); guardarPreferencia('hola', '1') }
  const L = [['scan', '#e4b44a', 'Escanea tus cartas', 'De una en una o la hoja entera del álbum.'], ['trendingUp', '#34d399', 'Mira lo que valen', 'Tu colección, con el precio de cada día.'], ['arrowLeftRight', '#f16da4', 'Cambia y compra', 'Con la gente de PokeDoc y con las tiendas.']]
  return <Hoja abierta={ver} alCerrar={cerrar} pie={<Boton texto="¡Vamos!" onPress={cerrar} />}><View style={{ paddingHorizontal: M + 6, gap: 18, paddingBottom: 8 }}>
    <View style={{ alignItems: 'center', gap: 8 }}><Image source={require('../../recursos/mascota-saluda.webp')} style={{ width: 92, height: 146 }} contentFit="contain" /><Texto tipo="grande" centro>Esto es PokeDoc</Texto></View>
    {L.map(([i, c, a, b]) => <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><View style={{ width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: `${c}2b` }}><Icono nombre={i} tamano={24} color={c} /></View><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte">{a}</Texto><Texto tipo="chico" color="medio">{b}</Texto></View></View>)}
  </View></Hoja>
}
