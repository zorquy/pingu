// Tanda 1760 — Los cameos en la base: la migración entra, solo se leen y ninguna carta sale en sí misma.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', BD = 'prueba1760'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra ? ' — ' + String(extra).slice(0, 600) : ''}`) }
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1']
const corre = (sql, db = BD) => { const r = spawnSync('psql', [...PG, '-d', db, '-At'], { encoding: 'utf8', input: sql, maxBuffer: 1e8 }); return { ok: !r.status, out: r.stdout.trim(), err: r.stderr.trim() } }
if (!corre('select 1', 'postgres').ok) { check('hay un PostgreSQL en /var/tmp:5433', false); process.exit(1) }
corre(`drop database if exists ${BD}`, 'postgres'); corre(`create database ${BD}`, 'postgres')
for (const r of ['anon', 'authenticated', 'service_role']) corre(`create role ${r}`)
const D = JSON.parse(gunzipSync(readFileSync(new URL('./datos/cartas-1759.json.gz', import.meta.url))))
corre(`create table tcg_cards (id text, market text, set_id text, local_id text, name text, name_en text, category text, dex_ids integer[], primary key (id, market)); grant select on tcg_cards to anon;`)
const d = mkdtempSync(`${tmpdir()}/m1760-`), t = (x) => (x == null ? '\\N' : Array.isArray(x) ? `{${x}}` : String(x).replace(/\\/g, '\\\\').replace(/\t|\n/g, ' '))
writeFileSync(`${d}/c`, D.cartas.map((c) => c.map(t).join('\t')).join('\n') + '\n')
const c1 = corre(`\\copy tcg_cards from '${d}/c'\nanalyze;`)
check('las cartas de verdad, dentro', c1.ok, c1.err)
const texto = readFileSync(`${RAIZ}/supabase-migration-1760-cameos.sql`, 'utf8')
// Cada sentencia por su lado, como en el SQL Editor (631).
const partes = texto.replace(/^--.*$/gm, '').split(/;\s*\n/).map((x) => x.trim()).filter(Boolean)
const malas = partes.map((x) => corre(`${x};`)).filter((r) => !r.ok)
check(`sus ${partes.length} sentencias entran cada una en su conexión`, !malas.length, malas[0]?.err)
const n1 = corre('select count(*) from tcg_cameos').out
const m2 = corre(texto)
check('entra otra vez sin duplicar y da tres true', m2.ok && m2.out.endsWith('t|t|t') && corre('select count(*) from tcg_cameos').out === n1, m2.out + m2.err)
const pedidas = [...texto.matchAll(/to_table\('([^']+)'/g)].flatMap((m) => m[1].split(/\s+/)).reduce((n, f) => n + f.split(':')[1].split(',').length, 0)
check(`las ${pedidas} de la lista tienen su carta`, Number(n1) === pedidas, n1)
check('nadie sale como cameo de su propia carta', corre('select count(*) from tcg_cameos k join tcg_cards c on c.id = k.card_id and c.market = k.market where k.dex = any(c.dex_ids)').out === '0', corre('select k.card_id, k.dex, c.name from tcg_cameos k join tcg_cards c on c.id = k.card_id and c.market = k.market where k.dex = any(c.dex_ids) limit 12').out)
check('la Chansey de Twilight Masquerade: Snorlax, Psyduck…', /^54,69,132,143,242$/.test(corre(`select string_agg(dex::text, ',' order by dex) from tcg_cameos where card_id = 'sv06-187' and market = 'WEST'`).out), corre(`select dex, leve from tcg_cameos where card_id = 'sv06-187'`).out)
check('leer sin cuenta, sí', Number(corre('set role anon; select count(*) from tcg_cameos').out) === pedidas)
for (const r of ['anon', 'authenticated']) check(`${r} no escribe ni borra`, !corre(`set role ${r}; insert into tcg_cameos values ('sv06-187','WEST',1,false)`).ok && !corre(`set role ${r}; delete from tcg_cameos`).ok && !corre(`set role ${r}; update tcg_cameos set leve = true`).ok)
corre(`delete from tcg_cards where id = 'sv06-187' and market = 'WEST'`)
check('si se borra la carta, sus cameos se van con ella', corre(`select count(*) from tcg_cameos where card_id = 'sv06-187' and market = 'WEST'`).out === '0')
corre(`drop database ${BD}`, 'postgres')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
