import { getSession } from '../../js/app.js'
import { showToast } from '../../js/toast.js'

let vaciado = null
export function avisarALaWeb() {
  clearTimeout(vaciado)
  vaciado = setTimeout(async () => {
    try {
      const session = await getSession()
      const res = await fetch('/.netlify/functions/sets-purgar', { method: 'POST', headers: { authorization: `Bearer ${session?.access_token || ''}` } })
      const r = await res.json().catch(() => ({}))
      if (!res.ok || !r.ok) throw new Error(r.error || `Error ${res.status}`)
      showToast('La web ya enseña los cambios.', 'success')
    } catch (e) {
      showToast(`Guardado, pero la web puede tardar hasta diez minutos en enseñarlo (${String(e?.message || e).slice(0, 90)}).`, 'error')
    }
  }, 1000)
}
