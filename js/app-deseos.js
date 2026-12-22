// LO QUE QUIERES Y LO QUE DAS (tanda 1654, solo en la app). En la web es una rejilla de tres
// con su explicación debajo. Aquí, arriba, lo único que se viene a mirar —cuántas te puede dar
// alguien ahora mismo— y las cartas de dos en dos, con quién la da escrito encima.
import { vigilar, poner } from './app-vistas.js'

export function tituloDeDeseos(lado, n, con) {
  const cartas = `${n} ${n === 1 ? 'carta' : 'cartas'}`
  if (lado === 'quiero') return con > 0 ? (con === n ? (n === 1 ? 'La tienes a tu alcance' : `Las ${n}, a tu alcance`) : `${con} de ${n}, a tu alcance`) : `Buscas ${cartas}`
  return con > 0 ? (con === n ? (n === 1 ? 'Alguien la busca' : `Alguien busca las ${n}`) : `Alguien busca ${con} de ${n}`) : `Das ${cartas}`
}
export function lineaDeDeseos(lado, con, suma) {
  const que = lado === 'quiero'
    ? (con > 0 ? 'Alguien las da ahora mismo' : con === 0 ? 'Nadie las da todavía' : '')
    : (con > 0 ? 'Toca quién y propón el cambio' : con === 0 ? 'Nadie las busca todavía' : '')
  return [que, suma && `${suma} en total`].filter(Boolean).join(' · ')
}
export const quienLaTiene = (lado, cuantos, nombre) => (cuantos === 1 && nombre ? `${lado === 'quiero' ? 'La da' : 'La busca'} ${nombre}` : `${lado === 'quiero' ? 'La dan' : 'La buscan'} ${cuantos}`)

export function montarDeseos(win) {
  const doc = win.document
  for (const [lado, idPanel, idRejilla] of [['quiero', 'mcQuieroPanel', 'mcQuieroRejilla'], ['doy', 'mcDoyPanel', 'mcDoyRejilla']]) {
    const panel = doc.getElementById(idPanel)
    vigilar(win, panel, () => {
      const r = doc.getElementById(idRejilla)
      let t = panel.parentElement.querySelector(`.app-des-cab[data-lado="${lado}"]`)
      if (!r) { t?.remove(); return }
      if (!t) {
        t = doc.createElement('header')
        t.className = 'app-des-cab'
        t.dataset.lado = lado
        t.innerHTML = '<h2></h2><p></p>'
        // Encima de los mandos, que en «Quiero» van fuera de su panel.
        const alta = lado === 'quiero' && doc.getElementById('mcDeseoAlta')
        if (alta && alta.parentElement === panel.parentElement) alta.before(t)
        else panel.prepend(t)
      }
      const con = r.dataset.con === '' ? null : Number(r.dataset.con)
      for (const [sel, texto] of [['h2', tituloDeDeseos(lado, Number(r.dataset.n), con)], ['p', lineaDeDeseos(lado, con, r.dataset.suma)]]) {
        const e = t.querySelector(sel)
        if (e.textContent !== texto) e.textContent = texto
      }
      for (const b of r.querySelectorAll('.mc-deseo-quien[data-quien]')) {
        const cuantos = Number(/\d+/.exec(b.getAttribute('aria-label') || '')?.[0]) || 1
        const texto = quienLaTiene(lado, cuantos, b.dataset.quien)
        if (b.dataset.app !== texto) b.dataset.app = texto
      }
      poner(r, 'app-de-dos', true)
    })
  }
}
