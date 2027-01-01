// UNA HOJA DE ÁLBUM ENTERA (tanda 1683): dónde está cada bolsillo en la foto, cuál está vacío y en qué página del álbum
// caen. Puro: se prueba sin cámara. Los números salen de medir hojas inventadas (`herramientas/escaner/hoja.py`).
const PROPORCION = 0.716
export const FORMAS = [{ id: '3x3', columnas: 3, filas: 3 }, { id: '2x2', columnas: 2, filas: 2 }, { id: '3x4', columnas: 4, filas: 3 }, { id: '4x4', columnas: 4, filas: 4 }]

// La rejilla que se dibuja sobre la cámara, en puntos de una vista de `ancho` × `alto`. La foto lleva la misma
// proporción que la vista, así que en partes de uno vale para las dos.
export function rejilla({ columnas, filas }, ancho, alto) {
  let w = (ancho * 0.94) / columnas, h = (w / PROPORCION) * 1.02
  if (h * filas > alto * 0.97) { const k = (alto * 0.95) / (h * filas); w *= k; h *= k }
  const x = (ancho - w * columnas) / 2, y = (alto - h * filas) / 2
  return Array.from({ length: filas * columnas }, (_, i) => ({ x: x + (i % columnas) * w, y: y + Math.floor(i / columnas) * h, w, h }))
}
export const enPartes = (c, ancho, alto) => [c.x / ancho, c.y / alto, c.w / ancho, c.h / alto]

// CON LA FOTO TORCIDA (1716): las que ya se han reconocido dicen dónde está de verdad la rejilla, y los demás huecos se
// vuelven a mirar ahí. `L[i]`: { p: lo que se parece, q: sus cuatro esquinas en puntos }, o nada. Medido con hojas
// torcidas (`pruebas: herramientas/medir-hojas`): del 69 % al 82 % de aciertos, y sin equivocarse. Da los huecos nuevos, o null si no
// hay cuatro de las que fiarse o si lo que sale no tiene sentido.
export const FIRME = 0.86
const BUENA = 0.75
const centro = (q) => [(q[0] + q[2] + q[4] + q[6]) / 4, (q[1] + q[3] + q[5] + q[7]) / 4]
const lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function encajar(L, R, { columnas }) {
  const w = R[0].w, C = L.map((x) => (x?.p >= BUENA && x.q?.length === 8 ? centro(x.q) : null))
  let U = C.map((c, i) => (c ? i : -1)).filter((i) => i >= 0); if (U.length < 4) return null
  const en = (i) => [i % columnas, Math.floor(i / columnas), 1]
  let M
  for (;;) {
    M = minimos(U.map(en), U.map((i) => C[i])); if (!M) return null
    const E = U.map((i) => lejos(por(M, en(i)), C[i])), peor = E.indexOf(Math.max(...E))
    if (E[peor] <= w * 0.14 || U.length <= 4) break
    U = U.filter((_, k) => k !== peor)
  }
  const S = U.map((i) => { const q = L[i].q; return Math.max(Math.hypot(q[2] - q[0], q[3] - q[1]), Math.hypot(q[6] - q[0], q[7] - q[1]) * PROPORCION) / 0.9 }).sort((a, b) => a - b)
  const an = S[S.length >> 1], al = (an / PROPORCION) * 1.02
  const N = R.map((c, i) => { const [x, y] = por(M, en(i)); return { x: x - an / 2, y: y - al / 2, w: an, h: al } })
  return N.some((c, i) => !Number.isFinite(c.x + c.y) || lejos([c.x + an / 2, c.y + al / 2], [R[i].x + R[i].w / 2, R[i].y + R[i].h / 2]) > w * 1.7) ? null : N
}
const por = (M, [a, b, c]) => M.map((m) => m[0] * a + m[1] * b + m[2] * c)
// Mínimos cuadrados de tres incógnitas, por Cramer. Null si las cartas están todas en la misma fila o columna.
function minimos(A, B) {
  const n = (f) => A.reduce((s, a, k) => s + f(a, B[k]), 0), G = [0, 1, 2].map((i) => [0, 1, 2].map((j) => n((a) => a[i] * a[j])))
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  const D = det(G); if (Math.abs(D) < 1e-6) return null
  return [0, 1].map((e) => { const v = [0, 1, 2].map((i) => n((a, b) => a[i] * b[e])); return [0, 1, 2].map((k) => det(G.map((f, i) => f.map((x, j) => (j === k ? v[i] : x)))) / D) })
}
// La misma carta leída desde dos huecos: se queda en el que la tiene más centrada. Da los huecos que la pierden.
export function repetidas(L, R) {
  const fuera = new Set(), d = (i) => lejos(centro(L[i].q), [R[i].x + R[i].w / 2, R[i].y + R[i].h / 2])
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i]?.q && L[j]?.q && !fuera.has(i) && !fuera.has(j) && lejos(centro(L[i].q), centro(L[j].q)) < R[0].w * 0.35) fuera.add(d(i) > d(j) ? i : j)
  return fuera
}

// Una carta se parece a la suya un 0,75 o más; un bolsillo vacío, como mucho un 0,65 a la que sea. En medio, si no se
// lee nada, vacío: preguntar por un hueco cansa más que tocarlo si faltaba una.
export const huecoVacio = (x) => { const p = x.parecidas?.[0]?.parecido || 0; return !x.hay || p < 0.56 || (p < 0.68 && !(x.lineas || []).some((l) => /\d{1,3}\s*\/\s*\d{2,3}/.test(l.texto) || /[A-Za-zÀ-ÿ]{5,}|[ぁ-んァ-ヶー一-龯]{3,}/.test(l.texto))) }

// El idioma de las que no se han leído: el de la mayoría de su misma hoja (y las japonesas, japonés).
export function idiomaDeLaHoja(L, si = 'es') {
  const n = {}; for (const f of L) if (f?.carta && f.idiomaSeguro && f.idioma !== 'ja') n[f.idioma] = (n[f.idioma] || 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || si
}

// Dónde caen en un álbum. `H`: un bolsillo o null por hueco. Con la misma rejilla, cada una en su sitio de una página
// nueva (o de la que se diga); con otra, seguidas. Nunca pisa una carta que ya esté ni, si se puede, una imagen (`tapa`, 1763).
export function ponerHoja(cartas, H, { misma, porPagina, pagina = null, tope = 1080, tapa = () => false }) {
  const C = [...(cartas || [])]; let fuera = 0
  let ultima = -1; C.forEach((b, i) => { if (b?.id) ultima = i })
  let nueva = Math.floor(ultima / porPagina) + 1
  const conImagen = (p) => Array.from({ length: porPagina }, (_, k) => p * porPagina + k).some(tapa); while (nueva * porPagina < tope && conImagen(nueva)) nueva++
  const p = pagina ?? (nueva * porPagina < tope ? nueva : 0), desde = p * porPagina, libre = (i) => !C[i]?.id
  const meter = (i, b) => { if (i >= tope) { fuera++; return } while (C.length < i) C.push({}); C[i] = b }
  const sueltas = []
  H.forEach((b, i) => { if (!b) return; if (misma && libre(desde + i)) meter(desde + i, b); else sueltas.push(b) })
  let i = desde; for (const b of sueltas) { while (!libre(i) || tapa(i)) i++; meter(i, b) }
  return { cartas: C, pagina: p, fuera }
}
