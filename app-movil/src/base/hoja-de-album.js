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

// Una carta se parece a la suya un 0,75 o más; un bolsillo vacío, como mucho un 0,65 a la que sea. En medio, si no se
// lee nada, vacío: preguntar por un hueco cansa más que tocarlo si faltaba una.
export const huecoVacio = (x) => { const p = x.parecidas?.[0]?.parecido || 0; return !x.hay || p < 0.56 || (p < 0.68 && !(x.lineas || []).some((l) => /\d{1,3}\s*\/\s*\d{2,3}/.test(l.texto) || /[A-Za-zÀ-ÿ]{5,}|[ぁ-んァ-ヶー一-龯]{3,}/.test(l.texto))) }

// El idioma de las que no se han leído: el de la mayoría de su misma hoja (y las japonesas, japonés).
export function idiomaDeLaHoja(L, si = 'es') {
  const n = {}; for (const f of L) if (f?.carta && f.idiomaSeguro && f.idioma !== 'ja') n[f.idioma] = (n[f.idioma] || 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || si
}

// Dónde caen en un álbum. `H`: un bolsillo o null por hueco. Con la misma rejilla, cada una en su sitio de una página
// nueva (o de la que se diga); con otra, seguidas. Nunca pisa una carta que ya esté.
export function ponerHoja(cartas, H, { misma, porPagina, pagina = null, tope = 1080 }) {
  const C = [...(cartas || [])]; let fuera = 0
  let ultima = -1; C.forEach((b, i) => { if (b?.id) ultima = i })
  const nueva = Math.floor(ultima / porPagina) + 1, p = pagina ?? (nueva * porPagina < tope ? nueva : 0), desde = p * porPagina, libre = (i) => !C[i]?.id
  const meter = (i, b) => { if (i >= tope) { fuera++; return } while (C.length < i) C.push({}); C[i] = b }
  const sueltas = []
  H.forEach((b, i) => { if (!b) return; if (misma && libre(desde + i)) meter(desde + i, b); else sueltas.push(b) })
  let i = desde; for (const b of sueltas) { while (!libre(i)) i++; meter(i, b) }
  return { cartas: C, pagina: p, fuera }
}
