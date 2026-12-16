// /admin → Cursos (tanda 1594, la F de «Cursos por temas»). Arriba, el curso de la
// semana: el que toca y elegir otro (o volver al turno). Debajo, una ficha por curso
// con su embudo (lecturas de la guía → empiezan → acaban → oro), dónde lo dejan los
// que no lo acaban y su peor pregunta. Las cuentas de toda la gente salen de
// `panel_de_cursos` (migración 1594, solo el equipo); sin ella, lo que se puede
// saber sin esa función (completados y oros de `cifras_de_cursos`).
import { supabase } from '../../js/supabase.js'
import { escapeHtml } from '../../js/html.js'
import { icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { esPractica } from '../../js/guia-contenido.js'
import { claveDePregunta } from '../../js/curso-juego.js'
import { COURSE_BLOCK_LABELS } from '../../js/block-editor.js'
import { CLAVE, lunesDe, cursoDeLaSemana, diasQueQuedan, elegidoDeLaSemana } from '../../js/curso-semana.js'
import { MINIMO_RESPUESTAS, textoCorto } from '../../js/curso-editor-visual.js'

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0)
const num = (n) => Number(n || 0).toLocaleString('es-ES')

// Dónde lo deja más gente: la pantalla con más abandonos (la 0 es la portada:
// lo abrieron y se fueron sin empezar).
export function dondeLoDejan(dejan, bloques) {
  const filas = Object.entries(dejan || {}).map(([i, n]) => ({ i: Number(i), n: Number(n) })).filter((f) => Number.isFinite(f.i) && f.n > 0)
  if (!filas.length) return null
  const total = filas.reduce((s, f) => s + f.n, 0)
  const peor = filas.sort((a, b) => b.n - a.n || a.i - b.i)[0]
  const b = bloques?.[peor.i]
  return { ...peor, total, tipo: b ? COURSE_BLOCK_LABELS[b.type]?.label || b.type : null, texto: b ? textoCorto(b, 60) : '' }
}

// La pregunta con peor acierto de un curso (con suficientes respuestas).
export function peorPregunta(bloques, stats) {
  let peor = null
  for (const b of bloques || []) {
    if (!esPractica(b)) continue
    const s = stats?.[claveDePregunta(b)]
    if (!s || !(s.respondida >= MINIMO_RESPUESTAS)) continue
    const p = pct(s.acertada, s.respondida)
    if (!peor || p < peor.pct) peor = { pct: p, n: s.respondida, texto: textoCorto(b, 90) }
  }
  return peor
}

// El embudo de un curso, en anchos relativos a quien más hay (las lecturas o, si
// no las hay, los que empiezan).
export function embudo({ lecturas = 0, empezados = 0, acabados = 0, oros = 0 }) {
  const tope = Math.max(lecturas, empezados, 1)
  return [
    { clave: 'lecturas', nombre: 'Leen la guía', n: lecturas },
    { clave: 'empiezan', nombre: 'Empiezan el curso', n: empezados },
    { clave: 'acaban', nombre: 'Lo acaban', n: acabados, pct: empezados ? pct(acabados, empezados) : null },
    { clave: 'oro', nombre: 'Con oro', n: oros },
  ].map((f) => ({ ...f, ancho: Math.max(f.n ? 3 : 0, pct(f.n, tope)) }))
}

const tonoDe = (p) => (p < 40 ? 'mal' : p < 60 ? 'regular' : 'bien')

