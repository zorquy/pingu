import { supabase } from './supabase.js'
import { escapeHtml, getProfile, requireAuth, slugify, uploadGuideImage } from './app.js'
import {
  renderCourseBlockEditor,
  renderReferenceBlocksHtml,
  flattenReferenceBlocksToText,
  COURSE_BLOCK_DEFAULTS,
} from './block-editor.js'
import { initRichTextEditor, richTextToolbarHtml } from './richtext-editor.js'
import { showToast } from './toast.js'
import { loadDraft, clearDraft, startAutosave } from './editor-autosave.js'
import { attachEmojiPicker } from './emoji-picker.js'
import { rutaDeArticulo } from './articulos.js'
import { addXP } from './gamification.js'
import { createNotification } from './notifications.js'

const params = new URLSearchParams(window.location.search)
const guideId = params.get('id')

let currentSession = null
let existingGuide = null
// La firma de una noticia (1561): solo la elige quien es creador.
let puedoFirmarComoCreador = false
const firmaElegida = () => document.querySelector('#mgFirmaCampo [aria-pressed="true"]')?.dataset.firma || 'equipo'
let courseBlocks = []
let refBlocks = []
let coverImageUrl = ''
let draftScope = null
let stopAutosave = () => {}
let soyAdmin = false
let soyRedactor = false
let soyRedaccion = false
const esNoticia = () => soyRedactor && document.getElementById('mgKind').value === 'news'

function updateCoverImagePreview() {
  document.getElementById('mgCoverImagePreview').src = coverImageUrl
  document.getElementById('mgCoverImagePreview').classList.toggle('hidden', !coverImageUrl)
  document.getElementById('btnRemoveCoverImage').classList.toggle('hidden', !coverImageUrl)
}

function captureState() {
  return {
    title: document.getElementById('mgTitle').value,
    category_id: document.getElementById('mgCategory').value,
    cover_emoji: document.getElementById('mgCoverEmoji').value,
    cover_image: coverImageUrl,
    description: document.getElementById('mgDescription').value,
    level: document.getElementById('mgLevel').value,
    refBlocks,
    courseBlocks,
  }
}

function applyDraftState(state) {
  document.getElementById('mgTitle').value = state.title || ''
  if (state.category_id) document.getElementById('mgCategory').value = state.category_id
  document.getElementById('mgCoverEmoji').value = state.cover_emoji || ''
  coverImageUrl = state.cover_image || ''
  updateCoverImagePreview()
  document.getElementById('mgDescription').value = state.description || ''
  document.getElementById('mgLevel').value = state.level || 'beginner'
  refBlocks = state.refBlocks || []
  courseBlocks = state.courseBlocks || []
}

function setRefHtml(html) {
  refBlocks = html.trim() ? [{ type: 'richtext', html }] : []
  updateCourseGate()
}

async function loadCategoriesForSelect(selectedId) {
  const { data } = await supabase.from('categories').select('id, name').order('order_pos')
  const categories = data || []
  document.getElementById('mgCategory').innerHTML = categories
    .map((c) => `<option value="${c.id}" ${c.id === selectedId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`)
    .join('')
  return categories
}

function updateCourseGate() {
  const locked = refBlocks.length === 0
  document.getElementById('courseLockedNotice').classList.toggle('hidden', !locked)
  document.getElementById('courseBlockEditorContent').classList.toggle('hidden', locked)
  document.getElementById('btnToggleRefPreview').classList.toggle('hidden', locked)
  if (locked) document.getElementById('refPreviewPanel').classList.add('hidden')
}

function renderRef() {
  const toolbarEl = document.getElementById('refRteToolbar')
  toolbarEl.innerHTML = richTextToolbarHtml({ cajas: true })
  const initialHtml = refBlocks.length === 1 && refBlocks[0].type === 'richtext' ? refBlocks[0].html : renderReferenceBlocksHtml(refBlocks)
  initRichTextEditor({
    toolbarEl,
    surfaceEl: document.getElementById('refRteSurface'),
    initialHtml,
    onChange: setRefHtml,
    uploadImage: (file) => uploadGuideImage(currentSession.user.id, file),
  })
  setRefHtml(initialHtml)
}

function marcarEnRevision() {
  document.getElementById('btnSaveDraft').classList.add('hidden')
  document.getElementById('btnSubmit').textContent = 'Guardar cambios'
  const aviso = document.getElementById('editorAvisoRevision')
  aviso.textContent =
    'Esta guía está en revisión. Puedes seguir editándola: el equipo revisará la última versión que hayas guardado.'
  aviso.classList.remove('hidden')
}

