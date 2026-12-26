// UNA CUENTA RECIÉN CREADA EN LA APP (1699). Entrar con Apple o con Google crea la cuenta sola, y en la app nadie le preguntaba el
// nombre: se quedaba en «Alguien», sin enlace propio y sin poder borrarse. La web lo pide en onboarding.html.
// Antes se pregunta si ya tenías otra: Apple puede dar un correo distinto, y quien se veía en una vacía creía haber perdido sus cartas.
import { useEffect, useState } from 'react'
import { TextInput, View } from 'react-native'
import { LETRA, M, usarTema } from '../base/tema'
import { quitarVacia, usarSesion } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { slugify, uniqueUsername } from '../puentes/app'
import { Boton } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { usarUnirApple } from './TuCuenta'

export const faltaNombre = ({ sesion, perfil, fresco }) => Boolean(sesion && fresco && perfil && perfil.id === sesion.user.id && perfil.tipo !== 'tienda' && !perfil.username)
// El nombre que trae Apple o Google. Un correo oculto de Apple son letras sueltas: no vale de nombre.
export function nombreSugerido(sesion) {
  const m = sesion?.user?.user_metadata || {}, correo = sesion?.user?.email || ''
  return String(m.full_name || m.name || (/privaterelay\.appleid\.com$/i.test(correo) ? '' : correo.split('@')[0])).trim().slice(0, 40)
}
export function Estrenar({ nav }) {
  const s = usarSesion(), { sesion, perfil, releer } = s, t = usarTema(), yo = sesion?.user?.id
  const [paso, setPaso] = useState('pregunta'), [nombre, setNombre] = useState(''), [edad, setEdad] = useState(false), [va, setVa] = useState(false), [luego, setLuego] = useState(null)
  const falta = faltaNombre(s), deApple = sesion?.user?.app_metadata?.provider === 'apple'
  // Nunca encima de la animación de arranque.
  const [arrancada, setArrancada] = useState(false); useEffect(() => { const r = setTimeout(() => setArrancada(true), 2600); return () => clearTimeout(r) }, [])
  useEffect(() => { if (!falta) return; setPaso(sesion.user.app_metadata?.provider === 'email' ? 'nombre' : 'pregunta'); setNombre(perfil.display_name || nombreSugerido(sesion)); setEdad(false) }, [falta, yo])
  const con = (f) => async () => { setVa(true); try { await f(); vibrar('bien') } catch (e) { vibrar('mal'); avisar(e.message, 'error') } setVa(false) }
  const quitar = con(async () => { try { await quitarVacia(yo) } catch (e) { if (e.conCartas) setPaso('nombre'); throw e } if (deApple) guardarPreferencia('unir-apple', '1'); nav.navigate('Entrar', { siempre: true }) })
  const guardar = con(async () => {
    const n = nombre.trim(), poner = async () => supabase.from('user_profiles').upsert({ id: yo, username: await uniqueUsername(n, yo), display_name: n, onboarding_completed: true })
    let { error } = await poner()
    if (error?.code === '23505') ({ error } = await poner()) // alguien cogió ese usuario en ese momento
    if (error) throw error
    supabase.auth.updateUser({ data: { edad_14_aceptada: new Date().toISOString() } }).catch(() => {})
    await releer(); avisar(`¡Hola, ${n}!`)
  })
  const pregunta = paso === 'pregunta', vale = nombre.trim().length > 1 && slugify(nombre).length > 1 && edad
  // Cerrarla es «ahora no»: vuelve a salir la próxima vez que se abra la app.
  return <Hoja abierta={falta && arrancada && luego !== yo} alCerrar={() => setLuego(yo)} pie={pregunta ? <View style={{ gap: 10 }}><Boton texto="Es mi primera vez" desactivado={va} onPress={() => setPaso('nombre')} /><Boton suave texto={va ? 'Un momento…' : 'Ya tenía cuenta'} desactivado={va} onPress={quitar} /></View> : <Boton texto={va ? 'Guardando…' : 'Empezar'} desactivado={va || !vale} onPress={guardar} />}>
    {pregunta ? <View style={{ paddingHorizontal: M + 6, paddingVertical: 14, alignItems: 'center', gap: 12 }}>
      <View style={{ width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7cbae42b' }}><Icono nombre="user" tamano={40} color="#7cbae4" /></View>
      <Texto tipo="grande" centro>Esta cuenta es nueva</Texto><Texto color="medio" centro>¿Ya tenías otra en PokeDoc? Tus cartas siguen en ella: quitamos esta y entras en la tuya.</Texto>
    </View> : <View style={{ paddingHorizontal: M, paddingVertical: 8, gap: 16 }}>
      <Texto tipo="grande">¿Cómo te llamas?</Texto>
      <View style={{ gap: 8 }}><TextInput value={nombre} onChangeText={setNombre} maxLength={40} autoCorrect={false} accessibilityLabel="Tu nombre en PokeDoc" placeholder="Tu nombre o tu apodo" placeholderTextColor={t.medio} style={{ height: 56, borderRadius: 18, paddingHorizontal: 18, fontSize: 18, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }} /><Texto tipo="nota" color="medio">{slugify(nombre) ? `pokedoc.es/usuario/${slugify(nombre)}` : 'Es lo que verán los demás'}</Texto></View>
      <Toque onPress={() => { vibrar('toque'); setEdad(!edad) }} accessibilityRole="checkbox" accessibilityState={{ checked: edad }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 }}><View style={{ width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: edad ? 0 : 2, borderColor: t.tenue, backgroundColor: edad ? '#0b8a60' : 'transparent' }}>{edad && <Icono nombre="check" tamano={18} color="#fff" />}</View><Texto estilo={{ flex: 1 }}>Tengo 14 años o más</Texto></Toque>
    </View>}
  </Hoja>
}
// Venías de quitar la vacía y ya has entrado en la tuya: se ofrece unir Apple ahí mismo. Dejarlo en Ajustes no servía: quien
// volvía a entrar con Apple se encontraba OTRA cuenta vacía (le pasó a PINGU, 1700).
export const tocaUnir = ({ sesion, perfil, fresco }, pendiente) => Boolean(pendiente && sesion && fresco && perfil?.id === sesion.user.id && perfil.username)
export function UnirAlEntrar() {
  const s = usarSesion(), [unir, va] = usarUnirApple(), [abierta, setAbierta] = useState(false), yo = s.sesion?.user?.id
  useEffect(() => { if (!tocaUnir(s, leerPreferencia('unir-apple') === '1')) return; const r = setTimeout(() => setAbierta(true), 900); return () => clearTimeout(r) }, [yo, s.fresco, s.perfil?.username])
  const fin = () => { guardarPreferencia('unir-apple', '0'); setAbierta(false) }
  // La hoja se quita antes: en el iPhone va por encima de todo y taparía la ventana de Apple. Si no sale bien, vuelve.
  const probar = async () => { setAbierta(false); await new Promise((r) => setTimeout(r, 450)); if (await unir()) fin(); else setAbierta(true) }
  return <Hoja abierta={abierta} alCerrar={fin} pie={<View style={{ gap: 10 }}><Boton texto={va ? 'Un momento…' : 'Unir Apple'} desactivado={va} onPress={probar} /><Boton suave texto="Ahora no" desactivado={va} onPress={fin} /></View>}>
    <View style={{ paddingHorizontal: M + 6, paddingVertical: 14, alignItems: 'center', gap: 12 }}>
      <View style={{ width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#34b67f2b' }}><Icono nombre="check" tamano={42} color="#34b67f" /></View>
      <Texto tipo="grande" centro>Ya estás en tu cuenta</Texto><Texto color="medio" centro>Une Apple y la próxima vez entrarás aquí con un toque.</Texto>
    </View>
  </Hoja>
}
