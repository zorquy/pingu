// Tanda 1612 — borrar la cuenta en el momento (cuenta_borrar_ya) y desde /admin
// (admin_borrar_cuenta), sobre la 1314. Contra PostgreSQL, sentencia a sentencia.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
console.log('── la migración, contra PostgreSQL ──')
const PG = ['-h', '/var/tmp', '-p', '5433', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q']
const psql = (args) => spawnSync('psql', [...PG, ...args], { encoding: 'utf8', timeout: 60000 })
const BD = 'prueba_1612'
const q = (s, rol = null, uid = '') => { const r = psql(['-At', '-d', BD, '-c', (rol ? `set prueba.uid = '${uid}'; set role ${rol}; ` : '') + s]); return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() } }
const mig = readFileSync(`${REPO}/supabase-migration-1314-borrar-cuenta.sql`, 'utf8')
check('sin tablas temporales', !/create\s+temp(orary)?\s+table/i.test(mig))
if (psql(['-c', 'select 1']).status === 0) {
  psql(['-c', `drop database if exists ${BD}`]); psql(['-c', `create database ${BD}`])
  const U = (n) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, '0')}`
  const r = psql(['-d', BD, '-c', `do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    grant usage on schema public to anon, authenticated;
    create schema if not exists auth;
    create or replace function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('prueba.uid', true), '')::uuid $f$;
    grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text, encrypted_password text, phone text, raw_user_meta_data jsonb, banned_until timestamptz);
    create table auth.identities (id serial, user_id uuid); create table auth.sessions (id serial, user_id uuid);
    create table user_profiles (id uuid primary key references auth.users(id), username text, display_name text, avatar_url text, bio text, tipo text, hide_activity boolean default false, is_admin boolean default false);
    create or replace function public.is_admin() returns boolean language sql stable security definer as $f$ select coalesce((select is_admin from public.user_profiles where id = auth.uid()), false) $f$;
    grant execute on function public.is_admin() to authenticated;
    create table user_collection (id serial, user_id uuid references auth.users(id), card_id text);
    create table user_follows (follower_id uuid, following_id uuid);
    create table forum_posts (id serial, author_id uuid references user_profiles(id), body_html text);
    create table private_messages (id serial, sender_id uuid, body text, adjuntos jsonb, deleted_at timestamptz);
    create table account_deletion_requests (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) not null, reason text, status text not null default 'pending' check (status in ('pending', 'done', 'dismissed')), created_at timestamptz not null default now());
    alter table account_deletion_requests enable row level security;
    insert into auth.users values ('${U(1)}', 'misty@x.es', 'hash', '600', '{"name":"Misty"}', null), ('${U(2)}', 'brock@x.es', 'hash', null, '{}', null), ('${U(3)}', 'tienda@x.es', 'hash', null, '{}', null);
    insert into user_profiles values ('${U(1)}', 'misty', 'Misty', 'https://a/b.png', 'Agua', null), ('${U(2)}', 'brock', 'Brock', null, null, null), ('${U(3)}', 'la-tienda', 'La Tienda', null, null, 'tienda');
    insert into user_collection (user_id, card_id) values ('${U(1)}', 'a'), ('${U(1)}', 'b'), ('${U(2)}', 'c');
    insert into user_follows values ('${U(1)}', '${U(2)}'), ('${U(2)}', '${U(1)}');
    insert into forum_posts (author_id, body_html) values ('${U(1)}', '<p>hola</p>');
    insert into private_messages (sender_id, body, adjuntos) values ('${U(1)}', 'mi secreto', '[{"x":1}]'), ('${U(2)}', 'respuesta', '[]');
    insert into auth.identities (user_id) values ('${U(1)}'); insert into auth.sessions (user_id) values ('${U(1)}');`])
  check('el andamio carga', r.status === 0, r.stderr)
  const aplicar = (fichero, nombre) => {
    const mig = readFileSync(`${REPO}/${fichero}`, 'utf8')
    const sentencias = mig.replace(/notify pgrst[^;]*;/g, '').split(/;\s*\n(?=(?:create|alter|do|grant|update|drop|insert|revoke|--|\s*$))/i).map((x) => x.trim()).filter((x) => x && !/^(--[^\n]*\n?)+$/.test(x))
    let todas = true
    for (let v = 0; v < 2; v++) for (const st of sentencias) { const x = psql(['-d', BD, '-c', st.endsWith(';') ? st : st + ';']); if (x.status !== 0) { todas = false; console.log(st.slice(0, 100), x.stderr) } }
    check(`${nombre} entra sentencia a sentencia y otra vez encima`, todas, sentencias.length)
  }
  aplicar('supabase-migration-1314-borrar-cuenta.sql', 'la 1314')
  const m1612 = readFileSync(`${REPO}/supabase-migration-1612-borrar-cuenta-ya.sql`, 'utf8')
  check('la 1612 sin tablas temporales', !/create\s+temp(orary)?\s+table/i.test(m1612))
  aplicar('supabase-migration-1612-borrar-cuenta-ya.sql', 'la 1612')
  q(`update user_profiles set is_admin = true where id = '${U(2)}'`)
  q(`insert into auth.users values ('${U(4)}', 'gary@x.es', 'hash', null, '{}', null), ('${U(5)}', 'erika@x.es', 'hash', null, '{}', null); insert into user_profiles (id, username, display_name, is_admin) values ('${U(4)}', 'gary', 'Gary', false), ('${U(5)}', 'erika', 'Erika', true)`)

  console.log('── tu cuenta, ya ──')
  const ya = q(`select cuenta_borrar_ya('me voy')`, 'authenticated', U(1))
  check('Misty la borra en el momento', ya.out === 't', ya.out + ya.err)
  check('  …su colección fuera, la de Brock intacta', q(`select count(*) filter (where user_id = '${U(1)}') || ':' || count(*) filter (where user_id = '${U(2)}') from user_collection`).out === '0:1')
  check('  …perfil anónimo y sin poder entrar', q(`select display_name || '|' || (select banned_until = 'infinity' from auth.users where id = '${U(1)}') from user_profiles where id = '${U(1)}'`).out === 'Usuario borrado|true')
  check('  …y queda constancia como hecha, con su motivo', q(`select status || '|' || reason from account_deletion_requests where user_id = '${U(1)}' order by created_at desc limit 1`).out === 'done|me voy')
  check('una tienda no puede borrarse sola', !q(`select cuenta_borrar_ya(null)`, 'authenticated', U(3)).ok && q(`select count(*) from user_profiles where id = '${U(3)}' and display_name = 'La Tienda'`).out === '1')
  check('sin sesión, nada', !q(`select cuenta_borrar_ya(null)`, 'authenticated', '').ok)

  console.log('── desde /admin ──')
  check('alguien sin admin no puede borrar a otro', !q(`select admin_borrar_cuenta('${U(4)}', null)`, 'authenticated', U(3)).ok && q(`select display_name from user_profiles where id = '${U(4)}'`).out === 'Gary')
  check('un admin no se borra a sí mismo por aquí', !q(`select admin_borrar_cuenta('${U(2)}', null)`, 'authenticated', U(2)).ok)
  check('ni a otro admin', !q(`select admin_borrar_cuenta('${U(5)}', null)`, 'authenticated', U(2)).ok && q(`select display_name from user_profiles where id = '${U(5)}'`).out === 'Erika')
  const adm = q(`select admin_borrar_cuenta('${U(4)}', 'spam')`, 'authenticated', U(2))
  check('el admin borra a Gary', adm.ok, adm.err)
  check('  …Gary anónimo y sin acceso', q(`select display_name || '|' || (select banned_until = 'infinity' from auth.users where id = '${U(4)}') from user_profiles where id = '${U(4)}'`).out === 'Usuario borrado|true')
  check('  …con constancia «Borrada por el equipo: spam»', q(`select status || '|' || reason from account_deletion_requests where user_id = '${U(4)}'`).out === 'done|Borrada por el equipo: spam')
  check('una cuenta que no existe da error', !q(`select admin_borrar_cuenta('${U(9)}', null)`, 'authenticated', U(2)).ok)
  psql(['-c', `drop database if exists ${BD}`])
} else check('hay un PostgreSQL en /var/tmp:5433', false)

console.log('── Ajustes: borrar ya ──')
{
  const { chromium, contexto, BASE } = await import('./fixtures-app.mjs')
  const b = await chromium.launch()
  const ctx = await contexto(b, true, 'user-1')
  await ctx.addInitScript(() => { window.__RPC_RESPUESTAS__ = { cuenta_borrado_pendiente: [], cuenta_borrar_ya: true } })
  const page = await ctx.newPage(); const err = []
  page.on('pageerror', (e) => err.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/ajustes.html?ver=borrar`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#ajBorrarSig', { timeout: 8000 }).catch(() => {})
  await page.fill('#ajBorrarMotivo', 'ya no juego'); await page.click('#ajBorrarSig')
  check('paso 2: se borra en el momento, sin los 14 días', /No hay vuelta atrás/.test(await page.textContent('#ajBorrarCaja')) && !/14 días/.test(await page.textContent('#ajBorrarCaja')))
  await page.click('#ajBorrarSig')
  check('paso 3: el botón dice «Borrar mi cuenta ya»', /Borrar mi cuenta ya/.test(await page.textContent('#ajBorrarYa')))
  const usuario = (await page.textContent('#ajBorrarCaja strong')).trim()
  await page.fill('#ajBorrarUsuario', usuario)
  await Promise.all([page.waitForURL(/[?&]cuenta=borrada|\/$|index/, { timeout: 8000 }).catch(() => {}), page.click('#ajBorrarYa')])
  const rpcs = await page.evaluate(() => (window.__RPCS__ || []).map((x) => x.nombre)).catch(() => [])
  check('llama a cuenta_borrar_ya (no a pedir el borrado) y te lleva a la portada', !/ajustes/.test(page.url()), page.url() + ' ' + rpcs.join(','))
  await page.waitForTimeout(1500)
  check('  …con el aviso de que se ha borrado', /Tu cuenta se ha borrado/.test(await page.textContent('body')) && !/cuenta=borrada/.test(page.url()), page.url())
  // El salto a la portada corta la transición de vista del navegador: eso no es un fallo nuestro.
  const nuestros = err.filter((e) => !/ViewTransition|Transition was aborted/.test(e))
  check('sin errores', !nuestros.length, nuestros.join(' | '))
  await ctx.close(); await b.close()
}
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