function marcarPublicada() {
  document.getElementById('btnSaveDraft').classList.add('hidden')
  document.getElementById('btnSubmit').textContent = 'Guardar cambios'
  const aviso = document.getElementById('editorAvisoRevision')
  aviso.textContent =
    'Esta guía está publicada. Lo que guardes aquí se ve en la web al momento, así que revísalo antes.'
  aviso.classList.remove('hidden')
}

const estadoDelBotonPrincipal = () =>
  existingGuide?.review_status === 'approved' || esNoticia() || soyRedaccion ? 'approved' : 'pending'

function vestirSegunElTipo() {
  const noticia = esNoticia()
  document.getElementById('mgFirmaCampo')?.classList.toggle('hidden', !(noticia && puedoFirmarComoCreador))
  const estado = existingGuide?.review_status
  const editando = !!existingGuide?.id
  document.getElementById('editorTitle').textContent =
    `${editando ? 'Editar' : 'Nueva'} ${noticia ? 'noticia' : 'guía'}`
  document.getElementById('mgTitle').placeholder = noticia ? 'Titular de la noticia' : 'Título de la guía'
  document.getElementById('btnSubmit').textContent =
    estado === 'approved' ? 'Guardar cambios'
      : noticia ? 'Publicar noticia'
        : soyRedaccion ? 'Publicar guía'
          : estado === 'pending' ? 'Guardar cambios'
          : 'Enviar a revisión'
  const aviso = document.getElementById('editorAvisoRevision')
  if (noticia && estado === 'approved') {
    aviso.textContent = 'Esta noticia está publicada. Lo que guardes aquí se ve en la web al momento, así que revísalo antes.'
  } else if (noticia && estado === 'pending') {
    aviso.textContent = 'Esta noticia está en la cola de revisión. Como redactor/a, puedes publicarla tú.'
  } else if (!noticia && soyRedaccion && estado !== 'approved') {
    document.getElementById('btnSaveDraft').classList.toggle('hidden', estado === 'pending')
    aviso.textContent = estado === 'pending'
      ? 'Esta guía está en la cola de revisión. Con el rol de Redacción puedes publicarla tú.'
      : 'Tienes el rol de Redacción: al publicar, la guía sale en la web al momento.'
    aviso.classList.remove('hidden')
  } else if (estado === 'approved') {
    marcarPublicada()
  } else if (estado === 'pending') {
    marcarEnRevision()
  } else if (noticia) {
    aviso.classList.add('hidden')
    document.getElementById('btnSaveDraft').classList.remove('hidden')
  }
}

function renderCourse() {
  renderCourseBlockEditor(document.getElementById('blockEditorList'), courseBlocks, (file) => uploadGuideImage(currentSession.user.id, file))
}

async function loadExistingGuide(session) {
  const { data, error } = await supabase.from('guides').select('*').eq('id', guideId).single()
  if (error || !data || data.author_id !== session.user.id) {
    window.location.href = 'perfil.html'
    return
  }
  if (!['draft', 'rejected', 'pending', 'approved'].includes(data.review_status)) {
    window.location.href = 'perfil.html'
    return
  }
  existingGuide = data
  document.getElementById('editorTitle').textContent = 'Editar guía'
  if (data.review_status === 'pending') marcarEnRevision()
  if (data.review_status === 'approved') marcarPublicada()
  document.getElementById('mgTitle').value = data.title || ''
  document.getElementById('mgCoverEmoji').value = data.cover_emoji || ''
  coverImageUrl = data.cover_image || ''
  updateCoverImagePreview()
  document.getElementById('mgDescription').value = data.description || ''
  document.getElementById('mgLevel').value = data.level || 'beginner'
  courseBlocks = JSON.parse(JSON.stringify(data.blocks || []))
  refBlocks = JSON.parse(JSON.stringify(data.reference_blocks || []))
}

