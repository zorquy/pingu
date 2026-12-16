import { supabase } from './supabase.js'
import { escapeHtml, getSession, burstConfetti } from './app.js'
import { guideHasReference, guideHasCourse } from './guia-contenido.js'
import { markCourseStarted, markCourseCompleted, addXP, incrementQuizCorrect, checkAchievements } from './gamification.js'
import { parseBBCode } from './bbcode.js'
// El texto de un bloque: el BBCode de siempre y, además, **negrita** (1585), que es
// como lo escribe mucha gente y como sale a veces de la IA; salía con asteriscos.
const textoCurso = (t) => parseBBCode(t).replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
import { showToast } from './toast.js'
import { icons } from './icons.js'
import { contentIconHtml } from './content-icon.js'
import { cardsByIds, cardImageUrl } from './tcgdex.js'
import { MOSTRAR_PLANES } from './planes.js'
import {
  esPractica,
  claveDePregunta,
  nuevaPartida,
  anotarRespuesta,
  cerrarPartida,
  multiplicadorDe,
  xpPorMejoraDeMedalla,
  MEDALLAS,
  BONUS_PERFECTO,
  normaliza,
} from './curso-juego.js'
import {
  preguntasDelDia,
  preguntasDeRepaso,
  yaJugadoHoy,
  guardarReto,
  diasJugados,
  hoyISO,
  XP_RETO_DIARIO,
  XP_POR_RECUPERADA,
} from './reto-diario.js'
import { textoParaCompartir, numeroDelDia, rachaDeDias, ENLACE as ENLACE_RETO } from './reto-compartir.js'
import { siguienteReto, hechoHoy, siguienteRetoHtml } from './retos-siguiente.js'
import { CLAVE_RETO_LOCAL } from './mi-dia.js'
import { sonar, vibrar, estallido, comboGrande, mascotaDice, silenciado, alternarSilencio } from './curso-estimulos.js'
import { clasificacionSemanal } from './liga.js'
import { conEscena, portadaHtml, franjaHtml, siguienteDelTema, siguienteHtml } from './curso-escena.js'
import { cifrasDeCursos, textoDeCompletados } from './cursos-cifras.js'
import { puestoDe, textoSaltoLiga } from './liga-salto.js'
import {
  registrarRespuesta,
  estadisticasDelCurso,
  guardarPartida,
  mejorPartida,
  clasificacionDeCurso,
  haJugadoAntes,
  apuntarParaRepasar,
  quitarDelRepaso,
} from './curso-datos.js'

let secuencia = []
let currentIndex = 0
let guide = null
let session = null
let categorySlug = null
let partida = null
let estadisticas = {}
let empezadoEn = 0
let esPrimeraPartida = true
let mejorAnterior = null
let ultimoResumen = null
// Las preguntas del reto de hoy, para sacar la portada de su imagen (907).
let preguntasDeHoy = []
// Días seguidos de reto, contando hoy (tanda 568). Cero hasta que se guarda.
let rachaDeHoy = 0
let modo = 'curso'
// La vista previa del editor de /admin (1593): pinta lo que le manda el editor
// y no guarda nada (ni respuestas en las cifras de la pregunta, ni progreso).
let vistaEditor = false

const stage = document.getElementById('cursoStage')
const progressFill = document.getElementById('progressFill')
const btnContinue = document.getElementById('btnContinue')
const btnBack = document.getElementById('btnBack')
const btnPrevious = document.getElementById('btnPrevious')
const hud = document.getElementById('cursoHud')
const hudPuntos = document.getElementById('hudPuntos')
const hudRacha = document.getElementById('hudRacha')

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function updateProgress() {
  const pct = secuencia.length > 1 ? (currentIndex / (secuencia.length - 1)) * 100 : 100
  progressFill.style.width = `${pct}%`
}

// ── El marcador ──

function pintarHud() {
  if (!partida) return
  hud.classList.remove('hidden')
  hudPuntos.textContent = partida.puntos

  const mult = multiplicadorDe(partida.racha)
  if (partida.racha >= 2) {
    hudRacha.classList.remove('hidden')
    hudRacha.innerHTML = `${icons.flame(15)} ${partida.racha}${mult > 1 ? ` <b>×${mult}</b>` : ''}`
    hudRacha.classList.toggle('hud-racha-fuerte', mult > 1)
  } else {
    hudRacha.classList.add('hidden')
  }
}

function celebrarPuntos(ganados) {
  if (!ganados) return
  const globo = document.createElement('span')
  globo.className = 'hud-suma'
  globo.textContent = `+${ganados}`
  hud.appendChild(globo)
  globo.addEventListener('animationend', () => globo.remove())
  setTimeout(() => globo.remove(), 1200)
  hudPuntos.classList.remove('hud-late')
  void hudPuntos.offsetWidth
  hudPuntos.classList.add('hud-late')
}

async function persistIndex(index) {
  if (!session || !guide) return
  await supabase
    .from('user_progress')
    .update({ current_block: index })
    .eq('user_id', session.user.id)
    .eq('guide_id', guide.id)
}

function renderHook(b) {
  // El primer gancho de un curso es su portada (1586): lo que te llevas antes de empezar.
  if (modo === 'curso' && guide && b === secuencia[0]) {
    return portadaHtml(b, { guide, preguntas: secuencia.filter((x) => esPractica(x) && !x.__repesca).length, hayGuia: guideHasReference(guide) })
  }
  return `
    <div class="block block-hook">
      <span class="block-emoji">${contentIconHtml(b.emoji, 34, 'sparkles')}</span>
      <h1 class="block-headline">${escapeHtml(b.headline || '')}</h1>
      <p class="block-subtext">${textoCurso(b.subtext || '')}</p>
    </div>`
}

function huecoDeImagen(ratio) {
  const r = Number(ratio)
  return Number.isFinite(r) && r > 0 ? ` style="aspect-ratio:${r}"` : ''
}

function renderConceptLike(b, extraClass, label) {
  return `
    <div class="block ${extraClass}">
      <div class="block-header">
        <span>${b.emoji ? contentIconHtml(b.emoji, 20, 'lightbulb') : ''}</span>
        <span class="block-label">${label}</span>
      </div>
      ${b.image_url ? `<img loading="lazy" src="${escapeHtml(b.image_url)}" class="block-image"${huecoDeImagen(b.image_ratio)} onerror="this.style.display='none'">` : ''}
      <h2 class="block-title">${escapeHtml(b.title || '')}</h2>
      <p class="block-body">${textoCurso(b.body || '')}</p>
      ${b.highlight ? `<div class="block-highlight">${textoCurso(b.highlight)}</div>` : ''}
    </div>`
}

function cabeceraPractica(texto, b) {
  if (b.__repesca) {
    return `
      <div class="block-header quiz-header">
        <span class="block-label">${texto}</span>
        <span class="block-vale block-vale-repesca">REPESCA</span>
      </div>`
  }
  const mult = multiplicadorDe(partida ? partida.racha : 0)
  return `
    <div class="block-header quiz-header">
      <span class="block-label">${texto}</span>
      <span class="block-vale${mult > 1 ? ' block-vale-fuerte' : ''}">+${10 * mult}${mult > 1 ? ` ×${mult}` : ''}</span>
    </div>`
}

