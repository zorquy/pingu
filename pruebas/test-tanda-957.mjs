// Tanda 957 — lo que faltaba del catálogo de la lista de Sergio.M y sí tiene
// fuente: el McDonald's 2019 en francés (TCGdex), los cuatro sellos del
// Scyther de Dark Explorers, las barajas japonesas de Lucario VSTAR (TCGdex +
// Bulbapedia) y Zekrom-EX (Bulbapedia), y en /admin la lista de cartas pegada
// al crear una colección a mano.
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
const MIGRACION = join(RAIZ, 'supabase-migration-957-mcdonalds-fr-y-sellos.sql')
const SQL = readFileSync(MIGRACION, 'utf8')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 120000 })

console.log('── 1. La migración, contra PostgreSQL ──')
const hay = psql(['-c', 'select 1'])
check('hay un PostgreSQL en /var/tmp:5433 donde probar', hay.status === 0, (hay.stderr || '').slice(0, 120))
if (hay.status === 0) {
  psql(['-c', 'drop database if exists prueba_957'])
  psql(['-c', 'create database prueba_957'])
  const antes = [join(AQUI, 'sql-tanda-885.sql'), join(RAIZ, 'supabase-migration-885-catalogo-correcciones.sql'), join(AQUI, 'sql-tanda-934.sql'), join(RAIZ, 'supabase-migration-934-versiones-a-mano.sql'), join(AQUI, 'sql-tanda-957.sql'), join(RAIZ, 'supabase-migration-956-idiomas-y-versiones-a-mano.sql')]
  for (const f of antes) {
    const r = psql(['-v', 'ON_ERROR_STOP=1', '-d', 'prueba_957', '-f', f])
    if (r.status !== 0) check(`carga ${f.split('/').pop()}`, false, (r.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
  }
  const una = psql(['-v', 'ON_ERROR_STOP=1', '-d', 'prueba_957', '-f', MIGRACION])
  check('la 957 se ejecuta', una.status === 0, (una.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
  const otra = psql(['-v', 'ON_ERROR_STOP=1', '-d', 'prueba_957', '-f', MIGRACION])
  check('  …y dos veces', otra.status === 0, (otra.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
  const q = (sql) => (psql(['-t', '-A', '-d', 'prueba_957', '-c', sql]).stdout || '').trim()
  check('el McDonald\'s 2019 en francés: 41 cartas (40 y la 33b)', q("select count(*) from tcg_cards where set_id = '2019sm-fr'") === '41')
  check('  …a mano, en la era del McDonald\'s inglés, sin esconder', q("select origen || ',' || serie_id || ',' || oculto from tcg_sets where id = '2019sm-fr'") === 'mano,mc,false', q("select origen || ',' || serie_id || ',' || oculto from tcg_sets where id = '2019sm-fr'"))
  check('  …con el inglés de su Pokédex y el español de las de Alola', q("select name || '|' || name_es from tcg_cards where id = '2019sm-fr-5'") === 'Alolan Exeggutor|Exeggutor de Alola' && q("select name from tcg_cards where id = '2019sm-fr-1'") === 'Bulbasaur', q("select name || '|' || name_es from tcg_cards where id = '2019sm-fr-5'"))
  check('  …con PS, tipo, Pokédex e ilustrador', q("select hp || ',' || types[1] || ',' || dex_ids[1] || ',' || illustrator from tcg_cards where id = '2019sm-fr-1'") === '70,Grass,1,Mizue')
  check('  …y sin foto inventada', q("select count(*) from tcg_cards where set_id = '2019sm-fr' and image_path is not null") === '0')
  check('  …y solo en francés', q("select array_to_string(idiomas_de_set('2019sm-fr', 'WEST'), ',')") === 'fr', q("select array_to_string(idiomas_de_set('2019sm-fr', 'WEST'), ',')"))
  check('el Scyther de Dark Explorers con sus cuatro sellos, una vez', q("select count(*) from tcg_card_versions where card_id = 'bw5-4' and clase = 'sello' and origen = 'mano'") === '4')
  check('  …del 1.er al 4.º puesto', q("select string_agg(etiqueta, ',' order by etiqueta) from tcg_card_versions where card_id = 'bw5-4'") === 'Sello 1.er puesto,Sello 2.º puesto,Sello 3.er puesto,Sello 4.º puesto')
  check('las barajas japonesas con coreano (y la de Lucario con chino)', q("select string_agg(set_id || ':' || idioma, ',' order by set_id, idioma) from tcg_set_idiomas_mano where market = 'JP'") === 'bkz_ja:ko,sll_ja:ko,sll_ja:zh')
  psql(['-c', 'drop database if exists prueba_957'])
}
check('la migración no usa tablas temporales (la 631)', !/create\s+temp/i.test(SQL))

console.log('\n── 2. Lo puro ──')
const { DECKS, filasDelDeck } = await import(join(RAIZ, 'netlify/functions/decks-jp-a-mano.mjs'))
for (const [clave, n] of [['sll_ja', 21], ['bkz_ja', 18]]) {
  const d = DECKS.find((x) => x.clave === clave)
  const r = d ? filasDelDeck(d) : { filas: [] }
  check(`${clave}: ${n} cartas, numeradas del 001`, r.filas.length === n && r.filas[0]?.local_id === '001' && r.filas.at(-1)?.local_id === String(n).padStart(3, '0'), String(r.filas.length))
  check('  …con nombre japonés e inglés, y sin ficha copiada (no hay una comprobada)', r.filas.every((f) => f.name && f.name_en) && r.copiadas === 0)
}
check('las de V, VSTAR y EX, holo', ['sll_ja-004', 'sll_ja-005', 'sll_ja-010', 'bkz_ja-009'].every((id) => [...filasDelDeck(DECKS.find((d) => d.clave === 'sll_ja')).filas, ...filasDelDeck(DECKS.find((d) => d.clave === 'bkz_ja')).filas].find((f) => f.id === id)?.variants?.holo))

// La lista pegada al crear, en la 1748.
console.log(fails ? `\n${fails} FALLAN` : '\nTodo en verde')
process.exit(fails ? 1 : 0)
