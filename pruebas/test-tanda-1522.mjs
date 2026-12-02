// Tanda 1522 — «Tu 2026 en PokeDoc ya está aquí»: el aviso y el correo del
// 15 de diciembre, que los encola la base (pg_cron), y la línea de novedades
// con su fecha, que espera a su día.
//   · el correo: su asunto con el nombre, su botón a las historias, su motivo
//     y su texto plano; está en la lista de /admin, en Ajustes (campana y
//     correo) y en la baja de un clic;
//   · /novedades no pinta lo que tiene fecha de mañana;
//   · la migración contra PostgreSQL: a quien ha apuntado cartas este año, el
//     aviso y el correo una vez; cada canal según Ajustes; ni tiendas, ni
//     quien no ha apuntado nada, ni quien apagó los dos; y el freno fuera de
//     fechas.
import { readFileSync } from 'fs'
import { spawnSync } from 'child_process'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('\n── El correo y dónde se apaga ──')
{
  const m = await import(`${RAIZ}/js/email-plantilla.js`)
  const r = m.renderFilaDeCola({ type: 'tu_anio', subject: 'x', link: '/tu-2026?ver=1', preview: JSON.stringify({ nombre: 'Lauyks', cartas: 214, anio: 2026 }) }, { siteUrl: 'https://pokedoc.es', unsubscribeUrl: 'https://pokedoc.es/baja' })
  check('el asunto, con su nombre', r.subject === 'Lauyks, tu 2026 en PokeDoc ya está aquí', r.subject)
  check('el botón lleva a sus historias', r.html.includes('https://pokedoc.es/tu-2026?ver=1') && /Ver mi 2026/.test(r.html))
  check('sus cartas del año y el motivo, también en texto plano', /214 cartas este año/.test(r.text) && /una vez al año/.test(r.text) && /pokedoc\.es\/baja/.test(r.text))
  check('en la lista de correos de /admin', m.EJEMPLOS_DE_CORREO.some((e) => e.type === 'tu_anio' && e.link === '/tu-2026?ver=1'))
  const n = await import(`${RAIZ}/js/notifications.js`)
  check('en Ajustes, en la campana y en el correo', !!n.NOTIFICATION_TYPES.tu_anio && !!n.EMAIL_TYPES.tu_anio)
  const a = await import(`${RAIZ}/js/avisos-prefs.js`)
  check('  …en su propia fila de «De PokeDoc»', a.SECCIONES_AVISOS.find((s) => s.id === 'pokedoc')?.filas.some((f) => f.tipos.includes('tu_anio')))
  check('y la baja de un clic lo conoce', /tu_anio:/.test(readFileSync(`${RAIZ}/netlify/functions/baja-correo.mjs`, 'utf8')))
}

console.log('\n── Novedades: lo de mañana espera ──')
{
  const d = await import(`${RAIZ}/js/novedades-datos.js`)
  const E = [{ fecha: '2026-12-15', tipo: 'nuevo', texto: 'Tu 2026' }, { fecha: '2026-12-02', tipo: 'mejora', texto: 'Otra' }]
  check('el 14, no sale; el 15, sí', d.entradasValidas(E, { hoy: '2026-12-14' }).length === 1 && d.entradasValidas(E, { hoy: '2026-12-15' }).length === 2)
  const json = JSON.parse(readFileSync(`${RAIZ}/novedades.json`, 'utf8'))
  check('la línea del 15 está, con su enlace', json.entradas.some((e) => e.fecha === '2026-12-15' && e.enlace === '/tu-2026'))
}

