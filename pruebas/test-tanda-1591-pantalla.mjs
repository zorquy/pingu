// Tanda 1591 — en pantalla: acabar el ÚLTIMO curso de un tema da su insignia
// (el logro `cursos_tema` de ese tema) y, puesta de destacada, tu foto del perfil
// lleva el aro de su color. Con otro curso del tema sin hacer, no.
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const CURSO = [
  { type: 'hook', headline: 'Vamos', subtext: '' },
  { type: 'quiz', question: '¿Cuántas cartas tiene un mazo?', options: ['40', '50', '60'], correct_index: 2, explanation: 'Siempre 60.' },
  { type: 'reward' },
]
// Solo «como-empezar» es curso en su tema; con `otro`, otra guía del tema también lo es.
const FIX = (otro) => `try { localStorage.setItem('pokedoc-instalar-no', String(Date.now())) } catch {};
  const cat = (window.__FAKE_GUIAS__.find((g) => g.slug === 'como-empezar') || {}).category_id
  window.__FAKE_GUIAS__ = window.__FAKE_GUIAS__.map((g) => g.slug === 'como-empezar' ? { ...g, review_status: 'approved', blocks: ${JSON.stringify(CURSO)} } : g.category_id === cat ? { ...g, blocks: ${otro ? JSON.stringify(CURSO) : '[]'} } : g);
  const slug = (window.__FAKE_CATEGORIAS__ || []).find((c) => c.id === cat)?.slug || 'categoria-1'
  window.__FAKE_LOGROS__ = [{ id: 'tema_' + slug, title: 'Tema completo: Primeros pasos', description: 'Completaste todos los cursos.', emoji: 'graduationCap', rarity: 'gold', xp_reward: 100, condition: { type: 'cursos_tema', tema: slug, count: 1 } }];`

const b = await chromium.launch()
async function jugar(otro) {
  const ctx = await contexto(b, false, 'user-1', FIX(otro))
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await p.goto(`${BASE}/curso.html?slug=como-empezar`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  await p.click('#btnContinue'); await p.waitForTimeout(700)
  await p.locator('.quiz-option').nth(2).click(); await p.waitForTimeout(600)
  for (let i = 0; i < 3; i++) if (await p.locator('#btnContinue:not([disabled]):visible').count()) { await p.click('#btnContinue'); await p.waitForTimeout(900) }
  await p.waitForTimeout(2500)
  const r = await p.evaluate(() => ({ logros: (window.__TABLAS__.user_profiles.find((u) => u.id === 'user-1') || {}).achievements || [], modal: document.getElementById('achievementName')?.textContent || '' }))
  return { r, errores, ctx }
}

console.log('── 1. El último curso del tema ──')
{
  const { r, errores, ctx } = await jugar(false)
  check('da la insignia del tema', r.logros.some((x) => /^tema_/.test(x)), JSON.stringify(r.logros))
  check('  …y sale la celebración con su nombre', /Tema completo/.test(r.modal), r.modal)
  check('  …sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
console.log('── 2. Con otro curso del tema sin hacer ──')
{
  const { r, ctx } = await jugar(true)
  check('no da la insignia', !r.logros.some((x) => /^tema_/.test(x)), JSON.stringify(r.logros))
  await ctx.close()
}
console.log('── 3. El aro en el perfil ──')
for (const [con, nombre] of [[true, 'destacada la del tema'], [false, 'otro destacado']]) {
  const ctx = await contexto(b, true, 'user-1', `window.__FAKE_LOGROS__ = [{ id: 'tema_mazos', title: 'Tema completo: Mazos & estrategia', rarity: 'gold', emoji: 'graduationCap', condition: { type: 'cursos_tema', tema: 'mazos', count: 1 } }, { id: 'otro', title: 'Otro', rarity: 'bronze', emoji: 'trophy', condition: { type: 'manual' } }];
    window.__FAKE_PERFIL__ = { achievements: ['tema_mazos', 'otro'], showcase_achievement: '${con ? 'tema_mazos' : 'otro'}' };`)
  const p = await ctx.newPage()
  await p.goto(`${BASE}/perfil.html`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(3500)
  const r = await p.evaluate(() => { const w = document.getElementById('heroAvatarWrap'); return { clase: w?.classList.contains('con-aro-tema'), color: w?.style.getPropertyValue('--aro-tema'), aro: getComputedStyle(w?.querySelector('.profile-hero-avatar') || document.body).outlineStyle } })
  if (con) check(`${nombre}: aro del color del tema (morado de Mazos)`, r.clase && r.color === '#9b7bff' && r.aro === 'solid', JSON.stringify(r))
  else check(`${nombre}: sin aro`, !r.clase && r.aro !== 'solid', JSON.stringify(r))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
