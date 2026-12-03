
import { dexDeCarta, dexExacto, BASE_DE_FORMA, spriteDeObjeto, OBJETOS_TCG } from './sprites-pokemon.js'
import { esAntepasadoDe } from './evoluciones.js'

import { normalizarNombre, claveDeCarta } from '../normalizar.js'
export { normalizarNombre }

function lineasDelMazo(parsed) {
  return [...(parsed?.pokemon || []), ...(parsed?.trainer || [])]
}

const claveDeRequisito = (n) => claveDeCarta(n).replace(/[‘’]/g, "'")
export function llevaLaCarta(lineas, requisito) {
  const numero = String(requisito?.numero ?? '')
  const set = String(requisito?.set ?? '').toUpperCase()
  const nombres = (requisito?.nombres || []).map(claveDeRequisito)
  const minimo = Math.max(1, Number(requisito?.minimo) || 1)

  let copias = 0
  for (const l of lineas) {
    const porNumero = set && numero && String(l.set ?? '').toUpperCase() === set && String(l.number ?? '') === numero
    const porNombre = nombres.length > 0 && nombres.includes(claveDeRequisito(l.name))
    if (!porNumero && !porNombre) continue
    // Una línea sin cantidad (un icono, una lista a medias) cuenta como una.
    copias += Math.max(1, Number(l.quantity ?? l.count) || 1)
    if (copias >= minimo) return true
  }
  return false
}

export function arquetipoDelCatalogo(parsed, catalogo) {
  const lineas = lineasDelMazo(parsed)
  if (!lineas.length) return null

  const candidatos = (catalogo || [])
    .filter((a) => a?.activo !== false && Array.isArray(a?.requiere) && a.requiere.length > 0)
    .filter((a) => a.requiere.every((req) => llevaLaCarta(lineas, req)))

  if (!candidatos.length) return null
  candidatos.sort((a, b) => b.requiere.length - a.requiere.length || String(a.id).localeCompare(String(b.id)))
  return candidatos[0]
}

function pesoDeNombre(nombre) {
  const n = String(nombre ?? '')
  if (/\bmega\b/i.test(n)) return 3
  if (/\bex\b|\bV\b|\bVMAX\b|\bVSTAR\b|\bGX\b/i.test(n)) return 2
  return 1
}

export function agruparPorLinea(pokemon) {
  const especie = (nombre) => {
    const dex = dexDeCarta(nombre) || null
    return dex && BASE_DE_FORMA.has(dex) ? BASE_DE_FORMA.get(dex) : dex
  }
  const conDex = (pokemon || []).map((l) => ({ linea: l, dex: especie(l.name) }))
  const grupos = []
  for (const carta of conDex) {
    const suyo = grupos.find((g) =>
      g.cartas.some(
        (c) =>
          (c.dex && carta.dex && c.dex === carta.dex) ||
          esAntepasadoDe(c.dex, carta.dex) ||
          esAntepasadoDe(carta.dex, c.dex)
      )
    )
    if (suyo) suyo.cartas.push(carta)
    else grupos.push({ cartas: [carta] })
  }
  for (const g of grupos) {
    g.copias = g.cartas.reduce((n, c) => n + (Number(c.linea.quantity) || 0), 0)
    const cabezas = g.cartas.filter((c) => !g.cartas.some((o) => esAntepasadoDe(c.dex, o.dex)))
    g.cabeza = (cabezas.length ? cabezas : g.cartas).sort(
      (a, b) =>
        pesoDeNombre(b.linea.name) - pesoDeNombre(a.linea.name) ||
        (Number(b.linea.quantity) || 0) - (Number(a.linea.quantity) || 0) ||
        String(a.linea.name).localeCompare(String(b.linea.name))
    )[0]
    g.peso = pesoDeNombre(g.cabeza.linea.name)
  }
  return grupos
}

const MOTORES = new Set([
  'bidoof', 'bibarel', 'lumineon', 'radiant greninja', 'squawkabilly',
  'fezandipiti', 'rotom', 'jirachi', 'lillie s clefairy',
  'budew', 'manaphy', 'cleffa', 'mimikyu', 'klefki',
])