function buildPayload(reviewStatus) {
  const title = document.getElementById('mgTitle').value.trim()
  return {
    title,
    slug: existingGuide?.slug || `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`,
    category_id: document.getElementById('mgCategory').value,
    cover_emoji: document.getElementById('mgCoverEmoji').value.trim(),
    cover_image: coverImageUrl || null,
    description: document.getElementById('mgDescription').value.trim(),
    level: document.getElementById('mgLevel').value,
    ...(soyRedactor ? { kind: document.getElementById('mgKind').value } : {}),
    // Solo se manda si hay algo que decir (elegida «creador», o lo era): sin la
    // migración 1561 la columna no existe y guardar fallaría entero.
    ...(puedoFirmarComoCreador && esNoticia() && (firmaElegida() === 'creador' || existingGuide?.firma === 'creador') ? { firma: firmaElegida() } : {}),
    ...(soyRedaccion
      ? {
          tambien_en_nombre: document.getElementById('mgTambienNombre').value.trim() || null,
          tambien_en_url: document.getElementById('mgTambienUrl').value.trim() || null,
        }
      : {}),
    blocks: courseBlocks,
    reference_blocks: refBlocks,
    search_content: flattenReferenceBlocksToText(refBlocks),
    author_id: currentSession.user.id,
    review_status: reviewStatus,
    submitted_at:
      reviewStatus === 'pending' && existingGuide?.review_status !== 'pending'
        ? new Date().toISOString()
        : existingGuide?.submitted_at || null,
    estimated_mins: existingGuide?.estimated_mins || 5,
    xp_reward: existingGuide?.xp_reward || 20,
    guide_rarity: existingGuide?.guide_rarity || 'bronze',
    is_pro: false,
    tags: existingGuide?.tags || [],
  }
}

let saving = false

async function save(reviewStatus) {
  if (saving) return
  const title = document.getElementById('mgTitle').value.trim()
  if (!title) {
    showToast('Ponle un título a tu guía antes de guardar.')
    return
  }
  if (reviewStatus !== 'draft' && refBlocks.length === 0) {
    showToast(
      existingGuide?.review_status === 'approved'
        ? 'La guía está publicada: no puedes dejarla sin contenido.'
        : existingGuide?.review_status === 'pending'
          ? 'La guía no puede quedarse sin contenido mientras está en revisión.'
          : 'Añade contenido en la Guía antes de enviarla a revisión.'
    )
    return
  }

  saving = true
  document.getElementById('btnSaveDraft').disabled = true
  document.getElementById('btnSubmit').disabled = true

  const publicarNueva = !existingGuide?.id && reviewStatus === 'approved'
  const payload = buildPayload(publicarNueva ? 'draft' : reviewStatus)

  let id = existingGuide?.id || null
  let error = null
  if (id) {
    ;({ error } = await supabase.from('guides').update(payload).eq('id', id))
  } else {
    const r = await supabase.from('guides').insert(payload).select('id').single()
    error = r.error
    id = r.data?.id || null
  }
  if (!error && publicarNueva && id) {
    ;({ error } = await supabase.from('guides').update({ review_status: 'approved' }).eq('id', id))
  }
  if (error) {
    showToast('No se pudo guardar la guía: ' + error.message)
    saving = false
    document.getElementById('btnSaveDraft').disabled = false
    document.getElementById('btnSubmit').disabled = false
    return
  }
  stopAutosave()
  clearDraft(draftScope)
  if (reviewStatus === 'approved' && (esNoticia() || soyRedaccion) && id) {
    const { data: fila } = await supabase
      .from('guides')
      .select('id, kind, slug, title, published_at, xp_reward')
      .eq('id', id)
      .maybeSingle()
    if (fila?.published_at) {
      if (fila.kind === 'guide' && existingGuide?.review_status !== 'approved') {
        await avisarDeGuiaPublicada(fila).catch(() => {})
      }
      window.location.href = rutaDeArticulo(fila.kind, fila.slug)
      return
    }
  }
  window.location.href = 'perfil.html'
}

async function avisarDeGuiaPublicada(fila) {
  const yo = currentSession.user.id
  if (!soyAdmin) await addXP(yo, fila.xp_reward || 20)
  const { data: seguidores } = await supabase.from('user_follows').select('follower_id').eq('following_id', yo)
  for (const s of seguidores || []) {
    await createNotification({ recipientId: s.follower_id, actorId: yo, type: 'followed_guide_published', title: 'Nueva guía publicada', body: fila.title, link: rutaDeArticulo('guide', fila.slug) })
  }
}

function wireTabs() {
  document.getElementById('editorTabs').querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('editorTabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'))
      document.querySelectorAll('.tab-panel[id^="etab-"]').forEach((p) => p.classList.remove('active'))
      btn.classList.add('active')
      document.getElementById(`etab-${btn.dataset.etab}`).classList.add('active')
    })
  })
}

