// LO PURO DE /admin → La app (tanda 1754): qué móvil es, con qué versión va y las cifras. Sin red ni página.

// Los iPhone dicen «iPhone16,1». Uno que no esté aquí sale con ese código: se añade y ya, sin sacar otra app.
const IPHONES = {
  '10,1': '8', '10,4': '8', '10,2': '8 Plus', '10,5': '8 Plus', '10,3': 'X', '10,6': 'X', '11,2': 'XS', '11,4': 'XS Max', '11,6': 'XS Max', '11,8': 'XR',
  '12,1': '11', '12,3': '11 Pro', '12,5': '11 Pro Max', '12,8': 'SE (2.ª)', '13,1': '12 mini', '13,2': '12', '13,3': '12 Pro', '13,4': '12 Pro Max',
  '14,2': '13 Pro', '14,3': '13 Pro Max', '14,4': '13 mini', '14,5': '13', '14,6': 'SE (3.ª)', '14,7': '14', '14,8': '14 Plus', '15,2': '14 Pro', '15,3': '14 Pro Max',
  '15,4': '15', '15,5': '15 Plus', '16,1': '15 Pro', '16,2': '15 Pro Max', '17,1': '16 Pro', '17,2': '16 Pro Max', '17,3': '16', '17,4': '16 Plus', '17,5': '16e',
  '18,1': '17 Pro', '18,2': '17 Pro Max', '18,3': '17', '18,4': 'Air',
}
// Samsung no dice su nombre de tienda, solo el código. Los de más uso: la letra del final cambia según el país.
const SAMSUNG = {
  S901: 'S22', S906: 'S22+', S908: 'S22 Ultra', S911: 'S23', S916: 'S23+', S918: 'S23 Ultra', S921: 'S24', S926: 'S24+', S928: 'S24 Ultra', S931: 'S25', S936: 'S25+', S938: 'S25 Ultra', S937: 'S25 Edge',
  G991: 'S21', G996: 'S21+', G998: 'S21 Ultra', G990: 'S21 FE', S711: 'S23 FE', S721: 'S24 FE', G980: 'S20', G981: 'S20 5G', G780: 'S20 FE', G781: 'S20 FE 5G', G973: 'S10', G975: 'S10+', G970: 'S10e',
  A145: 'A14', A146: 'A14 5G', A155: 'A15', A156: 'A15 5G', A165: 'A16', A166: 'A16 5G', A245: 'A24', A256: 'A25', A266: 'A26', A336: 'A33', A346: 'A34', A356: 'A35', A366: 'A36',
  A515: 'A51', A525: 'A52', A526: 'A52 5G', A528: 'A52s', A536: 'A53', A546: 'A54', A556: 'A55', A566: 'A56', A715: 'A71', A725: 'A72', A736: 'A73',
}
const MARCAS = { samsung: 'Samsung', xiaomi: 'Xiaomi', redmi: 'Redmi', poco: 'POCO', oppo: 'OPPO', oneplus: 'OnePlus', realme: 'realme', vivo: 'vivo', google: 'Google', motorola: 'Motorola', huawei: 'Huawei', honor: 'Honor', sony: 'Sony', nothing: 'Nothing', nokia: 'Nokia' }

export function nombreDeMovil(modelo, sistema) {
  const m = String(modelo || '').trim()
  if (!m || m === 'Sin nombre' || (sistema === 'iphone' && /^(phone|pad)$/i.test(m))) return ''
  const i = /^iPhone(\d+,\d+)$/.exec(m)
  if (i) return IPHONES[i[1]] ? `iPhone ${IPHONES[i[1]]}` : `iPhone (${i[1]})`
  if (/^iPad/i.test(m)) return 'iPad'
  const s = /\bSM-([A-Z]\d{3})/i.exec(m)
  if (s && SAMSUNG[s[1].toUpperCase()]) return `Samsung Galaxy ${SAMSUNG[s[1].toUpperCase()]}`
  const [marca, ...resto] = m.split(' ')
  return [MARCAS[marca.toLowerCase()] || marca[0].toUpperCase() + marca.slice(1), ...resto].join(' ')
}

