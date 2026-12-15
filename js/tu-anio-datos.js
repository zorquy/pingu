import { supabase } from './supabase.js'
import { getSession, getProfile } from './app.js'
import * as datos from './mi-coleccion/datos.js'
import { valorDeLinea } from './cardmarket.js'
import { resumenDelAnio, frenteAPokedoc, ANIO } from './tu-anio-puro.js'
import { comunidadDe } from './tu-anio-publico.js'

const nada = (p) => p.catch(() => null)
// Una pieza secundaria (la portada, «tú frente a PokeDoc») no puede tumbar el año
// entero (1577): si falla, sale sin ella.
const sinTumbar = (f, porDefecto = null) => { try { return f() } catch { return porDefecto } }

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
    // Sin `.catch`: si no se pueden leer tus cartas, es un fallo, no «aún no hay cartas» (1577).
    datos.lineasDeTodo(uid),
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
  // Una línea rara (un precio a medias, una versión sin fila) cuenta como sin precio o sin
  // carta: no tumba el año de nadie (1577).
  const busca = (l) => sinTumbar(() => cartas.get(datos.claveDeLineaEnMercado(l)) || null)
  const valorDe = (l) => sinTumbar(() => valorDeLinea(l, datos.precioDeLinea(l, guardados)) || null)
  const valorHoy = lineas.length ? sinTumbar(() => Math.round(datos.valorDeLineas(lineas, guardados) * 100) / 100) : null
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
    frente: sinTumbar(() => frenteAPokedoc(resumen, comunidad)),
    usuario: perfil?.username || '',
    nombre: perfil?.display_name || perfil?.username || '',
    // Tres cartas del año para la portada: las que más valen (o las últimas).
    portada: sinTumbar(() => portadaDe(lineas, busca, valorDe, anio), []),
    // Las cinco del año para el abanico del póster de compartir (1579).
    abanico: sinTumbar(() => portadaDe(lineas, busca, valorDe, anio, 5), []),
  }
}

function portadaDe(lineas, busca, valorDe, anio, cuantas = 3) {
  const delAnio = lineas.filter((l) => String(l.created_at || '').startsWith(String(anio)))
  const base = delAnio.length >= Math.min(3, cuantas) ? delAnio : lineas
  const vistas = new Set()
  return base
    .map((l) => ({ c: busca(l), v: valorDe(l) || 0 }))
    .filter((x) => x.c && !vistas.has(x.c.id) && vistas.add(x.c.id))
    .sort((a, b) => b.v - a.v)
    .slice(0, cuantas)
    .map((x) => x.c)
}
