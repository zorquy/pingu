// Tanda 1527 — Lo que va lento, con datos de verdad (D de la propuesta
// «PokeDoc como una app»): /admin ordena las páginas de peor a mejor, solo
// móvil por defecto, y avisa de lo que ha empeorado frente al periodo
// anterior. Lo puro (admin/js/velocidad.js) en node; la función de la base
// (vitales_comparar) contra PostgreSQL de verdad.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}
globalThis.navigator ||= { userAgent: 'node' }
const v = await import(`${RAIZ}/admin/js/velocidad.js`)

console.log('── 1. De peor a mejor ──')
{
  const filas = [
    { path: '/foro', visitas: 300, lcp_p75: 1800, inp_p75: 90, cls_p75: 0.02 },
    { path: '/mi-coleccion', visitas: 120, lcp_p75: 4300, inp_p75: 320, cls_p75: 0.03 },
    { path: '/carta', visitas: 200, lcp_p75: 3100, inp_p75: 150, cls_p75: 0.01 },
    { path: '/rara', visitas: 4, lcp_p75: 9000, inp_p75: 900, cls_p75: 0.5 },
    { path: '/torneo', visitas: 80, lcp_p75: 3100, inp_p75: 260, cls_p75: 0.02 },
  ]
  const orden = v.ordenarPorLentitud(filas).map((f) => f.path)
  check('lo peor arriba: rojo antes que ámbar, y con lo mismo, el LCP más lento', orden.join(' ') === '/mi-coleccion /torneo /carta /foro /rara', orden.join(' '))
  check('  …y una página con pocas medidas, al final aunque sea la peor', orden.at(-1) === '/rara')
  check('  …sin tocar la lista que le dan', filas[0].path === '/foro')
  check('la gravedad: tres rojos son 6, todo verde 0', v.gravedad({ lcp_p75: 9000, inp_p75: 900, cls_p75: 0.5 }) === 6 && v.gravedad({ lcp_p75: 1000, inp_p75: 50, cls_p75: 0 }) === 0)
}

console.log('\n── 2. Lo que empeora ──')
{
  const f = { path: '/mi-coleccion', visitas: 120, visitas_antes: 110, lcp_p75: 4300, lcp_antes: 3600, inp_p75: 320, inp_antes: 300, cls_p75: 0.12, cls_antes: 0.03 }
  check('LCP de 3,6 a 4,3 s: no avisa (+19 %, no llega al 20 %)', v.empeora(f, 'lcp') === false)
  check('  …de 3,5 a 4,3 s sí (+23 % y +0,8 s)', v.empeora({ ...f, lcp_antes: 3500 }, 'lcp') === true)
  check('INP de 300 a 320 ms: no (20 ms no se nota)', v.empeora(f, 'inp') === false)
  check('  …de 80 a 110 ms tampoco: es un 37 % pero solo 30 ms', v.empeora({ ...f, inp_p75: 110, inp_antes: 80 }, 'inp') === false)
  check('CLS de 0,03 a 0,12: sí', v.empeora(f, 'cls') === true)
  check('sin medidas suficientes en una de las dos ventanas, no avisa', v.empeora({ ...f, visitas_antes: 5 }, 'cls') === false && v.empeora({ ...f, visitas: 19 }, 'cls') === false)
  check('sin dato de antes (página nueva), no avisa', v.empeora({ ...f, cls_antes: null }, 'cls') === false)
  const peores = v.empeoradas([f, { ...f, path: '/foro', lcp_p75: 1800, lcp_antes: 1700, cls_p75: 0.02, cls_antes: 0.02, inp_p75: 90, inp_antes: 90 }])
  check('las empeoradas: solo la que va a peor, y en qué', JSON.stringify(peores) === JSON.stringify([{ path: '/mi-coleccion', en: ['cls'] }]), JSON.stringify(peores))
  check('el cambio con su signo y en español', v.textoDeCambio('lcp', 600) === '+0,6 s' && v.textoDeCambio('inp', -40) === '−40 ms' && v.textoDeCambio('cls', 0.09) === '+0,09' && v.textoDeCambio('lcp', null) === '')
  const frase = v.fraseDeEmpeoro({ ...f, lcp_antes: 3500 }, ['lcp', 'cls'])
  check('la frase del aviso', frase === '/mi-coleccion tarda más en verse (+0,8 s) y salta más al cargar (+0,09)', frase)
}