// Antes de la 129 la app no decía nada; lo que se sabe sale del último fallo: «PokeDoc app 26 · motorola moto g22 android 12».
// Ese 26 es su número de dentro: el de la tienda va siempre 102 por delante.
export const PRIMERA = 129
export function leerAgente(agente) {
  const m = /^PokeDoc app (\d+) · (.*?)\s*\b(android|ios|ipados) ([\d.]+)$/i.exec(String(agente || '').trim())
  return m ? { numero: Number(m[1]) + 102, modelo: m[2], so: m[4] } : null
}

export function prepararFilas(filas) {
  const ultima = {}
  for (const f of filas) if (f.numero) ultima[f.sistema] = Math.max(ultima[f.sistema] || 0, f.numero)
  return filas.map((f) => {
    const a = f.numero ? null : leerAgente(f.agente), so = f.so || a?.so || ''
    return {
      ...f,
      nombre: f.display_name || f.username || 'Sin nombre',
      movil: nombreDeMovil(f.modelo || a?.modelo, f.sistema),
      sistemaTexto: `${f.sistema === 'iphone' ? 'iOS' : 'Android'} ${so}`.trim(),
      // La del fallo es la que tenía ese día y puede haber actualizado; más de la 128 no, que esa ya lo dice.
      version: f.numero ? String(f.numero) : a ? (a.numero < PRIMERA - 1 ? `${a.numero}–${PRIMERA - 1}` : String(a.numero)) : `${PRIMERA - 1} o antes`,
      sabida: Boolean(f.numero),
      // Quien no la dice va con una anterior a la 129; es vieja en cuanto alguien de su sistema tenga ya una que la diga.
      vieja: f.numero ? f.numero < ultima[f.sistema] : Boolean(ultima[f.sistema]),
      fallos: Number(f.fallos) || 0,
    }
  })
}

const SEMANA = 7 * 864e5
export function cifras(filas, ahora = Date.now()) {
  const personas = (L) => new Set(L.map((f) => f.user_id)).size
  return {
    personas: personas(filas),
    semana: personas(filas.filter((f) => ahora - Date.parse(f.ultima) < SEMANA)),
    android: personas(filas.filter((f) => f.sistema === 'android')),
    iphone: personas(filas.filter((f) => f.sistema === 'iphone')),
    viejas: personas(filas.filter((f) => f.vieja)),
  }
}

// Una barra por versión, de la más nueva a la más vieja; las que no se saben, juntas al final.
export function versiones(filas) {
  const m = new Map()
  for (const f of filas) { const k = `${f.sistema}-${f.sabida ? f.numero : 0}`; m.set(k, (m.get(k) || 0) + 1) }
  const total = filas.length || 1
  return [...m].map(([k, n]) => { const [s, v] = k.split('-'); return { sistema: s, numero: Number(v), n, parte: Math.round((n / total) * 100), nombre: `${s === 'iphone' ? 'iPhone' : 'Android'} ${Number(v) || `${PRIMERA - 1} o antes`}` } })
    .sort((a, b) => b.numero - a.numero || a.sistema.localeCompare(b.sistema))
}

export const FILTROS = [['todos', 'Todos'], ['android', 'Android'], ['iphone', 'iPhone'], ['vieja', 'Versión vieja'], ['fallos', 'Con fallos']]
export function filtrar(filas, filtro, texto) {
  const llano = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), t = llano(texto).trim().replace(/^@/, '')
  return filas.filter((f) => (filtro === 'todos' || f.sistema === filtro || (filtro === 'vieja' && f.vieja) || (filtro === 'fallos' && f.fallos)) && (!t || llano(`${f.nombre} ${f.username} ${f.movil} ${f.sistemaTexto} ${f.version}`).includes(t)))
}

// Los correos de un pegado cualquiera: separados por comas, líneas, puntos y comas o con el nombre delante.
export const correosDe = (texto) => [...new Set((String(texto || '').toLowerCase().match(/[^\s,;<>"'()]+@[^\s,;<>"'()]+\.[a-z]{2,}/g) || []))]
// `casados`: lo que devuelve la base. Tres montones; `lista` es la de personas con la app.
export function repartir(casados, lista) {
  const con = new Set(lista.map((f) => f.user_id)), r = { con: [], sin: [], nadie: [] }
  for (const x of casados) r[!x.user_id ? 'nadie' : con.has(x.user_id) ? 'con' : 'sin'].push(x)
  return r
}