function esMotor(nombre) {
  const n = normalizarNombre(nombre)
    .replace(/\b(ex|v|vmax|vstar|gx)\b/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return MOTORES.has(n)
}

function puntosDeLinea(g) {
  return g.copias + [0, 0, 5, 8][g.peso]
}

function gruposDeObjetos(trainer) {
  const vistos = new Map()
  for (const l of trainer || []) {
    if (!spriteDeObjeto(l.name)) continue
    const clave = spriteDeObjeto(l.name)
    const copias = Number(l.quantity) || 0
    const ya = vistos.get(clave)
    if (ya) {
      ya.copias += copias
      continue
    }
    const canonico = OBJETOS_TCG.find((o) => !o.alias && o.sprite === clave)?.nombre || l.name
    const linea = { ...l, name: canonico }
    vistos.set(clave, { cartas: [{ linea, dex: null }], cabeza: { linea, dex: null }, copias, peso: 1 })
  }
  return [...vistos.values()]
}

export function deducirIconos(parsed) {
  const grupos = [...agruparPorLinea(parsed?.pokemon || []), ...gruposDeObjetos(parsed?.trainer)]
  if (!grupos.length) return []

  const orden = [...grupos].sort(
    (a, b) =>
      puntosDeLinea(b) - puntosDeLinea(a) ||
      String(a.cabeza.linea.name).localeCompare(String(b.cabeza.linea.name))
  )

  const sinMotores = orden.filter((g) => !esMotor(g.cabeza.linea.name))
  const buenas = sinMotores.length ? sinMotores : orden

  const primera = buenas[0]
  const segunda = buenas.slice(1).find((g) => g.copias >= 2)

  return [primera, segunda]
    .filter(Boolean)
    .map((g) => ({ set: g.cabeza.linea.set, numero: g.cabeza.linea.number, nombre: g.cabeza.linea.name }))
}

function nombreDeducido(iconos) {
  return iconos.map((i) => i.nombre).filter(Boolean).join(' ') || 'Sin identificar'
}

export function arquetipoDeMazo(parsed, catalogo) {
  const delCatalogo = arquetipoDelCatalogo(parsed, catalogo)
  if (delCatalogo) {
    return {
      id: delCatalogo.id,
      nombre: delCatalogo.nombre,
      iconos: (delCatalogo.iconos || []).slice(0, 2),
      curado: true,
    }
  }
  const iconos = deducirIconos(parsed)
  if (esBasicBox(parsed)) return { id: null, nombre: 'Basic Box', iconos, curado: false }
  return { id: null, nombre: nombreDeducido(iconos), iconos, curado: false }
}

export function esBasicBox(parsed) {
  const grupos = agruparPorLinea(parsed?.pokemon || []).filter((g) => !esMotor(g.cabeza.linea.name))
  if (grupos.length < 6) return false
  const distintas = (g) => new Set(g.cartas.map((c) => normalizarNombre(c.linea.name))).size
  return grupos.every((g) => distintas(g) === 1 && g.copias <= 3 && !/\bmega\b/i.test(g.cabeza.linea.name))
}

export function claveDeArquetipo(arq) {
  if (!arq) return 'sin-mazo'
  return arq.id ? `a:${arq.id}` : `d:${normalizarNombre(arq.nombre)}`
}

export function dexesDeNombre(nombre) {
  const palabras = String(nombre ?? '').split(/\s+/).filter(Boolean)
  const dexes = []
  let i = 0
  while (i < palabras.length) {
    let casado = 0
    for (let largo = Math.min(4, palabras.length - i); largo >= 1; largo--) {
      const dex = dexExacto(palabras.slice(i, i + largo).join(' '))
      if (dex) {
        dexes.push(dex)
        casado = largo
        break
      }
    }
    i += casado || 1
  }
  const basesConForma = new Set(
    dexes.filter((d) => BASE_DE_FORMA.has(d) && BASE_DE_FORMA.get(d) !== d).map((d) => BASE_DE_FORMA.get(d))
  )
  return [...new Set(dexes)].filter((d) => !basesConForma.has(d) || BASE_DE_FORMA.get(d) !== d)
}

function firmaDeIconos(iconos) {
  const dexes = (iconos || []).flatMap((i) => dexesDeNombre(i?.nombre ?? i?.name))
  return dexes.length ? [...new Set(dexes)].sort((a, b) => a - b).join('-') : null
}

export function claveCanonicaDeMazo(clave, nombre, catalogo) {
  const c = String(clave ?? '')
  if (c.startsWith('a:')) return c
  const dexes = dexesDeNombre(nombre)
  if (!dexes.length) return c || `d:${normalizarNombre(nombre)}`
  const firma = [...dexes].sort((a, b) => a - b).join('-')
  const candidatos = (catalogo || [])
    .filter((a) => a?.activo !== false && firmaDeIconos(a.iconos) === firma)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
  return candidatos.length ? `a:${candidatos[0].id}` : `e:${firma}`
}
