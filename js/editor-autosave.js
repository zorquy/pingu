const PREFIX = 'pokedoc-editor-draft-'

function key(scope) {
  return `${PREFIX}${scope}`
}

export function saveDraft(scope, data) {
  try {
    localStorage.setItem(key(scope), JSON.stringify({ savedAt: Date.now(), data }))
  } catch {
  }
}

export function loadDraft(scope) {
  try {
    const raw = localStorage.getItem(key(scope))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function clearDraft(scope) {
  try {
    localStorage.removeItem(key(scope))
  } catch {
    // ver saveDraft
  }
}

export function startAutosave(scope, captureState, intervalMs = 8000) {
  const tick = () => {
    const state = captureState()
    if (state?.title?.trim()) saveDraft(scope, state)
  }
  const id = setInterval(tick, intervalMs)
  window.addEventListener('beforeunload', tick)
  return () => {
    clearInterval(id)
    window.removeEventListener('beforeunload', tick)
  }
}