function fichaHtml(c, { semana }) {
  // Sin la 1594 no se sabe cuántos empiezan: mejor sin ese paso que con un 0 falso.
  const fases = embudo(c).filter((f) => !(c.sinPanel && f.clave === 'empiezan'))
  const deja = dondeLoDejan(c.dejan, c.blocks)
  const peor = c.peor
  const enlace = `editor-guia.html?id=${encodeURIComponent(c.id)}`
  return `<article class="cur-ficha${c.id === semana ? ' de-semana' : ''}" data-curso="${escapeHtml(c.id)}">
    <header class="cur-cab">
      <div class="cur-titulo">
        ${c.id === semana ? `<span class="cur-chapa">${icons.flame(13)} Curso de la semana</span>` : ''}
        <a href="/curso.html?slug=${encodeURIComponent(c.slug)}" target="_blank" rel="noopener"><b>${escapeHtml(c.title)}</b></a>
        <small>${escapeHtml(c.tema || 'Sin tema')} · ${c.preguntas} ${c.preguntas === 1 ? 'pregunta' : 'preguntas'}</small>
      </div>
      <a class="btn-outline cur-editar" href="${enlace}">${icons.edit(14)} Editar</a>
    </header>
    <ol class="cur-embudo" aria-label="Embudo del curso">
      ${fases.map((f) => `<li class="cur-fase cur-${f.clave}"><span class="cur-fase-n">${num(f.n)}</span><span class="cur-fase-nombre">${f.nombre}${f.pct != null ? ` · <b>${f.pct} %</b>` : ''}</span><span class="cur-barra"><span style="width:${f.ancho}%"></span></span></li>`).join('')}
    </ol>
    <div class="cur-pies">
      ${c.sinPanel ? '<p class="cur-pie cur-aviso">Empiezan y dónde lo dejan: falta la migración 1594.</p>' : deja
        ? `<p class="cur-pie">${icons.logOut(14)} Lo deja más gente en la <b>pantalla ${deja.i + 1}</b>${deja.tipo ? ` (${escapeHtml(deja.tipo)}${deja.texto ? `: «${escapeHtml(deja.texto)}»` : ''})` : ''} · ${num(deja.n)} de ${num(deja.total)} a medias</p>`
        : '<p class="cur-pie cur-tenue">Nadie lo tiene a medias.</p>'}
      ${peor
        ? `<p class="cur-pie">Peor pregunta: <b class="cur-pct ${tonoDe(peor.pct)}">${peor.pct} %</b> de acierto (${num(peor.n)}) · «${escapeHtml(peor.texto)}» · <a href="${enlace}">arreglarla</a></p>`
        : `<p class="cur-pie cur-tenue">Ninguna pregunta con ${MINIMO_RESPUESTAS} respuestas todavía.</p>`}
    </div>
  </article>`
}

function semanaHtml(cursos, valor, semana) {
  const lunes = lunesDe()
  const elegido = elegidoDeLaSemana(valor, lunes)
  const actual = cursos.find((c) => c.id === semana)
  const dias = diasQueQuedan()
  return `<section class="cur-semana">
    <div class="cur-semana-txt">
      <span class="cur-semana-eti">Curso de la semana · ${dias} ${dias === 1 ? 'día' : 'días'} más · doble de XP</span>
      <b>${actual ? escapeHtml(actual.title) : 'Ninguno: aún no hay cursos de antes de este lunes'}</b>
      <small>${elegido ? 'Lo has elegido tú para esta semana.' : 'Va por turnos (el más antiguo que no ha tocado hace más). Elige otro si quieres destacarlo: sale también en Inicio.'}</small>
    </div>
    <div class="cur-semana-elegir">
      <label class="sr-only" for="curElegir">Elegir el curso de esta semana</label>
      <select id="curElegir">
        ${cursos.map((c) => `<option value="${escapeHtml(c.id)}"${c.id === semana ? ' selected' : ''}>${escapeHtml(c.title)}</option>`).join('')}
      </select>
      <button type="button" class="btn-primary" id="curElegirBtn">Elegir para esta semana</button>
      ${elegido ? '<button type="button" class="btn-outline" id="curTurnoBtn">Volver al turno</button>' : ''}
    </div>
  </section>`
}

const ORDENES = {
  abandono: { nombre: 'Más abandono', f: (a, b) => (a.empezados ? a.acabados / a.empezados : 1) - (b.empezados ? b.acabados / b.empezados : 1) || b.empezados - a.empezados },
  empezados: { nombre: 'Más empezados', f: (a, b) => b.empezados - a.empezados },
  peor: { nombre: 'Peor pregunta', f: (a, b) => (a.peor?.pct ?? 101) - (b.peor?.pct ?? 101) },
  nuevos: { nombre: 'Más nuevos', f: (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) },
}