console.log('\n── 3. /admin ──')
{
  const admin = readFileSync(`${RAIZ}/admin/js/admin.js`, 'utf8')
  check('pide vitales_comparar con el periodo y Móvil / PC / Todo', /rpc\('vitales_comparar', \{ p_dias: days, p_movil: VER_VITALES\[vitalesVer\]\[1\] \}\)/.test(admin) && /movil: \['Móvil', true\], pc: \['PC', false\], todo: \['Todo', null\]/.test(admin))
  check('  …empieza en Móvil', /let vitalesVer = 'movil'/.test(admin))
  check('  …y sin la migración, la tabla de la 821 y dice qué falta', /sinMigracion\(error\)[\s\S]{0,120}rpc\('vitales_resumen'/.test(admin) && /supabase-migration-1527-velocidad-movil\.sql/.test(admin))
}

console.log('\n── 4. La función, contra PostgreSQL ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const BD = 'prueba1527'
  const q = (sql, db = BD) => spawnSync('psql', [...PG, '-d', db, '-At', '-c', sql], { encoding: 'utf8' })
  const hay = q('select 1', 'postgres')
  check('hay un PostgreSQL en /var/tmp:5433 (si no: pg_ctl -D /var/tmp/pg364 -o "-p 5433 -k /var/tmp" start)', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    q(`drop database if exists ${BD}`, 'postgres'); q(`create database ${BD}`, 'postgres')
    const pre = `do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create schema if not exists auth; create or replace function auth.uid() returns uuid language sql as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
create or replace function is_admin() returns boolean language sql as $f$ select current_setting('prueba.admin', true) = 'si' $f$;
grant usage on schema public to anon, authenticated;`
    const r0 = q(pre)
    const base = spawnSync('psql', [...PG, '-d', BD, '-c', readFileSync(`${RAIZ}/supabase-migration-vitales.sql`, 'utf8').replace(/notify pgrst[^;]*;/, '')], { encoding: 'utf8' })
    // La migración sentencia a sentencia, como el SQL Editor (631), y dos veces.
    const texto = readFileSync(`${RAIZ}/supabase-migration-1527-velocidad-movil.sql`, 'utf8')
    const sentencias = texto.replace(/^--[^\n]*$/gm, '').split(/;\s*$/m).map((s) => s.trim()).filter(Boolean).filter((s) => !/^notify/.test(s))
    let mal = ''
    for (let vez = 0; vez < 2; vez++) for (const s of sentencias) { const r = spawnSync('psql', [...PG, '-d', BD, '-c', s], { encoding: 'utf8' }); if (r.status) mal ||= r.stderr }
    check('la migración entra sentencia a sentencia, y dos veces', r0.status === 0 && base.status === 0 && !mal, (r0.stderr || '') + (base.stderr || '') + mal)
    check('  …sin palabras que confundan al SQL Editor (into, comillas en comentarios)', !/\binto\b/i.test(texto) && !/^--.*['"]/m.test(texto))
    // Esta semana: /lenta en móvil peor que la semana pasada; /pc solo de PC.
    q(`insert into page_vitals (path, lcp_ms, inp_ms, cls_mil, movil, created_at)
      select '/lenta', 4000 + g, 300, 100, true, now() - interval '1 day' from generate_series(1, 30) g
      union all select '/lenta', 3000 + g, 280, 20, true, now() - interval '10 days' from generate_series(1, 30) g
      union all select '/lenta', 9000, 900, 900, true, now() - interval '20 days'
      union all select '/pc', 1500, 80, 10, false, now() - interval '2 days' from generate_series(1, 25) g
      union all select '/nueva', 2000, 100, 0, true, now() - interval '3 days'`)
    const fila = (p, m = 'true') => q(`set prueba.admin = 'si'; set role authenticated; select path || '|' || visitas || '|' || lcp_p75 || '|' || inp_p75 || '|' || cls_p75 || '|' || visitas_antes || '|' || coalesce(lcp_antes::text, '-') || '|' || coalesce(cls_antes::text, '-') from vitales_comparar(7, ${m}) where path = '${p}'`).stdout.trim()
    const lenta = fila('/lenta')
    check('por página: el p75 de ahora y el de los 7 días de antes', lenta === '/lenta|30|4023|300|0.100|30|3023|0.020', lenta)
    check('  …lo de hace 20 días (fuera de las dos ventanas) no cuenta', !/9000/.test(lenta))
    check('  …una página sin nada antes, con «antes» vacío', fila('/nueva') === '/nueva|1|2000|100|0.000|0|-|-', fila('/nueva'))
    check('solo móvil no trae lo de PC, y solo PC sí', fila('/pc') === '' && /^\/pc\|25\|1500/.test(fila('/pc', 'false')), fila('/pc', 'false'))
    check('  …y con todo (nulo), las dos', /^\/lenta\|30/.test(fila('/lenta', 'null')) && /^\/pc\|25/.test(fila('/pc', 'null')))
    const noAdmin = q(`set prueba.admin = 'no'; set role authenticated; select count(*) from vitales_comparar(7, true)`)
    check('alguien que no es del equipo no ve nada', noAdmin.stdout.trim() === '0', noAdmin.stdout + noAdmin.stderr)
    const anon = q(`set role anon; select count(*) from vitales_comparar(7, true)`)
    check('  …y sin cuenta, permiso denegado (no lee page_vitals)', anon.status !== 0)
    q(`drop database if exists ${BD}`, 'postgres')
  }
}
console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