async function init() {
  currentSession = await requireAuth()
  if (!currentSession) return

  wireTabs()
  attachEmojiPicker(document.getElementById('mgCoverEmoji'), { abierto: true })

  if (guideId) await loadExistingGuide(currentSession)

  const miPerfil = await getProfile(currentSession.user.id)
  soyAdmin = !!miPerfil?.is_admin
  soyRedaccion = soyAdmin || !!miPerfil?.is_writer
  soyRedactor = soyAdmin || soyRedaccion || !!miPerfil?.is_news_writer
  if (soyRedaccion) {
    document.getElementById('mgTambienCampo').classList.remove('hidden')
    document.getElementById('mgTambienNombre').value = existingGuide?.tambien_en_nombre || ''
    document.getElementById('mgTambienUrl').value = existingGuide?.tambien_en_url || ''
  }
  if (soyRedactor) {
    const tipo = document.getElementById('mgKind')
    document.getElementById('mgKindCampo').classList.remove('hidden')
    tipo.value = existingGuide?.kind || (params.get('tipo') === 'noticia' ? 'news' : 'guide')
    // Una noticia publicada no vuelve a guía (la base tampoco lo deja).
    tipo.disabled = !soyAdmin && existingGuide?.kind === 'news' && existingGuide?.review_status === 'approved'
    tipo.addEventListener('change', vestirSegunElTipo)
    puedoFirmarComoCreador = !!miPerfil?.is_creator
    if (puedoFirmarComoCreador) {
      const campo = document.getElementById('mgFirmaCampo')
      const poner = (f) => { for (const b of campo.querySelectorAll('[data-firma]')) b.setAttribute('aria-pressed', String(b.dataset.firma === f)) }
      poner(existingGuide?.firma === 'creador' ? 'creador' : 'equipo')
      campo.addEventListener('click', (e) => { const b = e.target.closest('[data-firma]'); if (b) poner(b.dataset.firma) })
    }
    vestirSegunElTipo()
  }

  const tituloPedido = params.get('titulo')
  if (!guideId && tituloPedido) {
    document.getElementById('mgTitle').value = tituloPedido.slice(0, 120)
    const pedidaPor = params.get('peticion')
    if (pedidaPor) {
      const aviso = document.createElement('p')
      aviso.className = 'subtext editor-desde-peticion'
      aviso.textContent = 'Estás escribiendo una guía que ha pedido alguien de la comunidad. Cuando la publiques, podrás avisarles desde Comunidad → Peticiones.'
      document.getElementById('mgTitle').closest('.form-group')?.after(aviso)
    }
  }
  await loadCategoriesForSelect(existingGuide?.category_id)

  draftScope = `${currentSession.user.id}:${guideId || 'new'}`
  const draft = loadDraft(draftScope)
  if (draft && confirm('Hay un borrador sin guardar de esta guía (autoguardado). ¿Quieres recuperarlo?')) {
    applyDraftState(draft.data)
  }

  renderRef()
  renderCourse()
  updateCourseGate()
  stopAutosave = startAutosave(draftScope, captureState)

  document.getElementById('btnAddCourseBlock').addEventListener('click', () => {
    courseBlocks.push({ ...COURSE_BLOCK_DEFAULTS.concept })
    renderCourse()
  })

  document.getElementById('btnUploadCoverImage').addEventListener('click', () => document.getElementById('mgCoverImageFile').click())
  // El original se guarda para volver a recortar si cambias el encuadre (798).
  let portadaOriginal = null
  const subirPortada = async () => {
    try {
      const { recortarPortada } = await import('./recorte-portada.js')
      const foco = document.getElementById('mgCoverFoco')?.value || 'centro'
      coverImageUrl = await uploadGuideImage(currentSession.user.id, await recortarPortada(portadaOriginal, { foco }))
      updateCoverImagePreview()
    } catch (err) {
      showToast('No se pudo subir la imagen: ' + err.message)
    }
  }
  document.getElementById('mgCoverImageFile').addEventListener('change', async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    portadaOriginal = file
    await subirPortada()
  })
  document.getElementById('mgCoverFoco')?.addEventListener('change', () => {
    if (portadaOriginal) subirPortada()
  })
  document.getElementById('btnRemoveCoverImage').addEventListener('click', () => {
    portadaOriginal = null
    coverImageUrl = ''
    updateCoverImagePreview()
  })

  document.getElementById('btnToggleRefPreview').addEventListener('click', () => {
    const panel = document.getElementById('refPreviewPanel')
    const willShow = panel.classList.contains('hidden')
    if (willShow) {
      panel.textContent = flattenReferenceBlocksToText(refBlocks) || 'La documentación todavía no tiene texto.'
    }
    panel.classList.toggle('hidden', !willShow)
  })

  document.getElementById('btnSaveDraft').addEventListener('click', () => save('draft'))
  document.getElementById('btnSubmit').addEventListener('click', () => save(estadoDelBotonPrincipal()))
}

init()
