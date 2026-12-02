// «TU 2026» — COMPARTIR (tanda 1518). La última historia acaba en «Compartir
// mi 2026»: la hoja de compartir de toda la web (Instagram en historia o
// publicación, y X) con la imagen en el marco de redes y dos interruptores
// que empiezan apagados (PINGU eligió lo recomendado):
//   · «Con euros»: el precio de tu carta más cara y lo que vale tu colección.
//     Sin él, ni la imagen ni el texto ni el enlace llevan un euro.
//   · «Mi enlace público»: guarda la foto de tu año y el texto lleva
//     pokedoc.es/tu-2026/<tú>; apagarlo la borra. Si ya lo tenías, sale
//     encendido.
// Entra por `import()` al pulsar: las historias no lo pagan.
import { getSession } from './app.js'
import { showToast } from './toast.js'
import { cadenaDeEscaneo } from './escaneo-carta.js'
import { filasDeImagen, textoDeCompartir, rutaPublica } from './tu-anio-puro.js'

const ORO = '#e4b44a'

// La entradilla de la apaisada, donde no caben las filas: «19 cartas ·
// Lickitung · tipo Dragón · Cazador de brillos».
const lineaCorta = (r) => [
  r.cartas > 0 ? `${r.cartas} ${r.cartas === 1 ? 'carta' : 'cartas'}` : '',
  r.pokemon?.nombre || '',
  r.energia ? `tipo ${r.energia.nombre}` : '',
  r.forma?.nombre || '',
].filter(Boolean).join(' · ')

// Las filas de cifras a la derecha de la carta: lo grande en la letra de los
// titulares y lo pequeño debajo, encogiendo lo que no cabe a lo ancho.
function pintarFilas(ctx, filas, { x, y, w, h }, marco) {
  if (!filas.length) return
  const alto = Math.min(h / filas.length, 170)
  const grande = Math.round(alto * 0.46)
  const pequeno = Math.round(alto * 0.22)
  let cy = y + (h - alto * filas.length) / 2
  ctx.save()
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  for (const f of filas) {
    let cuerpo = grande
    ctx.font = `800 ${cuerpo}px ${marco.TITULAR}`
    while (ctx.measureText(f.grande).width > w && cuerpo > 28) {
      cuerpo -= 4
      ctx.font = `800 ${cuerpo}px ${marco.TITULAR}`
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillText(f.grande, x, cy + grande)
    ctx.font = `500 ${pequeno}px ${marco.TEXTO}`
    ctx.fillStyle = '#cfe3f1'
    ctx.fillText(f.pequeno, x, cy + grande + pequeno * 1.4)
    cy += alto
  }
  ctx.restore()
}

export async function compartirTuAnio(r) {
  const [{ abrirHojaCompartir }, marco, { fotoParaElLienzo }, pub, s] = await Promise.all([
    import('./compartir-hoja.js'), import('./redes-marco.js'), import('./imagen-compartir.js'), import('./tu-anio-publico.js'), getSession().catch(() => null),
  ])
  const uid = s?.user?.id || null
  const usuario = r.usuario || ''
  const conEuros = Boolean(r.masCara?.precio || r.valor)
  const yaPublico = uid && usuario ? await pub.tengoPublico({ uid, anio: r.anio }).catch(() => false) : false
  // Lo encendido ahora: los dos interruptores se miran entre sí (cambiar los
  // euros con el enlace puesto vuelve a guardar la foto).
  const estado = { euros: false, enlace: yaPublico }
  const direccion = () => `https://pokedoc.es${rutaPublica(usuario)}`

  const carta = r.portada?.[0] || r.masCara?.carta || null
  let foto
  const imagen = async (formato, el = {}) => {
    await marco.prepararMarco()
    if (foto === undefined) foto = carta ? await fotoParaElLienzo(cadenaDeEscaneo(carta, null, 'high')) : null
    const lienzo = document.createElement('canvas')
    const apaisada = formato === 'apaisada'
    const { ctx, caja } = marco.pintarMarco(lienzo, {
      formato,
      acento: ORO,
      chapa: `Tu ${r.anio}`,
      titulo: `Mi ${r.anio} en *PokeDoc*`,
      // En la apaisada no caben las filas: van en la entradilla.
      entradilla: apaisada ? lineaCorta(r) : r.forma ? `Soy ${r.forma.nombre}. ${r.forma.frase}` : 'Mi año en cartas.',
      enlace: el.enlace && usuario ? `pokedoc.es/tu-2026/${usuario}` : 'pokedoc.es/tu-2026',
      linea: '¿Y el tuyo?',
      maxLineas: 2,
    })
    if (caja.h < 80) return lienzo
    if (apaisada || caja.w < caja.h) {
      if (foto) marco.tarjetaGirada(ctx, foto, { ...caja, angulo: 2, borde: 12 })
      return lienzo
    }
    const anchoCarta = foto ? Math.min(caja.w * 0.42, caja.h * 0.72) : 0
    if (foto) marco.tarjetaGirada(ctx, foto, { x: caja.x, y: caja.y, w: anchoCarta, h: caja.h, angulo: -2.4, borde: 12 })
    const x = caja.x + anchoCarta + (foto ? 48 : 0)
    pintarFilas(ctx, filasDeImagen(r, { euros: el.euros }), { x, y: caja.y, w: caja.x + caja.w - x, h: caja.h }, marco)
    return lienzo
  }

  const interruptores = []
  if (conEuros) {
    interruptores.push({
      id: 'euros', texto: 'Con euros', icono: 'coins',
      alCambiar: async (v) => {
        estado.euros = v
        if (estado.enlace) await pub.publicarTuAnio(r, { euros: v, uid }).catch(() => null)
      },
    })
  }
  if (uid && usuario) {
    interruptores.push({
      id: 'enlace', texto: 'Mi enlace público', icono: 'link', inicial: yaPublico,
      alCambiar: async (v) => {
        const ok = await (v ? pub.publicarTuAnio(r, { euros: estado.euros, uid }) : pub.retirarTuAnio({ uid, anio: r.anio })).catch(() => false)
        if (!ok) {
          showToast('No se ha podido cambiar tu enlace. La imagen sí se comparte.')
          return false
        }
        estado.enlace = v
        showToast(v ? `Tu año ya se ve en pokedoc.es/tu-2026/${usuario}` : 'Tu enlace ya no es público', 'success')
        return true
      },
    })
  }

  return abrirHojaCompartir({
    titulo: `Compartir tu ${r.anio}`,
    texto: (el) => textoDeCompartir(r, { euros: el.euros, enlace: el.enlace && usuario ? direccion() : '' }),
    imagen,
    nombre: `mi-${r.anio}-pokedoc`,
    opciones: { interruptores },
  })
}
