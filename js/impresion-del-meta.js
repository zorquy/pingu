import { supabase } from './supabase.js'

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim()
const numeroPlano = (n) => String(n ?? '').trim().toLowerCase().replace(/^0+(?=\w)/, '')

export function masJugadas(filas, { seccion = null } = {}) {
  const suma = new Map()
  for (const f of filas || []) {
    if (seccion && f?.seccion && f.seccion !== seccion) continue
    const set = String(f?.set_codigo || '').trim().toUpperCase()
    const numero = numeroPlano(f?.numero)
    if (!f?.nombre || !set || !numero) continue
    const clave = `${plano(f.nombre)}|${set}|${numero}`
    const x = suma.get(clave) || { nombre: plano(f.nombre), set, numero: String(f.numero).trim(), mazos: 0 }
    x.mazos += Number(f.mazos) || 0
    suma.set(clave, x)
  }
  const mejor = new Map()
  for (const x of suma.values()) {
    const ya = mejor.get(x.nombre)
    if (!ya || x.mazos > ya.mazos) mejor.set(x.nombre, x)
  }
  return mejor
}

// La sección del meta de una carta del catálogo (null si no se sabe).
export const seccionDeCarta = (c) => ({ pokemon: 'pokemon', trainer: 'trainer', energy: 'energy' })[String(c?.category || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] || null

// La de un nombre, con la misma normalización que `masJugadas`.
export const laMasJugada = (mejor, nombre) => (nombre ? mejor?.get(plano(nombre)) || null : null)

// ¿Es esta carta (su código de colección y su número) ESA impresión?
export const esLaImpresion = (codigo, numero, buena) =>
  Boolean(codigo && buena) && String(codigo).toUpperCase() === buena.set && numeroPlano(numero) === numeroPlano(buena.numero)

export async function impresionesDelMeta(nombres, { dias = 60 } = {}) {
  const lista = [...new Set((nombres || []).filter(Boolean))]
  if (!lista.length) return []
  const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)
  const filas = await Promise.all(
    lista.map((nombre) =>
      supabase
        .from('meta_cartas_dia')
        .select('nombre,seccion,set_codigo,numero,mazos')
        .eq('nombre', nombre)
        .gte('dia', desde)
        .order('mazos', { ascending: false })
        .limit(300)
        .then(({ data, error }) => (error ? [] : data || []))
        .catch(() => [])
    )
  )
  return filas.flat()
}
