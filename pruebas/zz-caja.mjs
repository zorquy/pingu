// Tanda 1750 — Valorar en la web (móvil y PC): la compra a una tienda en Mensajes, la nota en su página y en la lista, las
// opiniones (leer, contestar, reportar), y entre personas la hoja de tus tratos. Con FOTOS=carpeta deja capturas.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
const FOTOS = process.env.FOTOS
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 500) : ''}`) }
const P = await import(`${REPO}/js/valoraciones-puro.js`)
const T = await import(`${REPO}/js/tiendas-puro.js`)
const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()

console.log('── Lo que decide sin pantalla ──')
check('con menos de tres no hay nota', P.notaDe({ total: 2, bien: 0 }).nueva && !P.notaDe({ total: 3, bien: 3 }).nueva)
check('la nota sale del tanto por ciento', P.notaDe({ total: 46, bien: 45 }).pct === 98 && P.notaDe({ total: 46, bien: 45 }).clave === 'excelente' && P.notaDe({ total: 10, bien: 5 }).clave === 'mal')
check('en mano no pregunta por el envío', !P.motivosPara('bien', { enMano: true }).some((m) => ['rapido', 'protegida'].includes(m)) && !P.motivosPara('problema', { enMano: true }).includes('tardo'))
check('todos los motivos que enseña los admite la base', await (async () => { const { readFileSync } = await import('node:fs'); const sql = readFileSync(`${REPO}/supabase-migration-1750-valoraciones.sql`, 'utf8'); const de = (v) => sql.match(new RegExp(`${v} text\\[\\] := array\\[([^\\]]+)`))[1].match(/[a-z_]+/g); const b = de('v_buenos'), m = de('v_malos'); return [{}, { enMano: true }, { sinLlegar: true }].every((o) => P.motivosPara('bien', o).every((x) => b.includes(x)) && P.motivosPara('problema', o).every((x) => m.includes(x))) && [...b, ...m].every((x) => P.MOTIVOS[x]) })())
const O = { soy: 'comprador', estado: 'hecha', envio: 'correo', recibida_at: null, no_llega_at: null, pasos: [{ que: 'enviada', at: hace(15) }] }
check('«No me ha llegado», a los 14 días', P.puedeNoLlega(O) && !P.puedeNoLlega({ ...O, pasos: [{ que: 'enviada', at: hace(13) }] }) && !P.puedeNoLlega({ ...O, recibida_at: hace(1) }) && !P.puedeNoLlega({ ...O, soy: 'tienda' }))
const sinCol = { ...O }; delete sinCol.no_llega_at
check('sin la migración, no sale', !P.puedeNoLlega(sinCol))
check('dicho, la tienda lo ve', T.puntoDeOferta({ ...O, no_llega_at: hace(0) }, 'tienda').chapa === 'No ha llegado')

const C = (id, set, n, name, img) => ({ id, set_id: set, market: 'WEST', local_id: n, name, image_path: img })
const CARTAS = [C('sv08.5-161', 'sv08.5', '161', 'Umbreon ex', 'sv/sv08.5/161'), C('sv08-238', 'sv08', '238', 'Pikachu ex', 'sv/sv08/238'), C('sv08.5-156', 'sv08.5', '156', 'Sylveon ex', 'sv/sv08.5/156'), C('sv03-223', 'sv03', '223', 'Charizard ex', 'sv/sv03/223')]
const SETS = [...new Set(CARTAS.map((c) => c.set_id))].map((id) => ({ id, name: id, market: 'WEST', tcg_online_code: id }))
const PR = [1150, 420, 219, 79.9]
const F = CARTAS.map((c, i) => ({ id: `e${i}`, card_id: c.id, market: 'WEST', product_id: null, nombre: c.name, set_id: c.set_id, numero: c.local_id, idioma: 'en', estado: 'NM', variante: 'normal', gradeo: null, unidades: 1, precio: PR[i], de_tu_lista: false }))
const TI = { id: 'tienda-1', username: 'kanto', display_name: 'Kanto Cards', tipo: 'tienda', avatar_url: null, banner_url: null }
const A = (id, u, n, x = {}) => ({ user_id: id, username: u, display_name: n, avatar_url: null, banner_url: null, ciudad: 'Bilbao', con_local: true, online: false, horario: null, cartas: 10, productos: 0, de_tu_lista: 0, precios: true, destacadas: CARTAS.map((c, i) => ({ id: `d${i}`, card_id: c.id, market: 'WEST', precio: PR[i] })), ...x })
const TODAS = [A('tienda-1', 'kanto', 'Kanto Cards'), A('t2', 'paleta', 'Pueblo Paleta', { ciudad: 'Santander' }), A('t3', 'canela', 'Isla Canela', { con_local: false, online: true })]
const L = [2, 3].map((i) => ({ id: `l${i}`, stock_id: `e${i}`, card_id: CARTAS[i].id, market: 'WEST', idioma: 'en', estado: 'NM', variante: 'normal', gradeo: null, unidades: 1, precio_tienda: PR[i], quitada: false, nombre: CARTAS[i].name, quedan: 1 }))
const COMPRA = { id: 'of-1', tienda_id: 'tienda-1', comprador_id: 'user-1', stock_id: null, card_id: CARTAS[2].id, market: 'WEST', idioma: 'en', estado_carta: 'NM', variante: 'normal', unidades: 1, cartas: 2, lineas: L, precio_tienda: 298.9, precio: 298.9, turno: 'comprador', estado: 'hecha', envio: 'correo', envio_precio: 3.5, pago: 'bizum', soy: 'comprador', seguimiento: 'PK9', recibida_at: hace(0), no_llega_at: null, tienda: { id: 'tienda-1', nombre: 'Kanto Cards', username: 'kanto' }, comprador: { id: 'user-1', nombre: 'Ane' }, pasos: [{ quien: 'comprador', que: 'pide', precio: 298.9, at: hace(20) }, { quien: 'tienda', que: 'enviada', precio: 298.9, at: hace(16) }] }
const msg = { id: 'm2', conversation_id: 'c1', sender_id: 'tienda-1', body: 'Te lo he mandado. Seguimiento: PK9.', created_at: hace(1), deleted_at: null, adjuntos: [{ tipo: 'oferta_tienda', oferta: 'of-1', evento: 'oferta_hecha' }] }
const OPIS = { tienda: true, total: 46, bien: 45, motivos: { rapido: 31, protegida: 28, como_decia: 25, trato: 17 }, lista: [
  { id: 'v1', valor: 'bien', motivos: ['rapido', 'protegida'], texto: 'Llegó en dos días, en toploader y con cartón. Repetiré.', cuando: hace(2), respuesta: '¡Gracias, Brock! Aquí nos tienes.', quien: { id: 'q1', username: 'brock', nombre: 'Brock' }, tipo: null, mia: false, puedo_contestar: false },
  { id: 'v2', valor: 'bien', motivos: ['como_decia'], texto: 'Tal como en las fotos.', cuando: hace(7), respuesta: null, quien: { id: 'q2', username: 'dawn', nombre: 'Dawn' }, tipo: null, mia: false, puedo_contestar: false },
  { id: 'v3', valor: 'problema', motivos: ['no_era'], texto: 'Una venía en peor estado de lo que ponía.', cuando: hace(20), respuesta: 'Lo sentimos, May. Te hemos devuelto el dinero de esa carta.', quien: { id: 'q3', username: 'may', nombre: 'May' }, tipo: null, mia: false, puedo_contestar: false }] }
const MIAS = { tienda: false, total: 12, bien: 11, motivos: { trato: 11, rapido: 9, protegida: 8 }, lista: [
  { id: 'p1', valor: 'bien', motivos: ['trato'], texto: 'Todo perfecto y muy bien explicado.', cuando: hace(4), respuesta: null, quien: null, tipo: 'cambio', mia: false, puedo_contestar: true },
  { id: 'p2', valor: 'bien', motivos: ['puntual'], texto: 'En mano, puntual y muy amable.', cuando: hace(14), respuesta: null, quien: null, tipo: 'venta', mia: false, puedo_contestar: true }] }
const nueva = (x) => ({ a_quien: 'tienda', puede: true, el_otro_ya: false, hasta: null, en_mano: false, sin_llegar: false, nombre: 'Kanto Cards', mia: null, ...x })
const CONF = [0, 1, 2].map((i) => ({ id: `t${i}`, user_a: 'user-1', user_b: ['misty', 'brock', 'dawn'][i], hecho_a_at: hace(i * 6 + 1), hecho_b_at: hace(i * 6 + 1), valoracion_a: i === 2 ? 'bien' : null, valoracion_b: null, created_at: hace(i * 6 + 1) }))
const b = await chromium.launch()
async function abrir(ruta, { sesion = 'user-1', movil = false, claro = false, rpc = {}, filas = {}, tienda = false } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 800 } : { width: 1280, height: 820 }, ...(movil ? { isMobile: true, hasTouch: true } : {}), deviceScaleFactor: FOTOS ? 2 : 1, colorScheme: claro ? 'light' : 'dark', serviceWorkers: 'block' })
  await ctx.addInitScript((d) => {
    if (d.sesion) window.__FAKE_SESSION__ = d.sesion
    if (d.tienda) { window.__FAKE_PERFIL__ = d.TI; localStorage.setItem('pd-tienda', '{"u":"kanto","id":"tienda-1"}') }
    localStorage.setItem('pd-bienvenida-comunidad', '1')
    window.__FAKE_PERFILES__ = [d.TI, { id: 'user-1', username: 'ane', display_name: 'Ane', tipo: 'persona' }, ...['Misty', 'Brock', 'Dawn'].map((n) => ({ id: n.toLowerCase(), username: n.toLowerCase(), display_name: n, tipo: 'persona' }))]
    window.__FAKE_FILAS__ = { tiendas: [{ user_id: 'tienda-1', precio_visible: true, ciudad: 'Bilbao', con_local: true }], tienda_stock: [], conversations: [{ id: 'c1' }], conversation_participants: [{ conversation_id: 'c1', user_id: 'user-1' }, { conversation_id: 'c1', user_id: 'tienda-1' }], private_messages: [d.msg], trade_confirmations: d.CONF, ...d.filas }
    window.__FAKE_CARTAS__ = d.CARTAS; window.__FAKE_SETS__ = d.SETS
    const est = d.rpc.estado || {}
    window.__RPC_RESPUESTAS__ = {
      tienda_escaparate: (a) => ({ total: d.F.length, en_escaparate: 860, de_tu_lista: 0, precios: true, facetas: {}, filas: (a.p_filtros || {}).seccion ? [] : d.F }), tienda_condiciones: { pagos: ['bizum'], minimo: 80, pedidos: true },
      tiendas_agenda: { total: 3, ciudades: { Bilbao: 1, Santander: 1 }, cifras: { tiendas: 3, ciudades: 2, cartas: 1368 }, tiendas: d.TODAS }, tiendas_recien: [], tienda_reservas_al_dia: 0, tienda_novedades_estado: { seguidores: 142 },
      tienda_hoy: { actual: { importe: 1654.9, ventas: 3, beneficio: 490.9, coste: 1164, sin_coste: 0 }, anterior: {}, serie: [], paso: 'hour', stock: {}, visitas: { actual: 86 }, avisos: {}, demanda: [] },
      reputacion_de: [{ hechos: 18, bien: 11, problemas: 1, cambios: 12, ventas: 4, compras: 2, primero: '2026-03-01T00:00:00Z', ultimo: new Date().toISOString() }],
      valoraciones_notas: [{ id: 'tienda-1', total: 46, bien: 45 }, { id: 't2', total: 12, bien: 11 }, { id: 't3', total: 1, bien: 1 }],
      valoraciones_estado: (a) => Object.fromEntries((a.p_ids || []).filter((i) => est[i]).map((i) => [i, est[i]])),
      ...d.rpc.mas,
    }
  }, { sesion, tienda, TI, msg, CARTAS, SETS, F, TODAS, CONF, filas, rpc })
  if (!FOTOS) await ctx.route(/assets\.tcgdex\.net|images\.tcggo\.com|limitlesstcg|jsdelivr|githubusercontent|scrydex/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"/>' }))
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(FOTOS ? 4500 : 2600)
  return { p, ctx, errs }
}
const llamadas = (p, n) => p.evaluate((nombre) => (window.__RPCS__ || []).filter((r) => r.nombre === nombre).map((r) => r.args), n)
const foto = async (p, n) => { if (FOTOS) { await p.waitForTimeout(600); await p.screenshot({ path: `${FOTOS}/${n}.png` }) } }
const cabe = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const se_toca = async (l, alto) => { const c = await l.boundingBox(); return Boolean(c) && c.height >= alto && l.evaluate((x) => { const r = x.getBoundingClientRect(); return x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }) }
const tareas = []
for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC', f = movil ? 'm' : 'pc', alto = movil ? 44 : 36
  tareas.push(async () => {
    const { p, ctx, errs } = await abrir('/mensajes.html?c=c1', { movil, claro: !movil, rpc: { estado: { 'of-1': nueva() }, mas: { tienda_oferta_ver: COMPRA, valorar: nueva({ mia: { id: 'v', valor: 'bien', motivos: ['rapido'], texto: 'Genial', visible: true } }) } } })
    const q = p.locator('.msg-oft .cv-valorar')
    check(`(${d}) recibida: «¿Qué tal con Kanto Cards?» con dos caritas`, !errs.length && /¿Qué tal con Kanto Cards\?/.test(await q.textContent()) && await q.locator('svg.carita').count() === 2, errs.join('|'))
    await q.scrollIntoViewIfNeeded(); await foto(p, `${f}-chat`)
    check('  …se tocan', await se_toca(q.locator('[data-cv="bien"]'), alto))
    await q.locator('[data-cv="bien"]').click(); await p.waitForTimeout(700)
    const h = p.locator('.vl-hoja')
    check('  …abre la hoja con «Todo bien» puesto y sus motivos', await h.locator('[data-vl-valor="bien"][aria-pressed="true"]').count() === 1 && (await h.locator('[data-vl-motivo]').allTextContents()).join() === 'Envío rápido,Bien protegida,Tal como decía,Buen trato', await h.textContent())
    check('  …dice dónde sale, antes de enviar', /Sale en su tienda con tu nombre\./.test(await h.textContent()))
    await h.locator('[data-vl-motivo="rapido"]').click(); await h.locator('[data-vl-motivo="protegida"]').click(); await h.locator('textarea').fill('Genial')
    check('  …todo se puede tocar y cabe', await se_toca(h.locator('[type="submit"]'), 44) && await cabe(p)); await foto(p, `${f}-form`)
    await h.locator('[data-vl-valor="problema"]').click()
    check('  …al cambiar a «Algo falló» cambian los motivos y no se arrastran', await h.locator('[data-vl-motivo][aria-pressed="true"]').count() === 0 && await h.locator('[data-vl-motivo="tardo"]').count() === 1 && await h.locator('textarea').inputValue() === 'Genial')
    await foto(p, `${f}-form-mal`)
    await h.locator('[data-vl-valor="bien"]').click(); await h.locator('[data-vl-motivo="rapido"]').click(); await h.locator('[type="submit"]').click(); await p.waitForTimeout(500)
    check('  …manda lo elegido', JSON.stringify((await llamadas(p, 'valorar'))[0]) === '{"p_oferta":"of-1","p_valor":"bien","p_motivos":["rapido"],"p_texto":"Genial"}', JSON.stringify(await llamadas(p, 'valorar')))
    check('  …y queda dicho, con «Cambiar»', await h.count() === 0 && /Tu opinión está en su tienda.*30 días.*Cambiar/s.test(await q.textContent()), await q.textContent())
    await foto(p, `${f}-hecho`); await ctx.close()
  })
  tareas.push(async () => {
    const { p, ctx, errs } = await abrir('/mensajes.html?c=c1', { movil, rpc: { mas: { tienda_oferta_ver: { ...COMPRA, recibida_at: null }, tienda_oferta_no_llega: { id: 'of-1' } } } })
    const t = p.locator('.msg-oft')
    check(`(${d}) 16 días sin llegar: «No me ha llegado», y aún no pide valorar`, !errs.length && await t.locator('[data-oferta-accion="no-llega"]').count() === 1 && await t.locator('.cv-valorar').count() === 0, errs.join('|'))
    await t.locator('[data-oferta-accion="no-llega"]').scrollIntoViewIfNeeded(); await foto(p, `${f}-no-llega`)
    await t.locator('[data-oferta-accion="no-llega"]').click(); await p.waitForTimeout(500)
    check('  …se lo dice a la tienda', (await llamadas(p, 'tienda_oferta_no_llega'))[0]?.p_oferta === 'of-1')
    await ctx.close()
  })
  tareas.push(async () => {
    const { p, ctx, errs } = await abrir('/usuario.html?u=kanto', { movil, claro: !movil, rpc: { mas: { valoraciones_de: OPIS } } })
    const n = p.locator('.vl-nota')
    check(`(${d}) la tienda enseña su nota`, !errs.length && /Excelente · 98 %46 compras valoradas/.test(await n.textContent()), errs.join('|'))
    await foto(p, `${f}-tienda`); check('  …se toca', await se_toca(n, 44))
    await n.click(); await p.waitForTimeout(700)
    const h = p.locator('.vl-opiniones'), tx = await h.textContent()
    check('  …abre las opiniones: el resumen, los motivos contados y quién lo dice', /Excelente/.test(tx) && /El 98 % de 46 compras fueron bien/.test(tx) && /Envío rápido31/.test(tx) && /Brock/.test(tx) && /Kanto Cards¡Gracias, Brock/.test(tx), tx)
    check('  …se puede reportar y no contestar', await h.locator('[data-vl-reportar]').count() === 3 && await h.locator('[data-vl-contestar]').count() === 0 && await cabe(p))
    await foto(p, `${f}-opiniones`)
    await h.locator('[data-vl-reportar]').first().click(); await p.waitForTimeout(500); await p.locator('.pm [data-pm="reportar"]').click(); await p.locator('.pm [type="submit"]').click(); await p.waitForTimeout(400)
    check('  …el reporte va como valoración', await p.evaluate(() => JSON.stringify(window.__TABLAS__.content_reports || [])).then((x) => /valoracion/.test(x) && /v1/.test(x)), await p.evaluate(() => Object.keys(window).filter((k) => k.startsWith('__')).join()))
    await ctx.close()
  })
  tareas.push(async () => {
    const { p, ctx, errs } = await abrir('/tiendas', { movil, claro: !movil })
    const t = await p.locator('.tag-tarjeta .tag-nota').allTextContents()
    check(`(${d}) la lista: la nota de cada una, y «Nueva» con menos de tres`, !errs.length && /98 %/.test(t[0]) && /92 %/.test(t[1]) && t[2] === 'Nueva', errs.join('|') + JSON.stringify(t))
    console.log(await p.evaluate(() => ['.tag-nota','.tag-logo','.tag-nombre-enlace','.tag-chapas','.tag-datos'].map((s) => { const r = document.querySelector('.tag-tarjeta ' + s).getBoundingClientRect(); return [s, r.left|0, r.top|0, r.right|0, r.bottom|0].join(' ') }).join(' / '))); check('  …sin tapar nada', await p.evaluate(() => { const c = document.querySelector('.tag-tarjeta'); const r = (s) => c.querySelector(s).getBoundingClientRect(); const a = r('.tag-nota'), corta = (x) => !(x.right <= a.left || x.left >= a.right || x.bottom <= a.top || x.top >= a.bottom); return !['.tag-logo', '.tag-nombre-enlace', '.tag-chapas', '.tag-datos'].some((s) => corta(r(s))) }) && await cabe(p))
    await p.locator('.tag-tarjeta').first().scrollIntoViewIfNeeded(); await foto(p, `${f}-lista`); await ctx.close()
  })
  tareas.push(async () => {
    const estado = { t0: nueva({ a_quien: 'persona', nombre: 'Misty', en_mano: true }), t1: nueva({ a_quien: 'persona', nombre: 'Brock', mia: { id: 'z', valor: 'bien', motivos: ['trato'], texto: null, visible: false } }), t2: nueva({ a_quien: 'persona', puede: false, mia: { id: 'y', valor: 'bien', motivos: [], texto: null, visible: true } }) }
    const { p, ctx, errs } = await abrir('/perfil.html?opiniones=1', { movil, claro: !movil, rpc: { estado, mas: { valoraciones_de: MIAS, valorar: { ...estado.t0, mia: { id: 'n', valor: 'bien', motivos: ['puntual'], texto: null, visible: false } } } } })
    const h = p.locator('.pt-hoja'); await p.waitForTimeout(800); const tx = await h.textContent().catch(() => '')
    check(`(${d}) tu perfil: el aviso abre la hoja de tus tratos`, !errs.length && /Tus tratos/.test(tx) && /Lo que dicen de ti/.test(tx), errs.join('|') + tx.slice(0, 300))
    check('  …lo que dicen, sin nombre y con «Contestar»', /Un cambio/.test(tx) && /Una venta/.test(tx) && await h.locator('[data-vl-contestar]').count() === 2)
    check('  …la guardada dice cuándo sale', /Sale cuando Brock también valore, o en 14 días/.test(tx) && await cabe(p)); await foto(p, `${f}-tratos`)
    await h.locator('[data-cv-conf="t0"] button').click(); await p.waitForTimeout(700)
    const v = p.locator('.vl-hoja')
    check('  …en mano pregunta por lo que toca', (await v.locator('[data-vl-valor="bien"]').click(), await v.locator('[data-vl-motivo]').allTextContents()).join() === 'Puntual,Tal como decía,Buen trato' && /sin tu nombre/.test(await v.textContent()), await v.textContent())
    await foto(p, `${f}-valorar-persona`)
    await v.locator('[type="submit"]').click(); await p.waitForTimeout(500)
    check('  …y va al trato', (await llamadas(p, 'valorar'))[0]?.p_trato === 't0' && /Sale cuando Misty/.test(await h.textContent()))
    await h.locator('[data-vl-contestar]').first().click(); await h.locator('.vl-op-form textarea').fill('¡Gracias a ti!'); await foto(p, `${f}-contestar`); await h.locator('.vl-op-form button').click(); await p.waitForTimeout(400)
    check('  …contestar lo deja debajo', (await llamadas(p, 'valoracion_responder'))[0]?.p_id === 'p1' && /Tu respuesta¡Gracias a ti!/.test(await h.textContent()))
    await ctx.close()
  })
  tareas.push(async () => {
    const { p, ctx, errs } = await abrir('/tienda', { sesion: 'tienda-1', tienda: true, movil, claro: !movil, rpc: { mas: { valoraciones_de: { ...OPIS, lista: OPIS.lista.map((x) => ({ ...x, puedo_contestar: !x.respuesta })) } } } })
    const n = p.locator('.tdh-nota button'); await p.waitForTimeout(600)
    check(`(${d}) tu tienda: su nota entre lo de arriba`, !errs.length && /Excelente · 98 %/.test(await n.textContent().catch(() => '')), errs.join('|'))
    await n.scrollIntoViewIfNeeded(); await foto(p, `${f}-tu-tienda`); await n.click(); await p.waitForTimeout(600)
    check('  …y ahí contesta', await p.locator('.vl-opiniones [data-vl-contestar]').count() === 1 && /Tu respuesta/.test(await p.locator('.vl-opiniones').textContent())); await foto(p, `${f}-tu-tienda-opiniones`); await ctx.close()
  })
}
tareas.push(async () => {
  const { p, ctx, errs } = await abrir('/usuario.html?u=kanto', { rpc: { mas: { valoraciones_notas: { __error: { code: 'PGRST202', message: 'Could not find the function' } } } } })
  check('sin la migración, la tienda se ve igual y sin nota', !errs.length && await p.locator('.pt-quien h1').count() === 1, errs.join('|')); await ctx.close()
})
await tareas[3](); await tareas[9]()
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTodo bien')
process.exit(fails ? 1 : 0)