function renderQuiz(b) {
  const options = (b.options || [])
    .map((opt, i) => `<button class="quiz-option" data-index="${i}">${escapeHtml(opt)}</button>`)
    .join('')
  return `
    <div class="block block-quiz">
      ${cabeceraPractica('PREGUNTA', b)}
      <h2 class="block-question">${escapeHtml(b.question || '')}</h2>
      <div class="quiz-options">${options}</div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderTrueFalse(b) {
  return `
    <div class="block block-quiz block-truefalse">
      ${cabeceraPractica('¿VERDADERO O FALSO?', b)}
      <h2 class="block-question">${escapeHtml(b.statement || '')}</h2>
      <div class="tf-options">
        <button class="tf-option" data-value="true">${icons.checkCircle(16)} Verdadero</button>
        <button class="tf-option" data-value="false">${icons.xCircle(16)} Falso</button>
      </div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderFillBlank(b) {
  const options = (b.options || [])
    .map((opt) => `<button class="fillblank-option" data-value="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`)
    .join('')
  return `
    <div class="block block-quiz block-fillblank">
      ${cabeceraPractica('RELLENA EL HUECO', b)}
      <p class="fillblank-sentence">
        ${escapeHtml(b.before || '')} <span class="fillblank-slot" id="fillblankSlot">＿＿＿＿</span> ${escapeHtml(b.after || '')}
      </p>
      <div class="fillblank-options">${options}</div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderMatch(b) {
  const pairs = b.pairs || []
  const lefts = pairs.map((p) => ({ text: p.left, clave: normaliza(p.right) }))

  // Una entrada por respuesta DISTINTA, con cuántos términos le tocan.
  const porRespuesta = new Map()
  for (const p of pairs) {
    const clave = normaliza(p.right)
    if (!porRespuesta.has(clave)) porRespuesta.set(clave, { text: p.right, clave, usos: 0 })
    porRespuesta.get(clave).usos++
  }
  const rights = shuffle([...porRespuesta.values()])

  const leftHtml = lefts
    .map((l) => `<button class="match-item" data-side="left" data-clave="${escapeHtml(l.clave)}">${escapeHtml(l.text)}</button>`)
    .join('')
  const rightHtml = rights
    .map(
      (r) =>
        `<button class="match-item" data-side="right" data-clave="${escapeHtml(r.clave)}" data-usos="${r.usos}">${escapeHtml(r.text)}</button>`
    )
    .join('')
  return `
    <div class="block block-quiz block-match">
      ${cabeceraPractica('RELACIONA LAS PAREJAS', b)}
      <h2 class="block-question">${escapeHtml(b.title || 'Une cada término con su pareja')}</h2>
      <div class="match-columns">
        <div class="match-col">${leftHtml}</div>
        <div class="match-col">${rightHtml}</div>
      </div>
    </div>`
}

function renderOrder(b) {
  const items = b.items || []
  const bank = shuffle(items.map((text, i) => ({ text, i })))
  const bankHtml = bank.map((item) => `<button class="order-chip" data-index="${item.i}">${escapeHtml(item.text)}</button>`).join('')
  return `
    <div class="block block-quiz block-order">
      ${cabeceraPractica('ORDENA LOS PASOS', b)}
      <h2 class="block-question">${escapeHtml(b.title || 'Toca los pasos en el orden correcto')}</h2>
      <div class="order-answer" id="orderAnswer"></div>
      <div class="order-bank" id="orderBank">${bankHtml}</div>
      <p class="order-feedback hidden" id="orderFeedback">Ese orden no es correcto — quita algún paso y prueba otra vez.</p>
    </div>`
}

const cartasPorId = {}

function cartaJugableHtml(id, extraClass = '', extraAttrs = '') {
  const carta = cartasPorId[id]
  if (!carta) {
    return `<button class="carta-opcion ${extraClass}" data-id="${escapeHtml(id)}" ${extraAttrs}>
      <span class="carta-opcion-noimg">${escapeHtml(id)}</span>
    </button>`
  }
  const src = cardImageUrl(carta.image_path, 'high', carta.market)
  return `<button class="carta-opcion ${extraClass}" data-id="${escapeHtml(id)}" ${extraAttrs} aria-label="${escapeHtml(carta.name)}">
    ${
      src
        ? // Sin reintento en otro idioma: el catálogo es inglés y tiene
          // escaneo de todas las cartas.
          `<img src="${escapeHtml(src)}" alt="${escapeHtml(carta.name)}" loading="lazy"
             onerror="this.onerror=null;this.style.display='none'">`
        : `<span class="carta-opcion-noimg">${escapeHtml(carta.name)}</span>`
    }
  </button>`
}

let portadaResuelta = null
async function portadaDeHoy({ portadaDelReto, chipDePortada, tonoDeCarta }) {
  if (portadaResuelta) return portadaResuelta
  const nada = { foto: null, tono: null, chip: '', proporcion: 245 / 342 }
  try {
    const portada = portadaDelReto(preguntasDeHoy)
    if (!portada) return (portadaResuelta = nada)
    const [{ fotoParaElLienzo }, { cadenaDeEscaneo }] = await Promise.all([import('./imagen-compartir.js'), import('./escaneo-carta.js')])
    if (portada.tipo === 'carta') {
      const carta = cartasPorId[portada.id] || (await cardsByIds([portada.id]).catch(() => []))[0]
      const foto = carta ? await fotoParaElLienzo(cadenaDeEscaneo(carta, carta.tcg_sets?.tcg_online_code || null, 'high')) : null
      portadaResuelta = foto ? { foto, tono: tonoDeCarta(carta), chip: chipDePortada(portada), proporcion: 245 / 342 } : nada
    } else {
      const foto = await fotoParaElLienzo([portada.url])
      const p = foto?.naturalWidth && foto?.naturalHeight ? foto.naturalWidth / foto.naturalHeight : 1
      portadaResuelta = foto ? { foto, tono: null, chip: chipDePortada(portada), proporcion: Math.max(0.6, Math.min(1.3, p)) } : nada
    }
  } catch {
    portadaResuelta = nada
  }
  return portadaResuelta
}

async function cargarCartasDe(ids, alTerminar) {
  const faltan = [...new Set(ids)].filter((id) => id && !cartasPorId[id])
  if (faltan.length) {
    try {
      const cartas = await cardsByIds(faltan)
      cartas.forEach((c) => {
        cartasPorId[c.id] = c
      })
    } catch {
    }
  }
  alTerminar()
}

function renderCartaQuiz(b) {
  const ids = b.card_ids || []
  return `
    <div class="block block-quiz block-cartaquiz">
      ${cabeceraPractica('ELIGE LA CARTA', b)}
      <h2 class="block-question">${escapeHtml(b.question || '¿Cuál es?')}</h2>
      <div class="cartas-opciones" id="cartasOpciones">${ids.map((id) => cartaJugableHtml(id)).join('')}</div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderIntruso(b) {
  const ids = b.card_ids || []
  return `
    <div class="block block-quiz block-intruso">
      ${cabeceraPractica('EL INTRUSO', b)}
      <h2 class="block-question">${escapeHtml(b.question || '¿Cuál NO encaja con las demás?')}</h2>
      <div class="cartas-opciones" id="intrusoOpciones">${ids.map((id) => cartaJugableHtml(id)).join('')}</div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderDesliza(b) {
  const total = (b.afirmaciones || []).length
  return `
    <div class="block block-quiz block-desliza">
      ${cabeceraPractica('VERDADERO O FALSO, RÁPIDO', b)}
      <h2 class="block-question">${escapeHtml(b.title || 'Desliza: ¿verdadero o falso?')}</h2>
      <div class="desliza-zona" id="deslizaZona">
        <div class="desliza-carta" id="deslizaCarta"></div>
      </div>
      <div class="desliza-botones">
        <button type="button" class="desliza-btn desliza-btn-falso" id="deslizaFalso">${icons.xCircle(16)} Falso</button>
        <button type="button" class="desliza-btn desliza-btn-verdad" id="deslizaVerdad">${icons.checkCircle(16)} Verdadero</button>
      </div>
      <p class="subtext desliza-progreso" id="deslizaProgreso">1 de ${total}</p>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderMemoria(b) {
  return `
    <div class="block block-quiz block-memoria">
      ${cabeceraPractica('MEMORIA', b)}
      <h2 class="block-question">${escapeHtml(b.title || 'Encuentra las parejas')}</h2>
      <p class="subtext memoria-info" id="memoriaInfo"></p>
      <div class="memoria-tablero" id="memoriaTablero"></div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderEscribe(b) {
  return `
    <div class="block block-quiz block-escribe">
      ${cabeceraPractica('ESCRIBE LA RESPUESTA', b)}
      <h2 class="block-question">${escapeHtml(b.question || '')}</h2>
      <div class="escribe-caja" id="escribeCaja">
        <input type="text" id="escribeInput" placeholder="Escribe aquí tu respuesta…" autocomplete="off" autocapitalize="off" spellcheck="false" />
        <button type="button" class="btn-primary" id="escribeComprobar">Comprobar</button>
      </div>
      <p class="subtext escribe-solucion hidden" id="escribeSolucion"></p>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderDiferencias(b) {
  return `
    <div class="block block-quiz block-diferencias">
      ${cabeceraPractica('LAS DIFERENCIAS', b)}
      <h2 class="block-question">${escapeHtml(b.question || 'Toca las diferencias en la imagen B')}</h2>
      <p class="subtext diferencias-info" id="diferenciasInfo"></p>
      <div class="diferencias-par">
        <figure><figcaption>A · Original</figcaption>${
          b.image_left_url ? `<img loading="lazy" src="${escapeHtml(b.image_left_url)}" alt=""${huecoDeImagen(b.image_left_ratio)} draggable="false">` : '<p class="deck-empty">Falta la imagen A.</p>'
        }</figure>
        <figure class="diferencias-lienzo" id="diferenciasLienzo"><figcaption>B · Busca aquí</figcaption>${
          b.image_url ? `<img loading="lazy" src="${escapeHtml(b.image_url)}" alt=""${huecoDeImagen(b.image_ratio)} draggable="false">` : '<p class="deck-empty">Falta la imagen B.</p>'
        }</figure>
      </div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderZonas(b) {
  return `
    <div class="block block-quiz block-zonas">
      ${cabeceraPractica('ENCUENTRA EL FALLO', b)}
      <h2 class="block-question">${escapeHtml(b.question || 'Toca dónde está el fallo')}</h2>
      <div class="zonas-lienzo" id="zonasLienzo">
        ${b.image_url ? `<img loading="lazy" src="${escapeHtml(b.image_url)}" alt=""${huecoDeImagen(b.image_ratio)} draggable="false">` : '<p class="deck-empty">Falta la imagen de este ejercicio.</p>'}
      </div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderClasifica(b) {
  const cartas = b.cards || []
  const cubos = b.buckets || []
  return `
    <div class="block block-quiz block-clasifica">
      ${cabeceraPractica('CLASIFICA', b)}
      <h2 class="block-question">${escapeHtml(b.title || 'Pon cada carta en su sitio')}</h2>
      <div class="clasifica-mano" id="clasificaMano">
        ${shuffle(cartas).map((c) => cartaJugableHtml(c.id, 'carta-mano')).join('')}
      </div>
      <div class="clasifica-cubos">
        ${cubos
          .map(
            (cubo) => `
          <div class="clasifica-cubo" data-cubo="${escapeHtml(cubo)}">
            <span class="clasifica-cubo-nombre">${escapeHtml(cubo)}</span>
            <div class="clasifica-cubo-contenido"></div>
          </div>`
          )
          .join('')}
      </div>
      <div class="quiz-explanation hidden">${escapeHtml(b.explanation || '')}</div>
    </div>`
}

function renderChecklist(b) {
  const items = (b.items || [])
    .map((item, i) => `
      <li class="checklist-item" data-index="${i}">
        <div class="checkbox"></div>
        <span>${escapeHtml(item)}</span>
      </li>`)
    .join('')
  return `
    <div class="block block-checklist">
      <h2>${escapeHtml(b.title || '')}</h2>
      <ul class="checklist">${items}</ul>
    </div>`
}

const NOMBRE_MEDALLA = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce' }

function medallaHtml(medalla) {
  if (!medalla) {
    return `
      <div class="reward-medalla reward-medalla-ninguna">
        <span class="reward-medalla-icono">${icons.target(40)}</span>
        <strong>Sin medalla todavía</strong>
        <small>Acierta la mitad para el bronce</small>
      </div>`
  }
  return `
    <div class="reward-medalla reward-medalla-${medalla}">
      <span class="reward-medalla-icono">${icons.trophy(40)}</span>
      <strong>Medalla de ${NOMBRE_MEDALLA[medalla]}</strong>
      <small>${medalla === 'oro' ? 'Pleno: no has fallado ni una' : `Llega al ${Math.round(MEDALLAS[medalla === 'bronce' ? 'plata' : 'oro'].minimo * 100)} % para subir`}</small>
    </div>`
}

function renderReward(b) {
  const resumen = cerrarPartida(partida)
  ultimoResumen = resumen
  if (modo === 'diario' && resumen.tira?.length) {
    try { localStorage.setItem(CLAVE_RETO_LOCAL, JSON.stringify({ dia: hoyISO(), tira: resumen.tira })) } catch {}
  }

  return `
    <div class="block block-reward">
      <div class="card-stack on-navy" aria-hidden="true">
        <span class="tcg-card c1"></span>
        <span class="tcg-card c2"></span>
        <span class="tcg-card c3"></span>
      </div>
      ${medallaHtml(resumen.medal)}
      ${
        modo === 'diario' && resumen.tira?.length
          ? `<div class="reward-tira" role="img" aria-label="${resumen.tira.map((ok) => (ok ? 'acierto' : 'fallo')).join(', ')}">${resumen.tira.map((ok) => `<span class="${ok ? 'bien' : 'mal'}"></span>`).join('')}</div>
             <p class="reward-tira-num">Reto #${numeroDelDia(hoyISO())}</p>`
          : ''
      }
      <div class="xp-display"><span id="xpCounter">0</span> pts</div>
      <ul class="reward-desglose">
        <li><span>Aciertos</span><strong>${resumen.correct} de ${resumen.total}</strong></li>
        <li><span>Mejor racha</span><strong>${resumen.mejorRacha}</strong></li>
        ${resumen.perfecto ? `<li class="reward-bonus"><span>Partida perfecta</span><strong>+${BONUS_PERFECTO}</strong></li>` : ''}
      </ul>
      <p class="reward-record" id="rewardRecord"></p>
      <p class="reward-xp hidden" id="rewardXp"></p>
      <p class="reward-liga hidden" id="rewardLiga"></p>
      ${!session ? '<p style="color: var(--ice); font-size: var(--t-sm);">Crea una cuenta para guardar tu marca y tu XP.</p>' : ''}
      <p class="reward-save-warning hidden" id="rewardSaveWarning"></p>
      ${modo === 'curso' ? '<div class="reward-siguiente" id="rewardSiguiente"></div>' : ''}
      <div class="reward-tabla" id="rewardTabla"></div>
      <div class="reward-actions">
        ${
          modo === 'diario'
            ? `<button class="btn-primary" id="btnPresumir">${icons.share(16)} Compartir</button>`
            : ''
        }
        ${
          modo === 'curso' && resumen.medal !== 'oro'
            ? '<button class="btn-primary" id="btnRepetir">Repetir y mejorar la medalla</button>'
            : ''
        }
        ${
          modo === 'curso' && guideHasReference(guide)
            ? `<a href="/guia/${encodeURIComponent(guide.slug)}" class="btn-secondary">${icons.bookOpen(15)} Repasar la teoría</a>`
            : ''
        }
        ${
          modo === 'diario'
            ? siguienteRetoHtml(siguienteReto('reto', hechoHoy(hoyISO())))
            : `<a href="${categorySlug ? `/aprender?tema=${encodeURIComponent(categorySlug)}` : '/aprender'}" class="${modo === 'curso' && resumen.medal !== 'oro' ? 'btn-secondary' : 'btn-primary'}">${categorySlug ? 'Más de este tema →' : 'Seguir explorando →'}</a>`
        }
      </div>
    </div>`
}

function tablaHtml(filas, miId) {
  if (!filas.length) return ''
  const top = filas.slice(0, 10)
  const yo = filas.find((f) => f.user_id === miId)
  const salgoArriba = top.some((f) => f.user_id === miId)

  const fila = (f) => `
    <li class="${f.user_id === miId ? 'reward-tabla-yo' : ''}">
      <span class="reward-tabla-pos">${f.posicion}</span>
      <span class="reward-tabla-nombre">${escapeHtml(f.display_name || f.username || 'Alguien')}</span>
      <span class="reward-tabla-pts">${f.score}</span>
    </li>`

  return `
    <h3>Mejores marcas</h3>
    <ol class="reward-tabla-lista">
      ${top.map(fila).join('')}
      ${!salgoArriba && yo ? `<li class="reward-tabla-corte">···</li>${fila(yo)}` : ''}
    </ol>`
}

function getBlockHTML(block) {
  switch (block.type) {
    case 'hook':
      return renderHook(block)
    case 'concept':
      return renderConceptLike(block, 'block-concept', 'CONCEPTO')
    case 'warning':
      return renderConceptLike(block, 'block-warning', 'CUIDADO')
    case 'tip':
      return renderConceptLike(block, 'block-tip', 'CONSEJO')
    case 'example':
      return renderConceptLike(block, 'block-example', 'EJEMPLO')
    case 'quiz':
      return renderQuiz(block)
    case 'truefalse':
      return renderTrueFalse(block)
    case 'fillblank':
      return renderFillBlank(block)
    case 'match':
      return renderMatch(block)
    case 'order':
      return renderOrder(block)
    case 'cartaquiz':
      return renderCartaQuiz(block)
    case 'zonas':
      return renderZonas(block)
    case 'intruso':
      return renderIntruso(block)
    case 'desliza':
      return renderDesliza(block)
    case 'memoria':
      return renderMemoria(block)
    case 'escribe':
      return renderEscribe(block)
    case 'diferencias':
      return renderDiferencias(block)
    case 'clasifica':
      return renderClasifica(block)
    case 'checklist':
      return renderChecklist(block)
    case 'reward':
      return renderReward(block)
    default:
      return `<div class="block"><p>Bloque desconocido.</p></div>`
  }
}

const DURACION_CONTADOR_MS = 900

function animateXP(target) {
  const el = document.getElementById('xpCounter')
  if (!el) return
  if (target <= 0) {
    el.textContent = '0'
    return
  }
  const pasos = Math.max(1, Math.round(DURACION_CONTADOR_MS / 30))
  const salto = Math.max(1, Math.ceil(target / pasos))
  let current = 0
  const interval = setInterval(() => {
    current += salto
    if (current >= target) {
      el.textContent = target
      clearInterval(interval)
    } else {
      el.textContent = current
    }
  }, 30)
}

function desbloquearContinuar() {
  btnContinue.disabled = false
  btnContinue.classList.remove('disabled')
}

function encolarRepesca(block, clave) {
  const yaEncolada = secuencia.some((b) => b.__repesca && claveDePregunta(b) === clave)
  if (yaEncolada) return

  const iRecompensa = secuencia.findIndex((b) => b.type === 'reward')
  const destino = iRecompensa === -1 ? secuencia.length : iRecompensa
  secuencia.splice(destino, 0, { ...block, __repesca: true })
  updateProgress()
}

const XP_POR_ACIERTO = 5

// El corazón del juego: todo lo que pasa al responder, en un solo sitio.
function resolver(block, acierto) {
  const clave = claveDePregunta(block)
  const repesca = !!block.__repesca
  // Hay que mirarlo ANTES de anotar: `anotarRespuesta` apunta la clave.
  const yaRespondida = !repesca && !!clave && partida.respondidas.has(clave)

  const rachaAntes = partida.racha
  const ganados = anotarRespuesta(partida, { clave, acierto, esRepesca: repesca })
  pintarHud()
  celebrarPuntos(ganados)

  const caja = stage.querySelector('.block')
  if (caja) caja.classList.add(acierto ? 'block-acertado' : 'block-fallado')

  sonar(acierto ? 'acierto' : 'fallo')
  vibrar(acierto ? 'acierto' : 'fallo')
  if (acierto) {
    estallido(caja?.querySelector('.correct, .zona-clic-bien') || caja)
    const mult = multiplicadorDe(partida.racha)
    if (mult > 1 && mult !== multiplicadorDe(partida.racha - 1)) {
      sonar('combo')
      comboGrande(stage, mult, partida.racha)
      if (mult >= 3) mascotaDice('¡Imparable! Racha de ' + partida.racha)
    }
  } else if (rachaAntes >= 3) {
    mascotaDice(`¡Vaya, llevabas ${rachaAntes} seguidas! La siguiente es tuya.`, 'triste')
  }
  // La barra de progreso se tiñe de dorado mientras hay multiplicador.
  progressFill?.classList.toggle('progress-racha', multiplicadorDe(partida.racha) > 1)

  if (acierto && !repesca && !yaRespondida && session && esPrimeraPartida) {
    addXP(session.user.id, XP_POR_ACIERTO)
    incrementQuizCorrect(session.user.id)
  }

  if (!acierto && !repesca && !yaRespondida) encolarRepesca(block, clave)

  const idCurso = block.__guideId || guide?.id
  if (!yaRespondida && !vistaEditor) registrarRespuesta(idCurso, clave, acierto)
  if (session && clave && idCurso) {
    if (acierto) quitarDelRepaso(session.user.id, idCurso, clave)
    else apuntarParaRepasar(session.user.id, idCurso, clave, block)
  }

  pintarFranja(block, acierto)
  desbloquearContinuar()
}

// ── La franja de abajo (1586) ──
// Verde o roja, con la mascota y el porqué, encima de «Continuar». Solo en un curso.
const franja = document.getElementById('cursoFranja')
function pintarFranja(block, acierto) {
  if (modo !== 'curso' || !franja) return
  const mult = multiplicadorDe(partida?.racha || 0)
  const titulo = block.__repesca
    ? (acierto ? '¡Esta vez sí!' : 'Otra vez no…')
    : acierto ? (partida?.racha >= 2 ? `¡Eso es! Racha ×${mult > 1 ? mult : partida.racha}` : '¡Eso es!') : '¡Casi!'
  const texto = `${block.explanation || (acierto ? '' : 'Mira la buena en verde: vuelve al final para que la repases.')}${porcentajeComunidad(block)}`.trim()
  franja.className = `curso-franja ${acierto ? 'bien' : 'mal'}`
  franja.innerHTML = franjaHtml(acierto, { titulo, texto })
  document.querySelector('.curso-layout')?.classList.add('con-franja')
}
function quitarFranja() {
  if (!franja) return
  franja.className = 'curso-franja hidden'
  franja.innerHTML = ''
  document.querySelector('.curso-layout')?.classList.remove('con-franja')
}

// Lo que llega después de pintar: cuántos han hecho el curso en la portada, y el
// siguiente del tema en el final.
function despuesDePintar(block) {
  const hueco = stage.querySelector('[data-curso-cifra]')
  if (hueco && guide) {
    cifrasDeCursos([guide.id]).then((m) => {
      const c = m.get(guide.id)
      if (c && hueco.isConnected) hueco.textContent = textoDeCompletados(c)
    })
  }
  if (block.type === 'reward' && guide) {
    siguienteDelTema(supabase, guide, session).then((g) => {
      const sitio = document.getElementById('rewardSiguiente')
      if (sitio && g) sitio.innerHTML = siguienteHtml(g)
    }).catch(() => {})
  }
}

// Con el teclado en el PC (1586): 1, 2, 3… eligen y Intro sigue.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return
  if (e.key === 'Enter' && !btnContinue.disabled && btnContinue.style.display !== 'none') {
    if (e.target?.closest?.('button, a')) return
    e.preventDefault()
    btnContinue.click()
    return
  }
  const n = Number(e.key)
  if (!Number.isInteger(n) || n < 1 || n > 9) return
  const opciones = [...stage.querySelectorAll('.quiz-option, .tf-option, .fillblank-option')].filter((b) => !b.disabled && b.offsetParent !== null)
  if (opciones[n - 1]) {
    e.preventDefault()
    opciones[n - 1].click()
  }
})

function setupQuiz(block) {
  stage.querySelectorAll('.quiz-option').forEach((btn) => {
    btn.addEventListener('click', function onClick() {
      const selected = parseInt(this.dataset.index, 10)
      const isCorrect = selected === block.correct_index

      stage.querySelectorAll('.quiz-option').forEach((b, i) => {
        b.disabled = true
        if (i === block.correct_index) b.classList.add('correct')
        if (i === selected && !isCorrect) b.classList.add('incorrect')
      })

      showExplanation(isCorrect, block)
      resolver(block, isCorrect)
    })
  })
}

function setupTrueFalse(block) {
  stage.querySelectorAll('.tf-option').forEach((btn) => {
    btn.addEventListener('click', function onClick() {
      const selected = this.dataset.value === 'true'
      const isCorrect = selected === !!block.is_true

      stage.querySelectorAll('.tf-option').forEach((b) => {
        b.disabled = true
        const isTrueBtn = b.dataset.value === 'true'
        if (isTrueBtn === !!block.is_true) b.classList.add('correct')
        else if (b === this && !isCorrect) b.classList.add('incorrect')
      })

      showExplanation(isCorrect, block)
      resolver(block, isCorrect)
    })
  })
}

function setupFillBlank(block) {
  const slot = document.getElementById('fillblankSlot')
  stage.querySelectorAll('.fillblank-option').forEach((btn) => {
    btn.addEventListener('click', function onClick() {
      const selected = this.dataset.value
      const isCorrect = selected === block.correct_option

      stage.querySelectorAll('.fillblank-option').forEach((b) => {
        b.disabled = true
        if (b.dataset.value === block.correct_option) b.classList.add('correct')
        if (b === this && !isCorrect) b.classList.add('incorrect')
      })

      if (slot) slot.textContent = selected

      showExplanation(isCorrect, block)
      resolver(block, isCorrect)
    })
  })
}

function setupMatch(block) {
  const total = (block.pairs || []).length
  let matchedCount = 0
  let selectedLeft = null
  let huboFallo = false

  stage.querySelectorAll('.match-item').forEach((item) => {
    item.addEventListener('click', function onClick() {
      if (this.classList.contains('matched')) return

      if (this.dataset.side === 'left') {
        stage.querySelectorAll('.match-item[data-side="left"]').forEach((el) => el.classList.remove('selected'))
        this.classList.add('selected')
        selectedLeft = this
        return
      }

      if (!selectedLeft) return

      const isCorrect = selectedLeft.dataset.clave === this.dataset.clave
      if (isCorrect) {
        selectedLeft.classList.remove('selected')
        selectedLeft.classList.add('matched')
        const quedan = Number(this.dataset.usos || 1) - 1
        this.dataset.usos = String(quedan)
        if (quedan <= 0) {
          this.classList.add('matched')
        } else {
          const chip = this
          chip.classList.add('acierto')
          setTimeout(() => chip.classList.remove('acierto'), 400)
        }
        selectedLeft = null
        matchedCount++
        if (matchedCount === total) {
          resolver(block, !huboFallo)
        }
      } else {
        huboFallo = true
        const wrongLeft = selectedLeft
        const wrongRight = this
        wrongRight.classList.add('wrong')
        wrongLeft.classList.add('wrong')
        setTimeout(() => {
          wrongRight.classList.remove('wrong')
          wrongLeft.classList.remove('wrong', 'selected')
        }, 400)
        selectedLeft = null
      }
    })
  })
}

function setupOrder(block) {
  const correctOrder = (block.items || []).map((_, i) => i)
  const answerEl = document.getElementById('orderAnswer')
  const bankEl = document.getElementById('orderBank')
  const feedbackEl = document.getElementById('orderFeedback')
  const current = []
  let huboFallo = false

  function renderAnswer() {
    answerEl.innerHTML = current
      .map((idx) => `<button class="order-chip placed" data-index="${idx}">${escapeHtml(block.items[idx])}</button>`)
      .join('')
    answerEl.querySelectorAll('.order-chip').forEach((chip) => {
      chip.addEventListener('click', function onClick() {
        const idx = parseInt(this.dataset.index, 10)
        current.splice(current.indexOf(idx), 1)
        feedbackEl.classList.add('hidden')
        renderAnswer()
        renderBank()
        btnContinue.disabled = true
        btnContinue.classList.add('disabled')
      })
    })
  }

  function renderBank() {
    bankEl.querySelectorAll('.order-chip').forEach((chip) => {
      const idx = parseInt(chip.dataset.index, 10)
      chip.classList.toggle('hidden', current.includes(idx))
    })
  }

  bankEl.querySelectorAll('.order-chip').forEach((chip) => {
    chip.addEventListener('click', function onClick() {
      const idx = parseInt(this.dataset.index, 10)
      if (current.includes(idx)) return
      current.push(idx)
      renderAnswer()
      renderBank()

      if (current.length === correctOrder.length) {
        const isCorrect = current.every((v, i) => v === correctOrder[i])
        if (isCorrect) {
          resolver(block, !huboFallo)
        } else {
          huboFallo = true
          feedbackEl.classList.remove('hidden')
        }
      }
    })
  })
}

function setupCartaQuiz(block) {
  const pintar = () => {
    const cont = document.getElementById('cartasOpciones')
    if (!cont) return
    cont.innerHTML = (block.card_ids || []).map((id) => cartaJugableHtml(id)).join('')
    cont.querySelectorAll('.carta-opcion').forEach((btn) => {
      btn.addEventListener('click', function onClick() {
        const acierto = this.dataset.id === block.correct_id
        cont.querySelectorAll('.carta-opcion').forEach((b) => {
          b.disabled = true
          if (b.dataset.id === block.correct_id) b.classList.add('correct')
          if (b === this && !acierto) b.classList.add('incorrect')
        })
        showExplanation(acierto, block)
        resolver(block, acierto)
      })
    })
  }
  pintar()
  cargarCartasDe(block.card_ids || [], pintar)
}

function setupIntruso(block) {
  const pintar = () => {
    const cont = document.getElementById('intrusoOpciones')
    if (!cont) return
    cont.innerHTML = (block.card_ids || []).map((id) => cartaJugableHtml(id)).join('')
    cont.querySelectorAll('.carta-opcion').forEach((btn) => {
      btn.addEventListener('click', function onClick() {
        const acierto = this.dataset.id === block.intruso_id
        cont.querySelectorAll('.carta-opcion').forEach((b) => {
          b.disabled = true
          if (b.dataset.id === block.intruso_id) b.classList.add('correct')
          if (b === this && !acierto) b.classList.add('incorrect')
        })
        showExplanation(acierto, block)
        resolver(block, acierto)
      })
    })
  }
  pintar()
  cargarCartasDe(block.card_ids || [], pintar)
}

function setupDesliza(block) {
  const items = block.afirmaciones || []
  const carta = document.getElementById('deslizaCarta')
  const progreso = document.getElementById('deslizaProgreso')
  const btnFalso = document.getElementById('deslizaFalso')
  const btnVerdad = document.getElementById('deslizaVerdad')
  if (!carta || items.length === 0) {
    desbloquearContinuar()
    return
  }

  let indice = 0
  let fallos = 0
  let terminado = false

  const pintarItem = () => {
    carta.textContent = items[indice].text
    carta.style.transform = ''
    carta.classList.remove('desliza-vuela-dcha', 'desliza-vuela-izda', 'desliza-bien', 'desliza-mal')
    if (progreso) progreso.textContent = `${indice + 1} de ${items.length}`
  }

  const responder = (diceVerdad) => {
    if (terminado) return
    const ok = diceVerdad === !!items[indice].es_verdad
    if (!ok) fallos++
    // La tarjeta vuela hacia donde deslizaste, teñida según acertaras.
    carta.classList.add(diceVerdad ? 'desliza-vuela-dcha' : 'desliza-vuela-izda', ok ? 'desliza-bien' : 'desliza-mal')
    setTimeout(() => {
      indice++
      if (indice < items.length) {
        pintarItem()
        return
      }
      terminado = true
      btnFalso.disabled = true
      btnVerdad.disabled = true
      carta.textContent = fallos === 0 ? '¡Todas!' : `${items.length - fallos} de ${items.length} bien`
      carta.classList.remove('desliza-vuela-dcha', 'desliza-vuela-izda')
      carta.style.transform = ''
      // El bloque entero es UNA pregunta: perfecta o no.
      const acierto = fallos === 0
      showExplanation(acierto, block)
      resolver(block, acierto)
    }, 300)
  }

  btnFalso.addEventListener('click', () => responder(false))
  btnVerdad.addEventListener('click', () => responder(true))

  // El gesto de deslizar, con Pointer Events: vale para dedo y ratón.
  let arrastre = null
  carta.addEventListener('pointerdown', (e) => {
    if (terminado) return
    arrastre = { x0: e.clientX }
    carta.setPointerCapture(e.pointerId)
  })
  carta.addEventListener('pointermove', (e) => {
    if (!arrastre || terminado) return
    const dx = e.clientX - arrastre.x0
    carta.style.transform = `translateX(${dx}px) rotate(${dx * 0.06}deg)`
  })
  carta.addEventListener('pointerup', (e) => {
    if (!arrastre || terminado) return
    const dx = e.clientX - arrastre.x0
    arrastre = null
    if (Math.abs(dx) > 70) responder(dx > 0)
    else carta.style.transform = ''
  })

  pintarItem()
}

function setupMemoria(block) {
  const tablero = document.getElementById('memoriaTablero')
  const info = document.getElementById('memoriaInfo')
  const ids = [...new Set(block.card_ids || [])]
  if (!tablero || ids.length === 0) {
    desbloquearContinuar()
    return
  }

  const margen = ids.length
  const mazo = shuffle([...ids, ...ids])
  let fallos = 0
  let resueltas = 0
  let abierta = null
  let bloqueado = false
  let terminado = false

  const pintarInfo = () => {
    if (info) info.textContent = `Parejas: ${resueltas} de ${ids.length} · Fallos: ${fallos} (margen ${margen})`
  }

  const frenteDe = (id) => {
    const c = cartasPorId[id]
    const src = c ? cardImageUrl(c.image_path, 'high', c.market) : null
    return src
      ? `<img src="${escapeHtml(src)}" alt="" loading="lazy" onerror="this.onerror=null;this.style.display='none'">`
      : `<span class="memoria-noimg">${escapeHtml(c?.name || id)}</span>`
  }

  const pintar = () => {
    tablero.innerHTML = mazo
      .map(
        (id, i) => `
      <button type="button" class="memoria-carta" data-id="${escapeHtml(id)}" data-n="${i}" aria-label="Carta boca abajo">
        <span class="memoria-cara memoria-dorso">P</span>
        <span class="memoria-cara memoria-frente">${frenteDe(id)}</span>
      </button>`
      )
      .join('')
    tablero.querySelectorAll('.memoria-carta').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (terminado || bloqueado || btn.classList.contains('volteada') || btn.classList.contains('resuelta')) return
        btn.classList.add('volteada')
        if (!abierta) {
          abierta = btn
          return
        }
        const pareja = abierta
        abierta = null
        if (pareja.dataset.id === btn.dataset.id) {
          pareja.classList.add('resuelta')
          btn.classList.add('resuelta')
          resueltas++
          estallido(btn)
          pintarInfo()
          if (resueltas === ids.length) {
            terminado = true
            const acierto = fallos <= margen
            showExplanation(acierto, block)
            resolver(block, acierto)
          }
          return
        }
        fallos++
        pintarInfo()
        bloqueado = true
        setTimeout(() => {
          pareja.classList.remove('volteada')
          btn.classList.remove('volteada')
          bloqueado = false
        }, 700)
      })
    })
    pintarInfo()
  }

  pintar()
  cargarCartasDe(ids, pintar)
}

function normalizaRespuesta(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function setupEscribe(block) {
  const caja = document.getElementById('escribeCaja')
  const input = document.getElementById('escribeInput')
  const boton = document.getElementById('escribeComprobar')
  const solucion = document.getElementById('escribeSolucion')
  const validas = (block.answers || []).map(normalizaRespuesta).filter(Boolean)
  if (!caja || !input || validas.length === 0) {
    desbloquearContinuar()
    return
  }

  let respondido = false
  const responder = () => {
    if (respondido) return
    const texto = input.value
    if (!normalizaRespuesta(texto)) return
    respondido = true
    const acierto = validas.includes(normalizaRespuesta(texto))
    input.disabled = true
    boton.disabled = true
    caja.classList.add(acierto ? 'correct' : 'incorrect')
    if (!acierto && solucion) {
      solucion.textContent = `La respuesta era: ${block.answers[0]}`
      solucion.classList.remove('hidden')
    }
    showExplanation(acierto, block)
    resolver(block, acierto)
  }
  boton.addEventListener('click', responder)
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') responder()
  })
  input.focus()
}

function setupDiferencias(block) {
  const lienzo = document.getElementById('diferenciasLienzo')
  const info = document.getElementById('diferenciasInfo')
  const img = lienzo?.querySelector('img')
  const zonas = block.zones || []
  if (!img || zonas.length === 0) {
    desbloquearContinuar()
    return
  }

  // Como en la memoria: margen de fallos = número de diferencias.
  const margen = zonas.length
  const encontradas = new Set()
  let fallos = 0
  let terminado = false

  const pintarInfo = () => {
    if (info) info.textContent = `Encontradas: ${encontradas.size} de ${zonas.length} · Fallos: ${fallos} (margen ${margen})`
  }

  img.addEventListener('click', (e) => {
    if (terminado) return
    const caja = img.getBoundingClientRect()
    const x = ((e.clientX - caja.left) / caja.width) * 100
    const y = ((e.clientY - caja.top) / caja.height) * 100
    const indice = zonas.findIndex((z, zi) => !encontradas.has(zi) && Math.hypot(x - z.x, y - z.y) <= (z.r || 10))

    const marca = document.createElement('span')
    marca.className = `zona-clic ${indice >= 0 ? 'zona-clic-bien' : 'zona-clic-mal'}`
    marca.style.left = `${x}%`
    marca.style.top = `${y}%`
    lienzo.appendChild(marca)

    if (indice >= 0) {
      encontradas.add(indice)
      estallido(marca)
    } else {
      fallos++
      // La marca de fallo se va sola: dejarla taparía la búsqueda.
      setTimeout(() => marca.remove(), 700)
    }
    pintarInfo()

    if (encontradas.size === zonas.length) {
      terminado = true
      const acierto = fallos <= margen
      showExplanation(acierto, block)
      resolver(block, acierto)
    }
  })
  pintarInfo()
}

function setupZonas(block) {
  const lienzo = document.getElementById('zonasLienzo')
  const img = lienzo?.querySelector('img')
  if (!lienzo || !img) {
    desbloquearContinuar()
    return
  }

  let respondido = false
  img.addEventListener('click', (e) => {
    if (respondido) return
    respondido = true

    const caja = img.getBoundingClientRect()
    const x = ((e.clientX - caja.left) / caja.width) * 100
    const y = ((e.clientY - caja.top) / caja.height) * 100

    const zonas = block.zones || []
    const acierto = zonas.some((z) => Math.hypot(x - z.x, y - z.y) <= (z.r || 10))

    zonas.forEach((z) => {
      const marca = document.createElement('span')
      marca.className = 'zona-marca'
      marca.style.left = `${z.x}%`
      marca.style.top = `${z.y}%`
      marca.style.width = marca.style.height = `${(z.r || 10) * 2}%`
      lienzo.appendChild(marca)
    })
    const donde = document.createElement('span')
    donde.className = `zona-clic ${acierto ? 'zona-clic-bien' : 'zona-clic-mal'}`
    donde.style.left = `${x}%`
    donde.style.top = `${y}%`
    lienzo.appendChild(donde)

    showExplanation(acierto, block)
    resolver(block, acierto)
  })
}

function setupClasifica(block) {
  const cartas = block.cards || []
  const mano = document.getElementById('clasificaMano')
  if (!mano) return

  let elegida = null
  let colocadas = 0
  let huboFallo = false

  const pintarMano = () => {
    mano.innerHTML = shuffle(cartas).map((c) => cartaJugableHtml(c.id, 'carta-mano')).join('')
    mano.querySelectorAll('.carta-opcion').forEach((btn) => {
      btn.addEventListener('click', function onClick() {
        if (this.classList.contains('colocada')) return
        mano.querySelectorAll('.carta-opcion').forEach((b) => b.classList.remove('elegida'))
        this.classList.add('elegida')
        elegida = this
      })
    })
  }

  pintarMano()
  cargarCartasDe(cartas.map((c) => c.id), pintarMano)

  stage.querySelectorAll('.clasifica-cubo').forEach((cubo) => {
    cubo.addEventListener('click', () => {
      if (!elegida) return
      const carta = cartas.find((c) => c.id === elegida.dataset.id)
      const acierto = carta && carta.bucket === cubo.dataset.cubo

      if (acierto) {
        elegida.classList.remove('elegida')
        elegida.classList.add('colocada')
        cubo.querySelector('.clasifica-cubo-contenido').appendChild(elegida)
        elegida = null
        colocadas++
        if (colocadas === cartas.length) {
          showExplanation(!huboFallo, block)
          resolver(block, !huboFallo)
        }
      } else {
        huboFallo = true
        cubo.classList.add('wrong')
        elegida.classList.add('wrong')
        const fallada = elegida
        setTimeout(() => {
          cubo.classList.remove('wrong')
          fallada.classList.remove('wrong', 'elegida')
        }, 400)
        elegida = null
      }
    })
  })
}

const MINIMO_PARA_ENSEÑAR_PORCENTAJE = 5

function porcentajeComunidad(block) {
  const dato = estadisticas[claveDePregunta(block)]
  if (!dato || dato.respondida < MINIMO_PARA_ENSEÑAR_PORCENTAJE) return ''
  const pct = Math.round((dato.acertada / dato.respondida) * 100)
  return pct >= 50
    ? ` · La acierta el ${pct} % de la comunidad.`
    : ` · Solo la acierta el ${pct} % de la comunidad.`
}

function showExplanation(isCorrect, block) {
  const explanationEl = stage.querySelector('.quiz-explanation')
  if (!explanationEl) return
  const abre = block.__repesca
    ? isCorrect ? '¡Esta vez sí! ' : 'Otra vez no… '
    : isCorrect ? '¡Correcto! ' : '¡Casi! '
  explanationEl.textContent = `${abre}${block.explanation || ''}${porcentajeComunidad(block)}`
  explanationEl.classList.remove('hidden')
}

// ¿Es el curso de la semana? (1590, js/curso-semana.js). Lo elegido en /admin o, si no, el turno.
async function esElCursoDeLaSemana(id) {
  const { leerElegido, cursosPublicados, cursoDeLaSemana } = await import('./curso-semana.js')
  const valor = await leerElegido(supabase)
  const lista = await cursosPublicados(supabase, esPractica)
  return cursoDeLaSemana(valor, lista) === id
}
const MULTIPLICADOR_SEMANA = 2

async function cerrarYGuardar(resumen) {
  // El curso de la semana (1590) da el doble: al terminarlo la primera vez y al
  // subir de medalla. Sin saberlo (sin red), lo normal.
  const deLaSemana = await esElCursoDeLaSemana(guide.id).catch(() => false)
  const por = deLaSemana ? MULTIPLICADOR_SEMANA : 1
  const xpCurso = (guide.xp_reward || 20) * por
  const avisar = (texto) => {
    const warning = document.getElementById('rewardSaveWarning')
    if (warning) {
      warning.textContent = texto
      warning.classList.remove('hidden')
    }
    showToast(texto)
  }

  try {
    await markCourseCompleted(session.user.id, guide.id, esPrimeraPartida ? xpCurso : 0)
  } catch {
    avisar('No hemos podido guardar tu progreso. Vuelve a entrar al curso más tarde para que cuente.')
  }

  const guardada = await guardarPartida(session.user.id, guide.id, resumen, Date.now() - empezadoEn)

  const medallaFinal = guardada ? guardada.medal : resumen.medal
  const ganadoPorMedalla = xpPorMejoraDeMedalla(mejorAnterior?.medal, medallaFinal) * por
  if (ganadoPorMedalla > 0) {
    try {
      await addXP(session.user.id, ganadoPorMedalla)
    } catch {
      // Ya queda registrado en client_errors.
    }
  }

  const elXp = document.getElementById('rewardXp')
  if (elXp) {
    const trozos = []
    if (esPrimeraPartida) trozos.push(`+${xpCurso} XP por terminar el curso`)
    if (ganadoPorMedalla > 0) trozos.push(`+${ganadoPorMedalla} XP por subir a ${NOMBRE_MEDALLA[medallaFinal].toLowerCase()}`)
    if (trozos.length && deLaSemana) trozos.push('×2 por ser el curso de la semana')
    if (trozos.length) {
      elXp.textContent = trozos.join(' · ')
      elXp.classList.remove('hidden')
    }
  }

  const elRecord = document.getElementById('rewardRecord')
  if (elRecord) {
    if (!mejorAnterior) {
      elRecord.textContent = esPrimeraPartida ? 'Tu primera marca en este curso.' : ''
    } else if (resumen.score > mejorAnterior.score) {
      elRecord.textContent = `¡Nueva mejor marca! Antes tenías ${mejorAnterior.score}.`
      elRecord.classList.add('reward-record-nuevo')
    } else {
      elRecord.textContent = `Tu mejor marca sigue siendo ${mejorAnterior.score}.`
    }
  }

  const tabla = document.getElementById('rewardTabla')
  if (tabla) {
    const filas = await clasificacionDeCurso(guide.id)
    tabla.innerHTML = tablaHtml(filas, session.user.id)
  }
  // ¿Con este se completa su tema? (1591) Entonces, su insignia (los logros
  // `cursos_tema`, uno por tema; sin la migración no hay ninguno y no pasa nada).
  void temasCompletosTrasEste()
    .then((temas) => (temas.length ? checkAchievements(session.user.id, { temasCompletos: temas }) : null))
    .catch(() => {})
}

// El tema de esta guía, si ya tienes hechos todos sus cursos (este incluido).
async function temasCompletosTrasEste() {
  const slug = guide?.categories?.slug
  if (!slug || !guide.category_id) return []
  const { data: delTema } = await supabase.from('guides').select('id, blocks').eq('kind', 'guide').eq('category_id', guide.category_id).not('published_at', 'is', null)
  const ids = (delTema || []).filter((g) => Array.isArray(g.blocks) && g.blocks.some(esPractica)).map((g) => g.id)
  if (!ids.length) return []
  const { data: hechos } = await supabase.from('user_progress').select('guide_id').eq('user_id', session.user.id).eq('status', 'completed').in('guide_id', ids)
  const tengo = new Set([guide.id, ...(hechos || []).map((h) => h.guide_id)])
  return ids.every((id) => tengo.has(id)) ? [slug] : []
}

async function pintarSaltoLiga(ligaAntes) {
  const el = document.getElementById('rewardLiga')
  if (!el || !session) return
  const despues = await clasificacionSemanal()
  const texto = textoSaltoLiga(puestoDe(ligaAntes, session.user.id), puestoDe(despues, session.user.id))
  if (!texto) return
  el.textContent = texto
  el.classList.remove('hidden')
}

// Cerrar una partida del reto diario o del repaso.
async function cerrarYGuardarReto(resumen) {
  const elXp = document.getElementById('rewardXp')
  const decir = (texto) => {
    if (!elXp) return
    elXp.textContent = texto
    elXp.classList.remove('hidden')
  }

  if (modo === 'diario') {
    let ligaAntes = []
    try {
      ligaAntes = await clasificacionSemanal()
    } catch {}
    const guardado = await guardarReto(session.user.id, resumen)
    if (guardado) {
      diasJugados(session.user.id).then((dias) => {
        rachaDeHoy = rachaDeDias(dias, hoyISO())
      }).catch(() => {})
      pintarSaltoLiga(ligaAntes).catch(() => {})
      import('./retos-datos.js')
        .then(({ guardarResultado }) => guardarResultado('reto', hoyISO(), { aciertos: resumen.correct, total: resumen.total }))
        .catch(() => {})
      try {
        await addXP(session.user.id, XP_RETO_DIARIO)
        decir(`+${XP_RETO_DIARIO} XP por el reto de hoy`)
      } catch {
        // Ya queda registrado en client_errors.
      }
    } else {
      decir('El reto de hoy ya estaba jugado.')
    }
  } else {
    const ganado = resumen.correct * XP_POR_RECUPERADA
    if (ganado > 0) {
      try {
        await addXP(session.user.id, ganado)
        decir(`+${ganado} XP por recuperar ${resumen.correct} ${resumen.correct === 1 ? 'pregunta' : 'preguntas'}`)
      } catch {
        // Ya queda registrado en client_errors.
      }
    }
  }

  const elRecord = document.getElementById('rewardRecord')
  if (elRecord) {
    elRecord.textContent =
      modo === 'diario'
        ? 'Mañana hay cinco preguntas nuevas.'
        : resumen.correct === resumen.total
          ? 'Todas recuperadas. Fuera de la cola de repaso.'
          : 'Las que has vuelto a fallar seguirán esperándote.'
  }
}

async function setupBlockLogic(block) {
  if (esPractica(block)) {
    btnContinue.disabled = true
    btnContinue.classList.add('disabled')
  }

  if (block.type === 'quiz') {
    setupQuiz(block)
  } else if (block.type === 'truefalse') {
    setupTrueFalse(block)
  } else if (block.type === 'fillblank') {
    setupFillBlank(block)
  } else if (block.type === 'match') {
    setupMatch(block)
  } else if (block.type === 'order') {
    setupOrder(block)
  } else if (block.type === 'cartaquiz') {
    setupCartaQuiz(block)
  } else if (block.type === 'zonas') {
    setupZonas(block)
  } else if (block.type === 'intruso') {
    setupIntruso(block)
  } else if (block.type === 'desliza') {
    setupDesliza(block)
  } else if (block.type === 'memoria') {
    setupMemoria(block)
  } else if (block.type === 'escribe') {
    setupEscribe(block)
  } else if (block.type === 'diferencias') {
    setupDiferencias(block)
  } else if (block.type === 'clasifica') {
    setupClasifica(block)
  } else if (block.type === 'checklist') {
    btnContinue.disabled = true
    btnContinue.classList.add('disabled')

    const items = stage.querySelectorAll('.checklist-item')
    items.forEach((item) => {
      item.addEventListener('click', () => {
        item.classList.toggle('checked')
        const allChecked = Array.from(items).every((i) => i.classList.contains('checked'))
        btnContinue.disabled = !allChecked
        btnContinue.classList.toggle('disabled', !allChecked)
      })
    })
  } else if (block.type === 'reward') {
    btnContinue.style.display = 'none'
    const resumen = ultimoResumen
    animateXP(resumen.score)
    if (resumen.medal) {
      burstConfetti()
      sonar('final')
      if (resumen.medal === 'oro') mascotaDice('¡Pleno! Ni un fallo.')
    }

    const btnRepetir = document.getElementById('btnRepetir')
    if (btnRepetir) btnRepetir.addEventListener('click', () => window.location.reload())

    const btnPresumir = document.getElementById('btnPresumir')
    if (btnPresumir && ultimoResumen) {
      btnPresumir.addEventListener('click', async () => {
        const { abrirHojaCompartir } = await import('./compartir-hoja.js')
        const texto = textoParaCompartir({ dia: hoyISO(), tira: ultimoResumen.tira, correct: ultimoResumen.correct, total: ultimoResumen.total, medal: ultimoResumen.medal, rachaDias: rachaDeHoy })
        await abrirHojaCompartir({
          titulo: 'El reto de hoy',
          texto,
          nombre: `reto-${numeroDelDia(hoyISO())}`,
          imagen: async (formato) => {
            const [{ pintarResultadoReto }, portadaMod] = await Promise.all([import('./reto-imagen.js'), import('./reto-portada.js')])
            const { foto, tono, chip, proporcion } = await portadaDeHoy(portadaMod)
            return pintarResultadoReto(document.createElement('canvas'), {
              arriba: 'PokeDoc · reto diario',
              titulo: 'El reto de hoy',
              cuenta: `${ultimoResumen.correct}/${ultimoResumen.total}`,
              numero: numeroDelDia(hoyISO()),
              tira: ultimoResumen.tira,
              racha: rachaDeHoy,
              medalla: ultimoResumen.medal,
              lema: '5 preguntas de Pokémon TCG, cada día',
              enlace: ENLACE_RETO,
              foto,
              fotoProporcion: proporcion,
              tono,
              chip,
              formato,
            })
          },
        })
      })
    }

    if (session) {
      if (modo === 'curso') await cerrarYGuardar(resumen)
      else await cerrarYGuardarReto(resumen)
    }
  } else {
    btnContinue.disabled = false
    btnContinue.classList.remove('disabled')
  }
}

function renderBlock(index, direction = 'forward') {
  const block = secuencia[index]
  btnContinue.style.display = ''
  btnContinue.textContent = index === secuencia.length - 1 ? 'Finalizar' : modo === 'curso' && index === 0 && block.type === 'hook' ? 'Empezar' : 'Continuar →'
  // Sin «Anterior» (1586): el curso va hacia delante, como los retos; lo fallado vuelve al final.
  btnPrevious.classList.add('hidden')
  quitarFranja()

  const outClass = direction === 'forward' ? 'slide-out-left' : 'slide-out-right'
  const inClass = direction === 'forward' ? 'slide-in-right' : 'slide-in-left'

  stage.classList.add(outClass)

  setTimeout(() => {
    stage.innerHTML = conEscena(block, getBlockHTML(block), { guide, modo })
    stage.classList.remove(outClass)
    stage.classList.add(inClass)
    setTimeout(() => stage.classList.remove(inClass), 300)

    updateProgress()
    setupBlockLogic(block)
    if (modo === 'curso') despuesDePintar(block)
  }, 300)
}

function renderLocked(message) {
  stage.innerHTML = `
    <div class="block" style="text-align: center;">
      <span style="display:flex; justify-content:center;">${icons.lock(40)}</span>
      <h2>Contenido Pro</h2>
      <p class="block-body">${escapeHtml(message)}</p>
    </div>`
  btnContinue.style.display = 'none'
  btnPrevious.classList.add('hidden')
}

function empezarPartidaSuelta(preguntas, { titular, subtexto }) {
  secuencia = [
    { type: 'hook', emoji: modo === 'diario' ? 'flame' : 'refreshCw', headline: titular, subtext: subtexto },
    ...preguntas,
    { type: 'reward' },
  ]
  partida = nuevaPartida(preguntas.length)
  empezadoEn = Date.now()
  currentIndex = 0
  pintarHud()
  renderBlock(0)
}

function pantallaVacia(titulo, texto) {
  stage.innerHTML = `
    <div class="block" style="text-align:center;">
      <h2 class="block-title">${escapeHtml(titulo)}</h2>
      <p class="block-body">${escapeHtml(texto)}</p>
      <div class="reward-actions" style="justify-content:center;">
        <a href="/aprender.html" class="btn-primary">Ir a los cursos →</a>
      </div>
    </div>`
  btnContinue.style.display = 'none'
  btnPrevious.classList.add('hidden')
}

async function cargarReto() {
  session = await getSession()
  esPrimeraPartida = false // no hay XP por bloque en el reto ni en el repaso

  if (modo === 'diario') {
    if (session) {
      const jugado = await yaJugadoHoy(session.user.id)
      if (jugado) {
        pantallaVacia(
          'El reto de hoy ya está jugado',
          `Hiciste ${jugado.correct} de ${jugado.total}. Vuelve mañana: hay cinco preguntas nuevas.`
        )
        return
      }
    }
    const preguntas = await preguntasDelDia()
    if (!preguntas.length) {
      pantallaVacia('Todavía no hay reto', 'Hacen falta cursos publicados con preguntas para poder montarlo.')
      return
    }
    estadisticas = {}
    preguntasDeHoy = preguntas
    empezarPartidaSuelta(preguntas, {
      titular: 'El reto de hoy',
      subtexto: `${preguntas.length} preguntas sacadas de los cursos. Las mismas para todo el mundo.`,
    })
    return
  }

  // Repaso
  if (!session) {
    pantallaVacia('El repaso es tuyo', 'Entra con tu cuenta para repasar lo que has fallado.')
    return
  }
  const preguntas = await preguntasDeRepaso(session.user.id)
  if (!preguntas.length) {
    pantallaVacia('No tienes nada que repasar', 'Aquí van apareciendo las preguntas que falles, unos días después.')
    return
  }
  estadisticas = {}
  empezarPartidaSuelta(preguntas, {
    titular: 'Repaso',
    subtexto: `${preguntas.length} ${preguntas.length === 1 ? 'pregunta que fallaste' : 'preguntas que fallaste'}. A ver si ahora sí.`,
  })
}

async function loadCourse() {
  const params = new URLSearchParams(window.location.search)
  const reto = params.get('reto') || (/^\/reto\/?$/.test(window.location.pathname) ? 'hoy' : null)
  if (reto === 'hoy') {
    location.replace('/retos')
    return
  }
  if (reto === 'repaso') {
    modo = reto === 'hoy' ? 'diario' : 'repaso'
    await cargarReto()
    return
  }

  if (params.get('vista') === 'editor' && window.parent !== window) {
    esperarAlEditor()
    return
  }

  const slug = params.get('slug')
  // Sin curso no hay nada que enseñar aquí: a la lista de Aprender (780, LO9).
  if (!slug) {
    location.replace('/aprender')
    return
  }

  const { data, error } = await supabase
    .from('guides')
    .select('*, categories(slug, name, pokemon)')
    .eq('slug', slug)
    .single()

  if (error || !data || !guideHasCourse(data)) {
    stage.innerHTML = `<p class="empty-state">Este curso todavía no está disponible.</p>`
    btnContinue.style.display = 'none'
    return
  }

  guide = data
  secuencia = data.blocks.map((b) => ({ ...b }))
  categorySlug = data.categories?.slug || null
  session = await getSession()

  partida = nuevaPartida(secuencia.filter(esPractica).length)
  empezadoEn = Date.now()
  pintarHud()

  // Abrir el curso NO suma lecturas a la guía (1585): «lecturas» son de la guía.

  if (MOSTRAR_PLANES && guide.is_pro) {
    let isPro = false
    if (session) {
      const { data: profile } = await supabase.from('user_profiles').select('is_pro').eq('id', session.user.id).single()
      isPro = !!profile?.is_pro
    }
    if (!isPro) {
      renderLocked(session ? 'Este curso es exclusivo para usuarios Pro.' : 'Inicia sesión con una cuenta Pro para acceder a este curso.')
      return
    }
  }

  currentIndex = 0

  if (session) {
    const [yaJugado, mejor, stats] = await Promise.all([
      haJugadoAntes(session.user.id, guide.id),
      mejorPartida(session.user.id, guide.id),
      estadisticasDelCurso(guide.id),
    ])
    esPrimeraPartida = !yaJugado
    mejorAnterior = mejor
    estadisticas = stats

    try {
      await markCourseStarted(session.user.id, guide.id)
    } catch {
      showToast('No hemos podido guardar que has empezado este curso.')
    }
  } else {
    estadisticas = await estadisticasDelCurso(guide.id)
  }

  renderBlock(currentIndex)
}

// El editor manda el curso entero cada vez que cambia algo, y la pantalla elegida.
function esperarAlEditor() {
  vistaEditor = true
  document.documentElement.classList.add('vista-editor')
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.tipo !== 'pokedoc-vista-curso') return
    const { guide: g, blocks, indice } = e.data
    if (!Array.isArray(blocks) || !blocks.length) {
      stage.innerHTML = '<p class="empty-state">Añade una pantalla y la verás aquí.</p>'
      btnContinue.style.display = 'none'
      return
    }
    guide = { id: null, ...g, blocks }
    secuencia = blocks.map((b) => ({ ...b }))
    categorySlug = g?.categories?.slug || null
    partida = nuevaPartida(secuencia.filter(esPractica).length)
    currentIndex = Math.max(0, Math.min(Number(indice) || 0, secuencia.length - 1))
    pintarHud()
    renderBlock(currentIndex)
  })
  window.parent.postMessage({ tipo: 'pokedoc-vista-lista' }, location.origin)
}

btnContinue.addEventListener('click', () => {
  if (btnContinue.disabled) return
  if (currentIndex < secuencia.length - 1) {
    currentIndex++
    if (!vistaEditor) persistIndex(currentIndex)
    renderBlock(currentIndex, 'forward')
  }
})

btnPrevious.addEventListener('click', () => {
  if (currentIndex === 0) return
  currentIndex--
  persistIndex(currentIndex)
  renderBlock(currentIndex, 'backward')
})

btnBack.addEventListener('click', () => {
  if (window.history.length > 1) {
    window.history.back()
  } else {
    window.location.href = categorySlug ? `/aprender?tema=${encodeURIComponent(categorySlug)}` : '/aprender'
  }
})

const btnSilencio = document.getElementById('btnSilencio')
function pintarSilencio() {
  if (btnSilencio) btnSilencio.innerHTML = silenciado() ? icons.volumeX(15) : icons.volume2(15)
}
btnSilencio?.addEventListener('click', () => {
  alternarSilencio()
  pintarSilencio()
  if (!silenciado()) sonar('acierto')
})
pintarSilencio()

loadCourse()
