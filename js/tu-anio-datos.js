// «TU 2026» — LOS DATOS (tanda 1517). Todo sale de lo que ya lee la web y de
// tus propias filas, como el «Tu año» de Nochevieja (1288), sin migración:
// tus líneas con sus cartas (`lineasDeTodo` + `cartasPorClaves`), el precio de
// hoy de cada una por el MISMO camino que el Panel (`precioDeLinea` con los
// guardados y las versiones), la foto diaria del valor y lo de fuera de la
// colección. Lo que falle cuenta como «no se sabe» y esa historia no sale.
import { supabase } from './supabase.js'
import { getSession, getProfile } from './app.js'
import * as datos from './mi-coleccion/datos.js'
import { valorDeLinea } from './cardmarket.js'
import { resumenDelAnio, frenteAPokedoc, ANIO } from './tu-anio-puro.js'
import { comunidadDe } from './tu-anio-publico.js'

const nada = (p) => p.catch(() => null)

async function contarDelAnio(tabla, columna, campo, uid, anio) {
  const { count, error } = await supabase.from(tabla).select(columna, { count: 'exact', head: true })
    .eq(campo, uid).gte(columna, `${anio}-01-01T00:00:00+01:00`).lt(columna, `${anio + 1}-01-01T00:00:00+01:00`)
  if (error) throw error
  return count || 0
}

export async function datosDeTuAnio(anio = ANIO) {
  const s = await getSession().catch(() => null)
  const uid = s?.user?.id
  if (!uid) return null
  const [perfil, lineas, historico, numeros, mensajes, guias, torneos, comunidad] = await Promise.all([
    nada(getProfile(uid)),
    datos.lineasDeTodo(uid).catch(() => []),
    datos.valorHistorico(uid, 400).catch(() => []),
    nada(import('./retos-datos.js').then((m) => m.misNumeros(366))),
    nada(contarDelAnio('forum_posts', 'created_at', 'author_id', uid, anio)),
    nada(contarDelAnio('user_progress', 'read_at', 'user_id', uid, anio)),
    nada(contarDelAnio('tournament_registrations', 'registered_at', 'user_id', uid, anio)),
    // Las de todos (1519), para «Tú frente a PokeDoc».
    nada(comunidadDe(anio)),
  ])
  let cartas = new Map()
  let guardados = new Map()
  if (lineas.length) {
    const conVersion = [...new Set(lineas.filter((l) => l.variante && l.variante !== 'normal').map((l) => l.card_id))]
    const [c, g] = await Promise.all([
      datos.cartasPorClaves(lineas).catch(() => new Map()),
      datos.preciosGuardados(lineas.map((l) => l.card_id)).catch(() => new Map()),
      conVersion.length ? datos.versionesDeCartas(conVersion).catch(() => []) : null,
    ])
    cartas = c
    guardados = g
  }
  const busca = (l) => cartas.get(datos.claveDeLineaEnMercado(l)) || null
  const valorDe = (l) => valorDeLinea(l, datos.precioDeLinea(l, guardados)) || null
  const valorHoy = lineas.length ? Math.round(datos.valorDeLineas(lineas, guardados) * 100) / 100 : null
  const resumen = resumenDelAnio({
    anio, lineas, busca, valorDe, historico, valorHoy,
    extra: {
      retos: Number(numeros?.jugados) || null,
      mejorRacha: Number(numeros?.mejorRacha) || null,
      mensajes, guias, torneos,
      logros: Array.isArray(perfil?.achievements) ? perfil.achievements.length : null,
    },
  })
  return {
    ...resumen,
    frente: frenteAPokedoc(resumen, comunidad),
    usuario: perfil?.username || '',
    nombre: perfil?.display_name || perfil?.username || '',
    // Tres cartas del año para la portada: las que más valen (o las últimas).
    portada: portadaDe(lineas, busca, valorDe, anio),
  }
}

function portadaDe(lineas, busca, valorDe, anio) {
  const delAnio = lineas.filter((l) => String(l.created_at || '').startsWith(String(anio)))
  const base = delAnio.length >= 3 ? delAnio : lineas
  const vistas = new Set()
  return base
    .map((l) => ({ c: busca(l), v: valorDe(l) || 0 }))
    .filter((x) => x.c && !vistas.has(x.c.id) && vistas.add(x.c.id))
    .sort((a, b) => b.v - a.v)
    .slice(0, 3)
    .map((x) => x.c)
}
