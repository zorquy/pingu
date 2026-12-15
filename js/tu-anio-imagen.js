// «TU 2026» — LA IMAGEN DE COMPARTIR, EL PÓSTER (tanda 1579). PINGU eligió la B de
// «Una imagen que dé ganas de compartir»: «no hablas de la carta más cara, sino de
// cuántas cartas tienes, tu Pokémon, tu tipo, tu forma de coleccionar y el gráfico de
// cuándo». Tu número de cartas en gigante, un abanico con tus cinco cartas del año que
// más valen, tres chapas (Pokémon, energía, forma) y tus meses en barras, sobre el color
// de tu energía. Una sola imagen en tres medidas: la historia de 1080×1920 (la dibuja
// esta pantalla, `historiaPropia`), la publicación de 1080×1350 y la apaisada de X.
// Sin `ctx.filter` (1578): Safari no lo aplica.
import { redondeado } from './imagen-compartir.js'
import { MESES } from './tu-anio-puro.js'

// El degradado de cada energía: oscuro arriba, el color en medio, más claro abajo.
const PALETAS = {
  P: ['#2a0f55', '#6d33d6', '#a24fe0'],
  R: ['#3f0b05', '#b0301a', '#ea6a26'],
  W: ['#061d44', '#1c58b8', '#2f8fe0'],
  G: ['#0a2c16', '#1d7337', '#3aa552'],
  L: ['#3a2800', '#a87a00', '#dba60f'],
  F: ['#361806', '#86461a', '#c27a33'],
  D: ['#05141a', '#123a44', '#1f5a66'],
  M: ['#181d24', '#45505e', '#7a8696'],
  N: ['#1d1804', '#66550f', '#a88d22'],
  C: ['#1a1d24', '#474e5c', '#7b8394'],
  Y: ['#360a27', '#a3357b', '#de5fa6'],
}
const MARCA = ['#0b1219', '#13324a', '#1e5175']
const ORO = '#ffe08a'
const TITULAR = 'Outfit, Inter, sans-serif'
const TEXTO = 'Inter, sans-serif'
const entero = (n) => Number(n || 0).toLocaleString('es-ES')

// Cada medida, sus sitios. La historia deja libres arriba y abajo lo que tapa Instagram.
const MEDIDAS = {
  larga: { W: 1080, H: 1920, arriba: 170, x: 72, numero: 320, sub: 52, carta: 265, centro: 310, abanicoAlto: 460, chapaAlto: 236, icono: 122, barras: 110, pie: 'abajo' },
  historia: { W: 1080, H: 1350, arriba: 60, x: 64, numero: 230, sub: 42, carta: 200, centro: 232, abanicoAlto: 345, chapaAlto: 196, icono: 96, barras: 64, pie: 'abajo' },
  apaisada: { W: 1200, H: 630, arriba: 44, x: 56, numero: 170, sub: 32, carta: 150, centro: 176, abanicoAlto: 300, chapaAlto: 0, icono: 0, barras: 0, pie: 'lado' },
}

