// Una pantalla cerrada con la huella: hasta que se abre, no se pinta nada de lo que hay detrás.
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { useIsFocused } from '@react-navigation/native'
import { usarCerrojo } from '../base/cerrojo'
import { usarYo } from '../base/sesion'
import { usarTema } from '../base/tema'
import { Boton } from './base'
import { Icono } from './Icono'
import { Texto } from './Texto'

function Cerrada({ abrir }) {
  const t = usarTema(); const cerca = useIsFocused(); const ya = useRef(false)
  // La pregunta sale sola la primera vez que se mira; si dice que no, queda el botón.
  useEffect(() => { if (cerca && !ya.current) { ya.current = true; abrir() } }, [cerca])
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 30, paddingBottom: 140 }}>
    <View style={{ width: 104, height: 104, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre="lock" tamano={46} color="#e4b44a" /></View>
    <Texto tipo="grande" centro>Tu colección está cerrada</Texto>
    <Boton icono="unlock" texto="Abrirla" onPress={abrir} estilo={{ minWidth: 190 }} />
  </View>
}
export const conCerrojo = (Pantalla) => function ConCerrojo(p) {
  const c = usarCerrojo(); const yo = usarYo()
  return c.cerrada && yo ? <Cerrada abrir={c.abrir} /> : <Pantalla {...p} />
}
