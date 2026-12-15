// Tanda 1519 — «Tu 2026»: tú frente a PokeDoc y «El 2026 de PokeDoc» (PINGU
// eligió comparar con la comunidad, con su migración).
//   · lo puro: el «top» (el corte más pequeño que alcanzas; con menos de diez
//     coleccionistas, nada), las cifras de todos con nombre y «tú frente a
//     PokeDoc» (si tu Pokémon y tu energía son los de todos);
//   · /tu-2026: la sección «El 2026 de PokeDoc» para todo el mundo (con y sin
//     cuenta) y la historia «Tú frente a PokeDoc» entre las tuyas;
//   · la migración contra PostgreSQL: solo personas, solo lo del año en hora
//     de España, los cortes, el Pokémon, la energía, la expansión, los meses
//     y la carta; el freno fuera de fechas; y la tabla la lee cualquiera.
import { chromium, sembrar, BASE } from './fixtures-app.mjs'
import { readFileSync } from 'fs'
import { spawnSync } from 'child_process'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

const COM = {
  anio: 2026, coleccionistas: 120, cartas: 5000,
  cortes: { mediana: 12, top25: 40, top10: 90, top5: 150, top3: 200, top1: 400 },
  pokemon: [{ dex: 6, cartas: 300 }, { dex: 25, cartas: 250 }],
  energias: [{ tipo: 'Fire', cartas: 600 }, { tipo: 'Water', cartas: 400 }],
  expansiones: [{ set_id: 'sv8', nombre: 'Chispas Fulgurantes', cartas: 900 }],
  meses: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 300, 120],
  carta: { id: 'sv3pt5-199', market: 'WEST', set_id: 'sv3pt5', local_id: '199', name: 'Charizard ex', name_es: 'Charizard ex', image_path: 'x/y', cartas: 40 },
}

console.log('\n── Lo puro ──')
{
  const t = await import(`${RAIZ}/js/tu-anio-puro.js`)
  check('el top: el corte más pequeño que alcanzas', t.topDe(210, COM) === 3 && t.topDe(400, COM) === 1 && t.topDe(45, COM) === 25 && t.topDe(30, COM) === null)
  check('  …y con menos de diez coleccionistas, ninguno', t.topDe(500, { ...COM, coleccionistas: 6 }) === null)
  const p = t.elAnioDePokedoc(COM)
  check('las cifras de todos, con nombre', p.pokemon[0].nombre === 'Charizard' && p.energia.nombre === 'Fuego' && p.energia.pct === 60 && p.mesTop === 10 && p.expansion.nombre === 'Chispas Fulgurantes', JSON.stringify(p).slice(0, 200))
  check('sin cartas de nadie, nada', t.elAnioDePokedoc({ cartas: 0 }) === null && t.elAnioDePokedoc(null) === null)
  const f = t.frenteAPokedoc({ cartas: 210, pokemon: { dex: 6 }, energia: { letra: 'W' } }, COM)
  check('tú frente a PokeDoc: tu top, el mismo Pokémon y otra energía', f.top === 3 && f.mismoPokemon === true && f.mismaEnergia === false, JSON.stringify(f))
  check('la historia sale con eso, y no en el año de otra persona', t.historias({ cartas: 1, frente: f }).some((h) => h.tipo === 'frente') && !t.historias({ cartas: 1, frente: f, ajeno: true }).some((h) => h.tipo === 'frente'))
}

const b = await chromium.launch()
async function abrir(ruta, { sesion = 'user-1', movil = true, filas = { tu_anio_comunidad: [{ anio: 2026, datos: COM }] } } = {}) {
  const ctx = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: movil, hasTouch: movil, locale: 'es-ES', serviceWorkers: 'block', reducedMotion: 'reduce' })
  await ctx.addInitScript(sembrar, sesion)
  if (filas) await ctx.addInitScript((f) => { window.__FAKE_FILAS__ = f }, filas)
  await ctx.route(/api\.tcgdex\.net|\/\.netlify\/functions\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  return { ctx, page, errores }
}