function fondo(ctx, W, H, letra) {
  const [a, b, c] = PALETAS[letra] || MARCA
  const g = ctx.createLinearGradient(0, 0, W * 0.35, H)
  g.addColorStop(0, a)
  g.addColorStop(0.5, b)
  g.addColorStop(1, c)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // Un brillo arriba a la derecha, para que no sea un degradado plano.
  const r = ctx.createRadialGradient(W * 0.85, H * 0.12, 0, W * 0.85, H * 0.12, Math.max(W, H) * 0.55)
  r.addColorStop(0, 'rgba(255,255,255,0.16)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = r
  ctx.fillRect(0, 0, W, H)
}

// El texto más grande que quepa en `ancho`, sin bajar de `minimo`.
function ajustar(ctx, texto, { cuerpo, minimo, ancho, peso = 800, fuente = TITULAR }) {
  let c = cuerpo
  ctx.font = `${peso} ${c}px ${fuente}`
  while (ctx.measureText(texto).width > ancho && c > minimo) {
    c -= 4
    ctx.font = `${peso} ${c}px ${fuente}`
  }
  return c
}

function cabecera(ctx, m, marco, anio) {
  const lado = Math.round(m.W > 1100 ? 48 : 58)
  marco.pintarLogo(ctx, m.x, m.arriba, lado)
  marco.palabraMarca(ctx, { x: m.x + lado + 16, y: m.arriba + lado * 0.76, cuerpo: Math.round(lado * 0.82) })
  marco.chapa(ctx, `Tu ${anio}`, { x: m.W - m.x, y: m.arriba + 4, cuerpo: Math.round(lado * 0.5), fondo: '#e4b44a', color: '#241703', derecha: true })
}

// Las cinco del año, en abanico: las de fuera giradas y más abajo, la del medio encima.
function abanico(ctx, fotos, { cx, y, carta, centro, alto }) {
  const lista = fotos.filter(Boolean).slice(0, 5)
  if (!lista.length) return
  const mitad = (lista.length - 1) / 2
  const orden = lista.map((f, k) => ({ f, i: k - mitad })).sort((a, b) => Math.abs(b.i) - Math.abs(a.i))
  const paso = carta * 0.6
  for (const { f, i } of orden) {
    const w = i === 0 ? centro : carta
    const h = w / 0.716
    const x = cx + i * paso
    const top = y + (i === 0 ? 0 : (centro - carta) * 0.5) + i * i * carta * 0.065
    ctx.save()
    ctx.translate(x, top + h / 2)
    ctx.rotate((i * 9 * Math.PI) / 180)
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 18
    ctx.fillStyle = '#1b1b1b'
    redondeado(ctx, -w / 2, -h / 2, w, h, w * 0.05)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    redondeado(ctx, -w / 2, -h / 2, w, h, w * 0.05)
    ctx.clip()
    ctx.drawImage(f, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
  void alto
}

function chapas(ctx, items, { x, y, ancho, alto, icono }) {
  const hueco = 26
  const w = (ancho - hueco * (items.length - 1)) / items.length
  items.forEach((it, k) => {
    const cx = x + k * (w + hueco)
    ctx.save()
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    redondeado(ctx, cx, y, w, alto, 34)
    ctx.fill()
    // El círculo del icono.
    const r = icono / 2
    const ox = cx + w / 2
    const oy = y + 22 + r
    ctx.beginPath()
    ctx.arc(ox, oy, r, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    ctx.fill()
    if (it.img) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(ox, oy, r, 0, Math.PI * 2)
      ctx.clip()
      const t = it.lleno ? icono : icono * 0.78
      ctx.drawImage(it.img, ox - t / 2, oy - t / 2, t, t)
      ctx.restore()
    } else {
      // Sin su dibujo (no cargó), la inicial: el hueco nunca se queda vacío.
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.font = `800 ${Math.round(icono * 0.5)}px ${TITULAR}`
      ctx.fillText(String(it.grande || '?').charAt(0).toUpperCase(), ox, oy + icono * 0.18)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#ffffff'
    const c = ajustar(ctx, it.grande, { cuerpo: Math.round(alto * 0.19), minimo: 24, ancho: w - 24 })
    ctx.fillText(it.grande, ox, oy + r + 14 + c * 0.9)
    ctx.font = `500 ${Math.round(alto * 0.115)}px ${TEXTO}`
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText(it.pequeno, ox, oy + r + 14 + c * 0.9 + alto * 0.15, w - 20)
    ctx.restore()
  })
}

function barras(ctx, meses, { cx, y, alto }) {
  if (!meses?.some((n) => n > 0)) return 0
  const max = Math.max(...meses)
  const ancho = 56
  const hueco = 14
  const total = 12 * ancho + 11 * hueco
  const x0 = cx - total / 2
  ctx.save()
  meses.forEach((n, k) => {
    const h = Math.max(6, (n / max) * alto)
    ctx.fillStyle = n === max ? ORO : 'rgba(255,255,255,0.35)'
    redondeado(ctx, x0 + k * (ancho + hueco), y + alto - h, ancho, h, 10)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    ctx.font = `700 24px ${TEXTO}`
    ctx.textAlign = 'center'
    ctx.fillText(MESES[k][0].toUpperCase(), x0 + k * (ancho + hueco) + ancho / 2, y + alto + 34)
  })
  ctx.restore()
  return alto + 40
}

function pie(ctx, { cx, y, enlace, cuerpo = 54 }) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = `800 ${cuerpo}px ${TITULAR}`
  ctx.fillText('¿Y el tuyo?', cx, y + cuerpo)
  ctx.font = `600 ${Math.round(cuerpo * 0.62)}px ${TEXTO}`
  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  ctx.fillText(enlace, cx, y + cuerpo + cuerpo * 0.85)
  ctx.restore()
}

// `piezas`: { cartas: [img…], pokemon: img|null, energia: img|null, forma: img|null }.
// `el`: { euros, enlace }. `invita`: la píldora del QR de la hoja (solo en la historia).
export function pintarPoster(lienzo, r, { formato = 'larga', piezas = {}, el = {}, marco, invitar = null } = {}) {
  const m = MEDIDAS[formato] || MEDIDAS.larga
  lienzo.width = m.W
  lienzo.height = m.H
  const ctx = lienzo.getContext('2d')
  fondo(ctx, m.W, m.H, r.energia?.letra)
  cabecera(ctx, m, marco, r.anio)
  const enlace = el.enlace && r.usuario ? `pokedoc.es/tu-${r.anio}/${r.usuario}` : `pokedoc.es/tu-${r.anio}`
  const sub = `${r.cartas === 1 ? 'carta nueva' : 'cartas nuevas'} en ${r.anio}`
  const items = [
    r.pokemon ? { img: piezas.pokemon, lleno: false, grande: r.pokemon.nombre, pequeno: 'tu Pokémon' } : null,
    r.energia ? { img: piezas.energia, lleno: false, grande: r.energia.nombre, pequeno: r.energia.pct ? `${r.energia.pct} % de tus cartas` : 'tu energía' } : null,
    r.forma ? { img: piezas.forma, lleno: false, grande: r.forma.nombre, pequeno: 'tu forma' } : null,
  ].filter(Boolean)
  const euros = el.euros && r.valor ? `Tu colección: ${entero(Math.round(r.valor.hoy))} € (${r.valor.pct >= 0 ? '+' : '−'}${Math.abs(r.valor.pct)} %)` : ''

  if (formato === 'apaisada') {
    // X: a la izquierda el número y lo tuyo en una línea; a la derecha, el abanico.
    const izq = m.W * 0.52
    ctx.save()
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    const c = ajustar(ctx, entero(r.cartas), { cuerpo: m.numero, minimo: 90, ancho: izq - m.x, peso: 900 })
    ctx.fillText(entero(r.cartas), m.x - 6, 150 + c * 0.82)
    ctx.font = `700 ${m.sub}px ${TITULAR}`
    ctx.fillText(sub, m.x, 150 + c * 0.82 + 52)
    ctx.font = `600 26px ${TEXTO}`
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    const linea = items.map((i) => i.grande).join(' · ')
    ctx.fillText(linea, m.x, 150 + c * 0.82 + 100, izq - m.x)
    if (euros) ctx.fillText(euros, m.x, 150 + c * 0.82 + 138, izq - m.x)
    ctx.font = `700 26px ${TEXTO}`
    ctx.fillStyle = '#ffffff'
    ctx.fillText(`¿Y el tuyo? ${enlace}`, m.x, m.H - 44, izq - m.x)
    ctx.restore()
    abanico(ctx, piezas.cartas || [], { cx: izq + (m.W - izq) / 2, y: 150, carta: m.carta, centro: m.centro, alto: m.abanicoAlto })
    return lienzo
  }

  let y = m.arriba + (formato === 'larga' ? 110 : 70)
  // El número, en gigante.
  ctx.save()
  ctx.textAlign = 'center'
  const cn = ajustar(ctx, entero(r.cartas), { cuerpo: m.numero, minimo: 120, ancho: m.W - m.x * 2, peso: 900 })
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 14
  ctx.fillStyle = '#ffffff'
  ctx.fillText(entero(r.cartas), m.W / 2, y + cn * 0.78)
  ctx.shadowColor = 'transparent'
  y += cn * 0.78 + m.sub * 1.3
  ctx.font = `700 ${m.sub}px ${TITULAR}`
  ctx.fillText(sub, m.W / 2, y)
  if (euros) {
    ctx.font = `600 ${Math.round(m.sub * 0.62)}px ${TEXTO}`
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fillText(euros, m.W / 2, y + m.sub * 0.95)
    y += m.sub * 0.8
  }
  ctx.restore()
  y += m.sub * 0.7
  abanico(ctx, piezas.cartas || [], { cx: m.W / 2, y, carta: m.carta, centro: m.centro, alto: m.abanicoAlto })
  y += (piezas.cartas || []).some(Boolean) ? m.abanicoAlto + (formato === 'larga' ? 24 : 16) : 0
  if (items.length) {
    chapas(ctx, items, { x: m.x, y, ancho: m.W - m.x * 2, alto: m.chapaAlto, icono: m.icono })
    y += m.chapaAlto + 30
  }
  y += barras(ctx, r.porMes, { cx: m.W / 2, y, alto: m.barras })
  // El pie: en la historia, la píldora del QR de quien comparte si la hay; si no, el enlace.
  const abajo = m.H - (formato === 'larga' ? 200 : 40)
  // La píldora va justo debajo de las barras, sin bajar a lo que tapa la caja de responder.
  if (invitar && formato === 'larga') invitar(ctx, { W: m.W, H: Math.max(y + 170, m.H - 160), abajo: y })
  else pie(ctx, { cx: m.W / 2, y: Math.max(y + 8, abajo - 150), enlace, cuerpo: formato === 'larga' ? 54 : 44 })
  return lienzo
}

// Un icono de js/icons.js (SVG de trazo) como imagen para el lienzo, en un color.
export function iconoComoImagen(svg, color = ORO) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/currentColor/g, color).replace('<svg ', '<svg width="96" height="96" '))}`
  })
}
