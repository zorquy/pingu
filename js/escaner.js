// /escaner?para=… (tanda 1687): la dirección del QR del ordenador. La cámara la abre en el navegador del
// móvil, y desde aquí se pasa a la app, que es la que tiene el escáner.
import { icons } from './icons.js'
import { codigoBueno } from './mi-coleccion/escaner-puente.js'

const para = codigoBueno(new URLSearchParams(location.search).get('para'))
const caja = document.getElementById('esCaja')
const movil = matchMedia('(pointer: coarse)').matches
caja.innerHTML = movil
  ? `<span class="es-dibujo" aria-hidden="true">${icons.scan(56)}</span><h1>${para ? 'Escanea para tu ordenador' : 'El escáner de PokeDoc'}</h1>
     <p>${para ? 'Las cartas que pases por la cámara van saliendo en el ordenador.' : 'Apunta a una carta y te dice cuál es y cuánto vale.'}</p>
     <a class="btn btn-primary" href="es.pokedoc.app://escaner${para ? `?para=${para}` : ''}">Abrir la app</a>
     <small>Hace falta tener instalada la app de PokeDoc.</small>`
  : `<span class="es-dibujo" aria-hidden="true">${icons.scan(56)}</span><h1>El escáner va en el móvil</h1><p>En el ordenador se abre desde tu colección, con un código que lees con el móvil.</p><a class="btn btn-primary" href="/mi-coleccion">Ir a mi colección</a>`
caja.removeAttribute('aria-busy')
