// Tanda 949 — «Versiones de todas»: poner y quitar versiones a muchas cartas
// de un set de una vez, desde /admin.
//
// PINGU: «méteme en admin para poner las versiones de todas las cartas. Pero
// no son todas las cartas… para esos momentos que me dicen "este tenía
// primera edición y unlimited", se arregla en un momento».
//
//   1. La BASE (PostgreSQL de verdad): `catalogo_versiones_lote` solo para el
//      admin, sin repetir, en orden, la Unlimited con el producto, las copias
//      a Unlimited y quitar solo lo de edición.
//   2. Lo PURO: qué cartas entran (rareza y números) y cuántas se crean.
//   3. La PANTALLA de /admin: el botón, los filtros, el resumen antes de
//      tocar nada, poner y quitar; y la web enseña luego esas versiones.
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
const MIGRACION = join(RAIZ, 'supabase-migration-949-versiones-en-lote.sql')
const SQL = readFileSync(MIGRACION, 'utf8')

console.log('── 1. La base ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 120000 })
  const hay = psql(['-c', 'select 1'])
  check('hay un PostgreSQL en /var/tmp:5433 donde probar', hay.status === 0, (hay.stderr || '').slice(0, 120))
  if (hay.status === 0) {
    psql(['-c', 'drop database if exists prueba_949'])
    psql(['-c', 'create database prueba_949'])
    const antes = [join(AQUI, 'sql-tanda-885.sql'), join(RAIZ, 'supabase-migration-885-catalogo-correcciones.sql'), join(AQUI, 'sql-tanda-934.sql'), join(RAIZ, 'supabase-migration-934-versiones-a-mano.sql'), join(AQUI, 'sql-tanda-935.sql'), join(RAIZ, 'supabase-migration-935-ediciones-wizards.sql'), join(AQUI, 'sql-tanda-948.sql')]
    for (const f of antes) {
      const r = psql(['-d', 'prueba_949', '-f', f])
      if (r.status !== 0) check(`carga ${f.split('/').pop()}`, false, (r.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
    }
    const una = psql(['-d', 'prueba_949', '-f', MIGRACION])
    check('la migración se ejecuta', una.status === 0, (una.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
    const otra = psql(['-d', 'prueba_949', '-f', MIGRACION])
    check('  …y se puede ejecutar dos veces', otra.status === 0, (otra.stderr || '').split('\n').find((l) => /ERROR/.test(l)) || '')
    const r = psql(['-t', '-A', '-d', 'prueba_949', '-f', join(AQUI, 'sql-tanda-949-casos.sql')])
    const lineas = (r.stdout || '').split('\n').filter((l) => /^(ok|MAL) /.test(l))
    check('los casos se ejecutan', r.status === 0 && lineas.length >= 15, (r.stderr || '').slice(0, 300))
    for (const l of lineas) check(l.replace(/^(ok|MAL) /, ''), l.startsWith('ok'))
    psql(['-c', 'drop database if exists prueba_949'])
  }
  check('la migración no usa tablas temporales (la 631)', !/create\s+temp/i.test(SQL))
  check('  …y la función es solo para quien ha entrado', /revoke all on function public\.catalogo_versiones_lote[^;]*from public, anon/.test(SQL))
}

console.log('\n── 2. Lo puro ──')
const v = await import(`${RAIZ}/js/mi-coleccion/variantes.js`)
{
  const carta = { id: 'x', market: 'JP', versiones: ['1st Edition', 'Unlimited', '1st Edition Reverse Holo', 'Unlimited Reverse Holo'].map((etiqueta, i) => ({ tcggo_id: -1 - i, card_id: 'x', etiqueta, origen: 'edicion', clase: 'impresion' })) }
  check('una carta con las cuatro de Reviving Legends ofrece esas cuatro', v.variantesDeCarta(carta).map((x) => x.nuestro).join() === 'primera,unlimited,1st-edition-reverse-holo,unlimited-reverse-holo', v.variantesDeCarta(carta).map((x) => x.nuestro).join())
  check('  …y la de por defecto es la Unlimited', v.varianteDeCarta(carta) === 'unlimited')
}

// La pantalla («Versiones de todas») la sustituyó la mesa de cartas: test-tanda-1748-pantalla.mjs.
console.log(fails ? `\n${fails} FALLAN` : '\nTodo en verde')
process.exit(fails ? 1 : 0)
