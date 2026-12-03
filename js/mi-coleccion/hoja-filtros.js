export const ORDEN_DE_LA_HOJA = [
  'mostrar', 'orden',
  'energia', 'rareza', 'tipo', 'fase', 'entrenador', 'version', 'precio', 'idioma',
  'raya',
  'expansion', 'serie', 'set', 'estado', 'ilustrador', 'gradeo', 'notas',
]

export const TITULO_DE_LA_HOJA = {
  mostrar: 'Mostrar',
  orden: 'Ordenar',
  energia: 'Tipo de energía',
  rareza: 'Rareza',
  tipo: 'Tipo de carta',
  fase: 'Fase',
  entrenador: 'Tipo de entrenador',
  version: 'Versión',
  precio: 'Precio',
  idioma: 'Idioma de tus copias',
  expansion: 'Expansión',
  serie: 'Serie',
  set: 'Expansión',
  estado: 'Estado',
  ilustrador: 'Ilustrador',
  gradeo: 'Gradeo',
  notas: 'Notas',
}

const CLAVE = { variante: 'version', category: 'tipo', types: 'energia', trainer_type: 'entrenador', rarity: 'rareza' }
export const claveEnLaHoja = (id) => CLAVE[id] || id
export const tituloEnLaHoja = (id, otro = '') => TITULO_DE_LA_HOJA[claveEnLaHoja(id)] || otro

const sitio = (e) => {
  const i = ORDEN_DE_LA_HOJA.indexOf(e?.dataset?.hoja)
  return i < 0 ? ORDEN_DE_LA_HOJA.length : i
}

export function meterEnLaHoja(cuerpo, html, { marca = '1' } = {}) {
  if (!cuerpo) return
  for (const viejo of cuerpo.querySelectorAll(`:scope > [data-hoja-pintado="${marca}"]`)) viejo.remove()
  const t = cuerpo.ownerDocument.createElement('template')
  t.innerHTML = html
  for (const nuevo of [...t.content.children]) {
    nuevo.dataset.hojaPintado = marca
    const p = sitio(nuevo)
    const antes = [...cuerpo.children].find((c) => sitio(c) > p)
    cuerpo.insertBefore(nuevo, antes || null)
  }
}
