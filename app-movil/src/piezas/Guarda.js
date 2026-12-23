// Si una pantalla falla al pintarse, falla ella y no la app. Casi siempre es algo guardado con una
// forma vieja: se tira lo guardado y se vuelve a pintar; si aun así falla, se dice.
import { Component } from 'react'
import { View } from 'react-native'
import { cliente } from '../base/datos'
import { apuntarFallo } from '../base/fallos'
import { Vacio } from './base'

export class Guarda extends Component {
  state = { mal: false }
  veces = 0
  static getDerivedStateFromError() { return { mal: true } }
  componentDidCatch(e) {
    apuntarFallo(e, this.props.nombre)
    if (this.veces++ < 1) this.otra()
  }
  otra = () => { cliente.removeQueries(); this.setState({ mal: false }) }
  render() {
    return this.state.mal ? <View style={{ flex: 1, justifyContent: 'center' }}><Vacio icono="alertTriangle" titulo="Esta pantalla ha fallado" texto="Ya nos ha llegado el aviso." boton="Volver a probar" onPress={this.otra} /></View> : this.props.children
  }
}