console.log('\n── La migración, contra PostgreSQL ──')
{
  const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
  const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
  const BD = 'prueba_1522'
  const mig = readFileSync(`${RAIZ}/supabase-migration-1522-tu-anio-aviso.sql`, 'utf8')
  const sinCadena = mig.replace(/'(?:[^']|'')*'/g, "''")
  check('sin tablas temporales ni comillas en los comentarios', !/create\s+temp(orary)?\s+table/i.test(mig) && mig.split('\n').filter((l) => l.trim().startsWith('--')).every((l) => !/['"«»]/.test(l)))
  check('fuera de las cadenas, ningún «into» que no sea un insert en una tabla de verdad (el SQL Editor lo lee con regex)', (sinCadena.match(/\binto\b/gi) || []).length === 2 && (sinCadena.match(/insert into public\.(user_notifications|email_outbox)/g) || []).length === 2)
  const hay = psql(['-c', 'select 1'])
  check('hay un PostgreSQL en /var/tmp:5433', hay.status === 0, hay.stderr)
  if (hay.status === 0) {
    psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
    const P = (n) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`
    const base = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
      do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
      create table public.user_profiles (id uuid primary key, tipo text not null default 'persona', username text, display_name text, is_banned boolean default false, notification_prefs_disabled text[] default '{}', notification_email_disabled text[] default '{}');
      create table public.user_collection (id serial primary key, user_id uuid, card_id text, market text default 'WEST', cantidad int default 1, created_at timestamptz);
      create table public.email_outbox (id serial primary key, recipient_id uuid not null, type text not null, subject text not null, preview text, link text, thread_key text, status text default 'pending', created_at timestamptz default now());
      create table public.user_notifications (id serial primary key, recipient_id uuid not null, type text not null, title text not null, body text, link text, created_at timestamptz default now());
      insert into public.user_profiles (id, username, display_name, tipo, notification_prefs_disabled, notification_email_disabled, is_banned) values
        ('${P(1)}', 'ana', 'Ana', 'persona', '{}', '{}', false),
        ('${P(2)}', 'bea', null, 'persona', '{}', '{tu_anio}', false),
        ('${P(3)}', 'carla', 'Carla', 'persona', '{tu_anio}', '{tu_anio}', false),
        ('${P(4)}', 'tienda', 'La Tienda', 'tienda', '{}', '{}', false),
        ('${P(5)}', 'dani', 'Dani', 'persona', '{}', '{}', false),
        ('${P(6)}', 'eva', 'Eva', 'persona', '{}', '{}', true);
      insert into public.user_collection (user_id, card_id, cantidad, created_at) values
        ('${P(1)}', 'a', 3, '2026-05-01T10:00:00Z'), ('${P(1)}', 'b', 1, '2026-06-01T10:00:00Z'),
        ('${P(2)}', 'a', 1, '2026-02-01T10:00:00Z'), ('${P(3)}', 'a', 1, '2026-02-01T10:00:00Z'),
        ('${P(4)}', 'a', 900, '2026-02-01T10:00:00Z'), ('${P(5)}', 'a', 2, '2025-12-31T22:30:00Z'),
        ('${P(6)}', 'a', 1, '2026-02-01T10:00:00Z');`])
    check('la base de prueba', base.status === 0, base.stderr)
    const una = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1522-tu-anio-aviso.sql`])
    const dos = psql(['-d', BD, '-f', `${RAIZ}/supabase-migration-1522-tu-anio-aviso.sql`])
    check('la migración entra, y otra vez (re-ejecutable)', una.status === 0 && dos.status === 0, (una.stderr + dos.stderr).slice(-300))
    const q = (s) => (psql(['-At', '-d', BD, '-c', s]).stdout || '').trim()
    check('el freno: hoy (antes del 15) no hace nada', q('select public.tu_anio_avisar(2026)') === '0' && q('select count(*) from public.email_outbox') === '0')
    const hechos = q('select public.tu_anio_avisar(2026, true)')
    check('el 15: a Ana y a Bea (ni Carla, que apagó los dos, ni la tienda, ni Dani sin cartas de 2026, ni Eva vetada)', hechos === '2', hechos)
    const avisos = q("select string_agg(p.username || ':' || n.link, ',' order by p.username) from public.user_notifications n join public.user_profiles p on p.id = n.recipient_id where n.type = 'tu_anio'")
    check('el aviso de la campana, a las dos, a sus historias', avisos === 'ana:/tu-2026?ver=1,bea:/tu-2026?ver=1', avisos)
    const correos = q("select string_agg(p.username || '|' || o.subject || '|' || o.thread_key || '|' || o.preview, ';') from public.email_outbox o join public.user_profiles p on p.id = o.recipient_id where o.type = 'tu_anio'")
    check('el correo solo a Ana (Bea lo apagó), con su nombre y sus cartas del año', /^ana\|Ana, tu 2026 en PokeDoc ya está aquí\|tu_anio:2026\|/.test(correos) && /"cartas": 4/.test(correos) && !/bea/.test(correos), correos)
    check('una vez: la pasada siguiente no repite', q('select public.tu_anio_avisar(2026, true)') === '0' && q('select count(*) from public.user_notifications') === '2')
    const anon = psql(['-At', '-d', BD, '-c', 'begin; set local role anon; select public.tu_anio_avisar(2026, true); commit;'])
    check('y no lo puede llamar cualquiera', anon.status !== 0)
    psql(['-c', `drop database if exists ${BD}`])
  }
}

console.log(fails ? `\n${fails} FALLAN` : '\nTodo bien')
process.exit(fails ? 1 : 0)
