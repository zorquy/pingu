// «TU 2026» — COMPARTIR (tanda 1518). La última historia acaba en «Compartir
// mi 2026»: la hoja de compartir de toda la web (Instagram en historia o
// publicación, y X) con la imagen en el marco de redes y dos interruptores
// que empiezan apagados (PINGU eligió lo recomendado):
//   · «Con euros»: lo que vale tu colección (en el póster de la 1579, una línea bajo
//     tu número). Sin él, ni la imagen ni el texto ni el enlace llevan un euro.
//   · «Mi enlace público»: guarda la foto de tu año y el texto lleva
//     pokedoc.es/tu-2026/<tú>; apagarlo la borra. Si ya lo tenías, sale
//     encendido.
// Entra por `import()` al pulsar: las historias no lo pagan.
import { getSession } from './app.js'
import { showToast } from './toast.js'
import { cadenaDeEscaneo } from './escaneo-carta.js'
import { textoDeCompartir, rutaPublica } from './tu-anio-puro.js'

// La imagen es el póster de la 1579 (js/tu-anio-imagen.js): tu número, tus cinco cartas
// del año, tu Pokémon, tu energía, tu forma y tus meses. Una sola, en las tres medidas.
const ARTE = (dex) => [
  `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${dex}.png`,
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`,
]

export async function compartirTuAnio(r) {
  const [{ abrirHojaCompartir, estamparInvitacion }, marco, { fotoParaElLienzo, cargarImagen }, pub, s, poster, { icons }] = await Promise.all([
    import('./compartir-hoja.js'), import('./redes-marco.js'), import('./imagen-compartir.js'), import('./tu-anio-publico.js'), getSession().catch(() => null),
    import('./tu-anio-imagen.js'), import('./icons.js'),
  ])
  const uid = s?.user?.id || null
  const usuario = r.usuario || ''
  const conEuros = Boolean(r.masCara?.precio || r.valor)
  const yaPublico = uid && usuario ? await pub.tengoPublico({ uid, anio: r.anio }).catch(() => false) : false
  // Lo encendido ahora: los dos interruptores se miran entre sí (cambiar los
  // euros con el enlace puesto vuelve a guardar la foto).
  const estado = { euros: false, enlace: yaPublico }
  const direccion = () => `https://pokedoc.es${rutaPublica(usuario)}`

  // Las piezas se cargan una vez y valen para las tres medidas.
  let piezas = null
  const cargarPiezas = async () => {
    const cartas = (r.abanico?.length ? r.abanico : r.portada || []).slice(0, 5)
    const [fotos, pokemon, energia, forma] = await Promise.all([
      Promise.all(cartas.map((c) => fotoParaElLienzo(cadenaDeEscaneo(c, null, 'high')).catch(() => null))),
      r.pokemon?.dex ? fotoParaElLienzo(ARTE(r.pokemon.dex)).catch(() => null) : null,
      r.energia?.letra ? cargarImagen(`/assets/energias-redondas/${r.energia.letra}.svg`).catch(() => null) : null,
      r.forma?.icono && icons[r.forma.icono] ? poster.iconoComoImagen(icons[r.forma.icono](96)) : null,
    ])
    return { cartas: fotos, pokemon, energia, forma }
  }
  const imagen = async (formato, el = {}) => {
    await marco.prepararMarco()
    if (!piezas) piezas = await cargarPiezas()
    const invitar = el.invita?.qr && el.invita?.corto ? (ctx, sitio) => estamparInvitacion(ctx, { ...sitio, invita: el.invita }) : null
    return poster.pintarPoster(document.createElement('canvas'), r, { formato, piezas, el, marco, invitar })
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
    // La historia de 1080×1920 la dibuja el póster entero (1579), no la vertical encima.
    historiaPropia: true,
    nombre: `mi-${r.anio}-pokedoc`,
    opciones: { interruptores },
  })
}