export async function montarCursos(hueco) {
  hueco.innerHTML = '<p class="admin-note">Cargando…</p>'
  const [guiasR, statsR, panelR, ajusteR] = await Promise.all([
    supabase.from('guides').select('id, slug, title, blocks, view_count, published_at, categories(name)').eq('kind', 'guide').not('published_at', 'is', null),
    supabase.from('question_stats').select('guide_id, question_key, times_answered, times_correct').limit(10000),
    supabase.rpc('panel_de_cursos'),
    supabase.from('site_settings').select('value').eq('key', CLAVE).maybeSingle(),
  ])
  const guias = (guiasR.data || []).filter((g) => Array.isArray(g.blocks) && g.blocks.some(esPractica))
  if (!guias.length) {
    hueco.innerHTML = '<p class="admin-note">Todavía no hay cursos publicados.</p>'
    return
  }
  const statsPor = {}
  for (const f of statsR.data || []) (statsPor[f.guide_id] ||= {})[f.question_key] = { respondida: f.times_answered, acertada: f.times_correct }

  let panel = panelR.error ? null : panelR.data || []
  let respaldo = {}
  if (!panel) {
    // Sin la 1594 (o sin el doble factor): lo que sí se puede saber.
    const { data } = await supabase.rpc('cifras_de_cursos', { p_ids: guias.map((g) => g.id) })
    respaldo = Object.fromEntries((data || []).map((f) => [f.guide_id, f]))
  }
  const panelPor = Object.fromEntries((panel || []).map((f) => [f.guide_id, f]))
  const cursos = guias.map((g) => {
    const p = panelPor[g.id] || {}
    const r = respaldo[g.id] || {}
    return {
      id: g.id,
      slug: g.slug,
      title: g.title,
      blocks: g.blocks,
      published_at: g.published_at,
      tema: g.categories?.name || null,
      preguntas: g.blocks.filter(esPractica).length,
      lecturas: Number(g.view_count || 0),
      empezados: Number(p.empezados || 0),
      acabados: Number(p.acabados ?? r.completados ?? 0),
      oros: Number(p.oros ?? r.oros ?? 0),
      dejan: p.dejan || {},
      sinPanel: !panel,
      peor: peorPregunta(g.blocks, statsPor[g.id]),
    }
  })

  let valor = ajusteR.data?.value || null
  let orden = 'abandono'
  const pintar = () => {
    const semana = cursoDeLaSemana(valor, cursos)
    const lista = cursos.slice().sort(ORDENES[orden].f)
    const tot = cursos.reduce((s, c) => ({ e: s.e + c.empezados, a: s.a + c.acabados, o: s.o + c.oros }), { e: 0, a: 0, o: 0 })
    hueco.innerHTML = `${semanaHtml(cursos.slice().sort((a, b) => a.title.localeCompare(b.title, 'es')), valor, semana)}
      <div class="cur-resumen">
        <span><b>${cursos.length}</b> cursos</span>
        ${panel ? `<span><b>${num(tot.e)}</b> empezados</span>` : ''}
        <span><b>${num(tot.a)}</b> acabados${panel && tot.e ? ` (${pct(tot.a, tot.e)} %)` : ''}</span>
        <span><b>${num(tot.o)}</b> con oro</span>
        <label class="cur-orden">Ordenar
          <select id="curOrden">${Object.entries(ORDENES).map(([k, o]) => `<option value="${k}"${k === orden ? ' selected' : ''}>${o.nombre}</option>`).join('')}</select>
        </label>
      </div>
      ${panelR.error ? `<p class="admin-note cur-aviso">${/Solo para el equipo|42501/.test(panelR.error.message || '') ? 'Para ver quién empieza y dónde lo deja, entra con el doble factor.' : 'Ejecuta supabase-migration-1594-panel-de-cursos.sql para ver cuántos empiezan cada curso y dónde lo dejan.'}</p>` : ''}
      <div class="cur-lista">${lista.map((c) => fichaHtml(c, { semana })).join('')}</div>`
  }
  pintar()

  hueco.addEventListener('change', (e) => {
    if (e.target.id === 'curOrden') { orden = e.target.value; pintar() }
  })
  hueco.addEventListener('click', async (e) => {
    const elegir = e.target.closest('#curElegirBtn')
    const turno = e.target.closest('#curTurnoBtn')
    if (!elegir && !turno) return
    const btn = elegir || turno
    btn.disabled = true
    try {
      if (elegir) {
        const c = cursos.find((x) => x.id === document.getElementById('curElegir').value)
        if (!c) return
        // Con slug y título: Inicio lo pinta sin otra consulta (1590).
        const nuevo = { semana: lunesDe(), guide_id: c.id, slug: c.slug, title: c.title }
        const { error } = await supabase.from('site_settings').upsert({ key: CLAVE, value: nuevo }, { onConflict: 'key' })
        if (error) throw error
        valor = nuevo
        showToast(`«${c.title}» es el curso de esta semana.`)
      } else {
        const { error } = await supabase.from('site_settings').delete().eq('key', CLAVE)
        if (error) throw error
        valor = null
        showToast('El curso de la semana vuelve a ir por turnos.')
      }
      pintar()
    } catch (err) {
      showToast('No se ha podido guardar: ' + (err?.message || err), 'error')
      btn.disabled = false
    }
  })
}
