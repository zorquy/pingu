import { escapeHtml } from '../app.js'
import { showToast } from '../toast.js'
import { normalizeSearch } from '../texto.js'
import { nombreDeSet, nombresDeCartaParaBuscar } from '../catalogo-series.js'
import { migasHtml } from './migas.js'
import { iniciarDialogoAdorno, abrirDialogoAdorno } from './dialogo-adorno.js'

const $ = (id) => document.getElementById(id)

// Lo compartido con mi-coleccion.js llega aquí (ver `ctxCarpetas` allí).
let ctx = null
export function montar(c) {
  ctx = c
  enganchar()
}

export async function abrirCarpetas() {
  const caja = $('mcCarpetasPanel')
  if (!caja) return
  if (!ctx.carpetas) {
    try {
      ctx.carpetas = await import('./carpetas.js')
    } catch (err) {
      caja.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`
      return
    }
  }
  await recargarCarpetas()
}

export async function recargarCarpetas() {
  const caja = $('mcCarpetasPanel')
  const lista = await ctx.carpetas.listarCarpetas().catch(() => null)
  if (lista === null) {
    caja.innerHTML = ''
    return
  }
  ctx.carpetasLista = lista
  ctx.carpetasResumen = await ctx.carpetas.resumenDeCarpetas().catch(() => new Map())
  pintarCarpetas()
}

function pintarCarpetas() {
  const caja = $('mcCarpetasPanel')
  const migas = $('mcCarpetaMigas')
  const barra = $('mcCarpetaBarra')
  const buscador = $('mcCarpetaBuscadorCaja')
  if (ctx.carpetaAbierta) {
    const c = ctx.carpetasLista.find((x) => x.id === ctx.carpetaAbierta)
    if (!c) {
      ctx.carpetaAbierta = null
      return pintarCarpetas()
    }
    const hijas = ctx.carpetasLista.filter((x) => x.parent_id === c.id).map((x) => ({ ...x, hijas: [] }))
    migas.innerHTML = migasHtml([{ texto: 'Álbumes', id: 'mcCarpetaVolver' }])
    $('mcCarpetaTitulo').textContent = c.nombre
    barra.classList.remove('hidden')
    buscador.classList.remove('hidden')
    caja.innerHTML = (hijas.length ? ctx.carpetas.rejillaHtml(hijas, ctx.carpetasResumen) : '') +
      '<div class="mc-cartas" id="mcCarpetaCartas"></div>'
    pintarCartasDeCarpeta(c.id)
    return
  }
  migas.textContent = ''
  barra.classList.add('hidden')
  buscador.classList.add('hidden')
  if ($('mcCarpetaBuscar')) $('mcCarpetaBuscar').value = ''
  caja.innerHTML = ctx.carpetasLista.length ? ctx.carpetas.rejillaHtml(ctx.carpetas.arbolDeCarpetas(ctx.carpetasLista), ctx.carpetasResumen) : ''
}

let lineasDeLaCarpeta = []

async function pintarCartasDeCarpeta(id) {
  const hueco = $('mcCarpetaCartas')
  if (!hueco) return
  const ids = new Set(await ctx.carpetas.lineasDeCarpeta(id).catch(() => []))
  lineasDeLaCarpeta = ctx.lineas.filter((l) => ids.has(l.id))
  pintarCartasDeCarpetaFiltradas()
}

function pintarCartasDeCarpetaFiltradas() {
  const hueco = $('mcCarpetaCartas')
  if (!hueco) return
  const texto = normalizeSearch($('mcCarpetaBuscar')?.value || '').trim()
  const dentro = texto
    ? lineasDeLaCarpeta.filter((l) => {
        const c = ctx.cartas.get(l.card_id)
        return normalizeSearch(`${nombresDeCartaParaBuscar(c)} ${c?.local_id || ''} ${nombreDeSet(c?.tcg_sets)}`).includes(texto)
      })
    : lineasDeLaCarpeta
  hueco.innerHTML = dentro.length
    ? dentro.map(ctx.lineaHtml).join('')
    : texto
      ? '<p class="empty-state">Ninguna carta de esta carpeta encaja con lo que buscas.</p>'
      : '<p class="empty-state">Esta carpeta todavía no tiene cartas. Ábrelas desde tu colección y métela en una carpeta desde su ficha.</p>'
}

function enganchar() {
  iniciarDialogoAdorno()
  $('mcCarpetaEditar')?.addEventListener('click', () => {
    const c = ctx.carpetasLista.find((x) => x.id === ctx.carpetaAbierta)
    if (c) editarCarpeta(c)
  })
  $('mcCarpetaBuscar')?.addEventListener('input', pintarCartasDeCarpetaFiltradas)

  $('mcCarpetasPanel').addEventListener('click', async (e) => {
    const abrir = e.target.closest('[data-abrir]')
    if (abrir) {
      ctx.carpetaAbierta = abrir.dataset.abrir
      return pintarCarpetas()
    }
    const editar = e.target.closest('[data-ajustes]')
    if (!editar) return
    const c = ctx.carpetasLista.find((x) => x.id === editar.dataset.ajustes)
    if (!c) return
    editarCarpeta(c)
  })

  function editarCarpeta(c) {
    abrirDialogoAdorno({
      titulo: 'Cambiar la carpeta',
      boton: 'Guardar',
      valores: { nombre: c.nombre, icono: c.icono, dex_id: c.dex_id, emoji: c.emoji, color: c.color },
      alGuardar: async (v) => {
        try {
          await ctx.carpetas.renombrarCarpeta(c.id, v)
          await recargarCarpetas()
        } catch (err) {
          showToast(err.message, 'error')
        }
      },
      alBorrar: async () => {
        const hijas = ctx.carpetasLista.filter((x) => x.parent_id === c.id).length
        const aviso = hijas
          ? `¿Borrar «${c.nombre}» y sus ${hijas} subcarpetas? Las cartas se quedan en tu colección.`
          : `¿Borrar «${c.nombre}»? Las cartas se quedan en tu colección.`
        if (!window.confirm(aviso)) return
        try {
          await ctx.carpetas.borrarCarpeta(c.id)
          if (ctx.carpetaAbierta === c.id) ctx.carpetaAbierta = c.parent_id || null
          await recargarCarpetas()
        } catch (err) {
          showToast(err.message, 'error')
        }
      },
    })
  }

  $('mcCarpetaMigas').addEventListener('click', (e) => {
    if (!e.target.closest('#mcCarpetaVolver, [data-volver-carpetas]')) return
    const c = ctx.carpetasLista.find((x) => x.id === ctx.carpetaAbierta)
    ctx.carpetaAbierta = c?.parent_id || null
    pintarCarpetas()
  })
}
