// Compartir un logro o una subida de nivel (873). Entra por `import()`
// desde la celebración (gamification.js), que la baja todo el mundo y no
// tiene por qué cargar la hoja ni el lienzo hasta que alguien pulsa.
//
// Los textos son puros, para probarlos en Node; los emojis van a
// propósito (568): es lo que se pega fuera, no la interfaz.
export const ENLACE = 'pokedoc.es'

export function textoDeLogro({ titulo, descripcion = '' }) {
  return [`🏅 Logro desbloqueado en PokeDoc: ${titulo}`, ...(descripcion ? [descripcion] : []), ENLACE].join('\n')
}

export function textoDeNivel({ nivel }) {
  return [`⬆️ He subido de nivel en PokeDoc: ahora soy ${nivel}`, ENLACE].join('\n')
}

async function abrir({ titulo, texto, nombre, imagen }) {
  const { abrirHojaCompartir } = await import('./compartir-hoja.js')
  return abrirHojaCompartir({
    titulo,
    texto,
    nombre,
    imagen: async (formato) => {
      const { pintarResultadoReto } = await import('./reto-imagen.js')
      return pintarResultadoReto(document.createElement('canvas'), { invitacion: '¿Te apuntas?', seccion: 'comunidad', lema: 'La app web del Pokémon TCG en español', ...imagen, enlace: ENLACE, formato })
    },
  })
}

// El diploma de un tema (1591): los logros `cursos_tema` se comparten como
// diploma, con el tema en grande.
export const esDeTema = (logro) => logro?.condition?.type === 'cursos_tema'
export const temaDelLogro = (logro) => String(logro?.title || '').replace(/^[^:]*:\s*/, '').trim()
export function textoDeDiploma(logro) {
  return [`🎓 He completado todos los cursos de «${temaDelLogro(logro)}» en PokeDoc`, ENLACE].join('\n')
}

export function compartirLogro(logro) {
  if (esDeTema(logro)) {
    return abrir({
      titulo: 'Diploma',
      texto: textoDeDiploma(logro),
      nombre: `diploma-${String(logro.condition?.tema || 'tema').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      imagen: { arriba: 'PokeDoc · cursos', titulo: 'Diploma · tema completado', cuenta: temaDelLogro(logro), detalle: 'Todos los cursos del tema, hechos', seccion: 'aprender' },
    })
  }
  return abrir({
    titulo: 'Logro desbloqueado',
    texto: textoDeLogro({ titulo: logro.title, descripcion: logro.description || '' }),
    nombre: `logro-${String(logro.id || 'pokedoc').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    imagen: { arriba: 'PokeDoc · logros', titulo: 'Logro desbloqueado', cuenta: logro.title, detalle: logro.description || '' },
  })
}

export function compartirNivel(nivel) {
  return abrir({
    titulo: 'Nuevo nivel',
    texto: textoDeNivel({ nivel }),
    nombre: `nivel-${String(nivel).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    imagen: { arriba: 'PokeDoc · niveles', titulo: 'He subido de nivel', cuenta: nivel, detalle: '' },
  })
}
