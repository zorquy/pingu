// Tanda 1759 — Las mecánicas: la base y js/mecanicas.js dicen lo mismo de las 49.500 cartas de
// verdad (nombres públicos del catálogo, 2026-12-30), y contarlas no se acerca al corte de anon (3 s).
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BD = 'prueba1759'
const { MECANICAS, mecanicasDe, cuentaDeMecanicas, mecanicasPorEra, mecanicaPorId } = await import(`${RAIZ}/js/mecanicas.js`)
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 600) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1']
const corre = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-At'], { encoding: 'utf8', input: sql, maxBuffer: 1e8 }); return { ok: !r.status, out: r.stdout.trim(), err: r.stderr.trim() } }
if (!corre('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
corre(`drop database if exists ${BD}`, 'postgres'); corre(`create database ${BD}`, 'postgres')
for (const r of ['anon', 'authenticated', 'service_role']) corre(`create role ${r}`)
const D = JSON.parse(gunzipSync(readFileSync(new URL('./datos/cartas-1759.json.gz', import.meta.url))))
const dia = new Map(D.sets.map((s) => [s[0] + s[1], s[3]])), serie = new Map(D.sets.map((s) => [s[0] + s[1], s[2]]))
// Solo las columnas que usan las funciones, con sus tipos de verdad.
corre(`create table tcg_sets (id text, market text, serie_id text, release_date date, oculto boolean not null default false, primary key (id, market));
create table tcg_cards (id text, market text, set_id text, local_id text, name text, name_en text, category text, dex_ids integer[]);
grant select on tcg_sets, tcg_cards to anon;`)
const d = mkdtempSync(`${tmpdir()}/m1759-`), t = (x) => (x == null ? '\\N' : Array.isArray(x) ? `{${x}}` : String(x).replace(/\\/g, '\\\\').replace(/\t|\n/g, ' '))
writeFileSync(`${d}/s`, D.sets.map((s) => s.map(t).join('\t')).join('\n') + '\n'); writeFileSync(`${d}/c`, D.cartas.map((c) => c.map(t).join('\t')).join('\n') + '\n')
const c1 = corre(`\\copy tcg_sets (id, market, serie_id, release_date) from '${d}/s'\n\\copy tcg_cards from '${d}/c'\nanalyze;`)
check('las cartas de verdad, dentro', c1.ok, c1.err)
const texto = readFileSync(`${RAIZ}/supabase-migration-1759-mecanicas.sql`, 'utf8')
const m = corre(texto), m2 = corre(texto)
check('la migración entra dos veces y da tres true', m.ok && m2.ok && m2.out.endsWith('t|t|t'), m.err + m2.out + m2.err)

const suyas = (c) => mecanicasDe({ name: c[4], name_en: c[5], category: c[6], dex_ids: c[7], tcg_sets: { release_date: dia.get(c[2] + c[1]) } })
for (const mk of ['WEST', 'JP']) {
  const js = new Map(MECANICAS.map((x) => [x.id, []]))
  for (const c of D.cartas) if (c[1] === mk && serie.get(c[2] + mk) !== 'tcgp') for (const id of suyas(c)) js.get(id).push(c[0])
  const t0 = Date.now(), r = corre(`set role anon; select mecanica, cartas from mecanicas_resumen('${mk}')`), ms = Date.now() - t0
  const bd = new Map(r.out.split('\n').map((l) => l.split('|')).map(([a, n]) => [a, Number(n)]))
  const mal = MECANICAS.filter((x) => (bd.get(x.id) || 0) !== js.get(x.id).length).map((x) => `${x.id} base ${bd.get(x.id)} js ${js.get(x.id).length}`)
  check(`${mk}: las 18 cuentan igual en la base y en la web`, !mal.length && bd.size === 18, mal.join(' · ') + r.err)
  check(`${mk}: y tarda menos de 1 s`, ms < 1000, `${ms} ms`)
  for (const id of ['delta', 'tag-team', 'ex-2003', 'mega-ex-xy']) {
    const x = corre(`set role anon; select string_agg(id, ',' order by id collate "C") from cartas_de_mecanica('${id}', '${mk}')`).out
    check(`${mk}: ${id}, las mismas cartas una a una`, x === js.get(id).sort().join(','), `${x.slice(0, 200)}`)
  }
}
corre(`update tcg_sets set oculto = true where id = 'swsh7' and market = 'WEST'`)
check('un set escondido no cuenta', corre(`select count(*) from cartas_de_mecanica('vmax') where set_id = 'swsh7'`).out === '0')

// Las que se confunden.
const de = (n, x = {}) => mecanicasDe({ name_en: n, category: 'Pokemon', ...x }).join()
check('Charizard ★ δ es Estrella y Delta', de('Charizard ★ δ') === 'estrella,delta')
check('Mewtwo-EX no es Mega; M Mewtwo-EX y MMewtwo EX sí', de('Mewtwo-EX') === 'ex-xy' && de('M Mewtwo-EX') === 'mega-ex-xy' && de('MMewtwo EX') === 'mega-ex-xy')
check('la ex de 2003 y la de hoy no son la misma', de('Mewtwo ex', { tcg_sets: { release_date: '2004-10-01' } }) === 'ex-2003' && de('Mewtwo ex', { tcg_sets: { release_date: '2024-10-01' } }) === 'ex')
check('Unown V, Toxapex y una energía no son nada', !de('Unown V') && !de('Toxapex') && !de('δ Rainbow Energy', { category: 'Energy' }))
check('una japonesa sin «&» es TAG TEAM por sus dos especies', de('Pikachu Zekrom GX', { dex_ids: [25, 644] }) === 'tag-team')
check('una a mano con su tipo detrás', de('Charizard ex — Fuego') === 'ex')
check('cuentaDeMecanicas respeta el orden y solo trae las que hay', cuentaDeMecanicas([{ name_en: 'Charizard-GX' }, { name_en: 'Charizard VMAX' }, { name_en: 'Charizard VMAX' }, { name_en: 'Charizard' }]).map((x) => x.id + x.n).join() === 'vmax2,gx1')
check('cinco épocas y ninguna mecánica sin foto', mecanicasPorEra().length === 5 && MECANICAS.every((x) => x.foto && x.color) && mecanicaPorId('vmax').nombre === 'VMAX')
corre(`drop database ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