console.log('\n── «El 2026 de PokeDoc» en la página ──')
for (const [sesion, movil] of [['user-1', true], ['none', true], ['user-1', false]]) {
  const quien = `${movil ? 'móvil' : 'PC'} ${sesion === 'none' ? 'sin cuenta' : 'con cuenta'}`
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1', { sesion, movil })
  const m = await page.evaluate(() => {
    const s = document.getElementById('taPokedoc')
    return { visible: !!s && !s.hidden, texto: s?.textContent.replace(/\s+/g, ' ') || '', ancho: document.documentElement.scrollWidth <= innerWidth + 1 }
  })
  check(`${quien}: la sección, con el Pokémon, la energía y la carta del año`, m.visible && /El 2026 de PokeDoc/.test(m.texto) && /Charizard/.test(m.texto) && /Fuego/.test(m.texto) && /La carta que más se añadió/.test(m.texto), m.texto.slice(0, 200))
  check(`${quien}: y las cifras (coleccionistas, cartas, expansión, mes)`, /120 ?coleccionistas/.test(m.texto) && /5000 ?cartas añadidas/.test(m.texto) && /Chispas Fulgurantes/.test(m.texto) && /noviembre/.test(m.texto), m.texto.slice(0, 300))
  check(`${quien}: la página no se ensancha`, m.ancho)
  check(`${quien}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1', { filas: null })
  check('sin las cifras de todos (sin la migración), la sección no sale', (await page.$eval('#taPokedoc', (s) => s.hidden)) === true)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
{
  const { ctx, page, errores } = await abrir('/tu-anio.html')
  // Desde el 15 de diciembre sí sale sin ?probar (1577: la prueba dependía del día de hoy).
  const yaAbierto = Date.now() >= Date.parse('2026-12-15T00:00:00+01:00')
  const oculta = await page.$eval('#taPokedoc', (s) => s.hidden)
  check(yaAbierto ? 'desde el 15, sale también sin ?probar' : 'antes del 15 (sin ?probar), tampoco', yaAbierto ? oculta === false : oculta === true)
  await ctx.close()
}

console.log('\n── Tú frente a PokeDoc, entre tus historias ──')
{
  const { ctx, page, errores } = await abrir('/tu-anio.html?probar=1')
  await page.click('[data-ta-ver]')
  await page.waitForTimeout(400)
  let frente = null
  for (let i = 0; i < 14; i++) {
    const t = await page.$eval('.ta-historias .ta-cuerpo', (e) => ({ tipo: e.dataset.tipo, texto: e.textContent.replace(/\s+/g, ' ') })).catch(() => null)
    if (!t || t.tipo === 'final') break
    if (t.tipo === 'frente') { frente = t; break }
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(200)
  }
  check('la historia «Tú frente a PokeDoc», con el Pokémon y la energía de todos', !!frente && /Tú frente a PokeDoc/.test(frente.texto) && /coleccionistas este año/.test(frente.texto) && /Charizard/.test(frente.texto) && /energía de PokeDoc/.test(frente.texto), frente?.texto)
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()

console.log('\n── La migración, contra PostgreSQL ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
  const BD = 'prueba_1519'
  const mig = readFileSync(`${RAIZ}/supabase-migration-1519-el-anio-de-pokedoc.sql`, 'utf8')
  const sinCadena = mig.replace(/'(?:[^']|'')*'/g, "''")
  check('sin tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && mig.split('\n').filter((l) => l.trim().startsWith('--')).every((l) => !/['"«»]/.test(l)))
  check('fuera de las cadenas, solo el «insert into» de la tabla de verdad (el SQL Editor lee «into» con regex)', (sinCadena.match(/\binto\b/gi) || []).length === 1 && /insert into public\.tu_anio_comunidad/.test(sinCadena))
  const hay = psql(['-c', 'select 1'])
  check('hay un PostgreSQL en /var/tmp:5433', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
    const P = (n) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`
    const personas = Array.from({ length: 12 }, (_, i) => P(i + 1))
    const filas = []
    // Doce personas: la 1 añade 40, las demás 1..11; Charizard (6) de fuego lo que más.
    personas.forEach((id, i) => filas.push(`('${id}', 'sv3pt5-199', 'WEST', ${i === 0 ? 40 : i}, '2026-11-10T10:00:00Z')`))
    filas.push(`('${P(2)}', 'sv8-25', 'WEST', 3, '2026-03-05T10:00:00Z')`)
    // Fuera del año: el 31 de diciembre de 2025 a las 23:30 en Madrid es 2025; a las 00:30 del 1, 2026.
    filas.push(`('${P(3)}', 'sv8-25', 'WEST', 100, '2025-12-31T22:30:00Z')`)
    filas.push(`('${P(3)}', 'sv8-25', 'WEST', 2, '2025-12-31T23:30:00Z')`)
    // Una tienda con mucho stock: no cuenta.
    filas.push(`('${P(99)}', 'sv8-25', 'WEST', 5000, '2026-06-01T10:00:00Z')`)
    const base = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      create table public.user_profiles (id uuid primary key, tipo text not null default 'persona');
      create table public.user_collection (id serial primary key, user_id uuid, card_id text, market text, cantidad int, created_at timestamptz);
      create table public.tcg_cards (id text, market text, set_id text, local_id text, name text, name_es text, image_path text, types text[], dex_ids int[], primary key (id, market));
      create table public.tcg_sets (id text, market text, name text, name_en text, primary key (id, market));
      insert into public.user_profiles (id, tipo) select x::uuid, 'persona' from unnest(array['${personas.join("','")}']) x;
      insert into public.user_profiles values ('${P(99)}', 'tienda');
      insert into public.tcg_cards values ('sv3pt5-199', 'WEST', 'sv3pt5', '199', 'Charizard ex', 'Charizard ex', 'a/b', '{Fire}', '{6}'), ('sv8-25', 'WEST', 'sv8', '25', 'Pikachu', 'Pikachu', 'c/d', '{Lightning}', '{25}');
      insert into public.tcg_sets values ('sv3pt5', 'WEST', '151', '151'), ('sv8', 'WEST', 'Chispas Fulgurantes', 'Surging Sparks');
      insert into public.user_collection (user_id, card_id, market, cantidad, created_at) values ${filas.join(', ')};
      grant usage on schema public to anon, authenticated;`])
    check('la base de prueba', base.status === 0, base.stderr)
    const una = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1519-el-anio-de-pokedoc.sql`])
    const dos = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1519-el-anio-de-pokedoc.sql`])
    check('la migración entra, y otra vez (re-ejecutable; sin pg_cron, avisa y sigue)', una.status === 0 && dos.status === 0 && /pg_cron no esta activado/.test(una.stderr), (una.stderr + dos.stderr).slice(-300))
    const q = (s) => { const r = psql(['-At', '-d', BD, '-c', s]); return (r.stdout || '').trim() }
    const d = JSON.parse(q('select datos from public.tu_anio_comunidad where anio = 2026') || 'null')
    check('ya hay cifras (la primera vez, al ejecutarla)', !!d)
    if (d) {
      check('solo personas y solo el año (ni la tienda ni el 2025 de Madrid)', d.coleccionistas === 12 && d.cartas === 40 + 66 + 3 + 2, JSON.stringify({ c: d.coleccionistas, n: d.cartas }))
      check('los cortes: la mediana y el top (la de 40 es el 1 %)', d.cortes.mediana === 6 && d.cortes.top1 === 40, JSON.stringify(d.cortes))
      check('el Pokémon y la energía del año', d.pokemon[0].dex === 6 && d.energias[0].tipo === 'Fire', JSON.stringify({ p: d.pokemon, e: d.energias }))
      check('la expansión, con su nombre', d.expansiones[0].set_id === 'sv3pt5' && d.expansiones[0].nombre === '151', JSON.stringify(d.expansiones))
      check('los doce meses, noviembre el más fuerte', d.meses.length === 12 && d.meses[10] === 106 && d.meses[0] === 2 && d.meses[2] === 3, JSON.stringify(d.meses))
      check('la carta más añadida, con lo de su escaneo', d.carta.id === 'sv3pt5-199' && d.carta.image_path === 'a/b' && d.carta.cartas === 106, JSON.stringify(d.carta))
    }
    check('el freno: fuera de fechas no hace nada', q('select public.tu_anio_comunidad_calcular(2030) is null') === 't')
    const lee = psql(['-At', '-d', BD, '-c', 'begin; set local role anon; select count(*) from public.tu_anio_comunidad; commit;'])
    check('la tabla la lee cualquiera', lee.status === 0 && /^1$/m.test(lee.stdout), lee.stderr)
    const calcula = psql(['-At', '-d', BD, '-c', 'begin; set local role anon; select public.tu_anio_comunidad_calcular(2026, true); commit;'])
    check('y calcular no lo puede llamar cualquiera', calcula.status !== 0)
    psql(['-c', `drop database if exists ${BD}`])
  }
}

console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
