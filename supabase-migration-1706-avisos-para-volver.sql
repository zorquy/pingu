-- Tanda 1706: seis avisos nuevos con algo tuyo, como mucho UNO al día por persona. Se puede ejecutar dos veces.
-- Los llama cada hora la función `avisos-recordatorio` de Netlify. A cada persona, a la hora a la que suele jugar.

-- 1. El libro: qué se le mandó a quién y cuándo. Una fila por persona y día es lo que hace cumplir «uno al día»: también la
-- usa el aviso de la racha. `nada` es que se miró y no había motivo. Sin políticas: no la lee nadie de fuera.
create table if not exists public.avisos_volver (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  tipo text not null,
  clave text,
  created_at timestamptz not null default now(),
  primary key (user_id, dia)
);
create index if not exists avisos_volver_clave on public.avisos_volver (user_id, tipo, dia desc);
alter table public.avisos_volver enable row level security;
revoke all on public.avisos_volver from anon, authenticated;
grant all on public.avisos_volver to service_role;

-- 2. El precio guardado de una carta en un idioma. Sin precio en ese idioma, nada: el de otro no es el de tu carta.
create or replace function public.precio_del_idioma(h public.tcg_card_history, p_idioma text)
returns numeric
language sql
immutable
as $$
  select case p_idioma when 'es' then h.cm_low_es when 'en' then h.cm_low_en when 'de' then h.cm_low_de
    when 'fr' then h.cm_low_fr when 'it' then h.cm_low_it when 'ja' then h.cm_low_ja end
$$;

-- Si una carta se ha movido DE VERDAD. El precio es el más barato que hay a la venta, así que con una sola copia salta sin que
-- haya cambiado nada. Por eso: tres días seguidos frente a otros tres, y que otro idioma o el mercado americano vayan a la vez.
create or replace function public.precio_movido(p_card text, p_idioma text, p_hoy date, p_dias int, p_sube boolean)
returns table (antes numeric, ahora numeric)
language sql
stable
set search_path = public, pg_catalog
as $$
  with h as (
    select x.dia > p_hoy - 4 as nuevo, public.precio_del_idioma(x, p_idioma) as p,
           array[case when p_idioma <> 'en' then x.cm_low_en end, case when p_idioma <> 'es' then x.cm_low_es end,
                 case when p_idioma <> 'it' then x.cm_low_it end, case when p_idioma <> 'de' then x.cm_low_de end,
                 case when p_idioma <> 'fr' then x.cm_low_fr end, x.tp_market_eur] as otros
      from public.tcg_card_history x
     where x.card_id = p_card and (x.dia between p_hoy - 3 and p_hoy or x.dia between p_hoy - p_dias - 3 and p_hoy - p_dias)
  ), g as (
    select min(p) filter (where nuevo) as n_min, max(p) filter (where nuevo) as n_max,
           min(p) filter (where not nuevo) as v_min, max(p) filter (where not nuevo) as v_max,
           count(p) filter (where nuevo) as n_dias, count(p) filter (where not nuevo) as v_dias from h
  ), o as (
    select bool_or(case when p_sube then a.nue >= a.vie * 1.03 else a.nue <= a.vie * 0.97 end) as acompana from (
      select t.i, avg(t.v) filter (where h.nuevo) as nue, avg(t.v) filter (where not h.nuevo) as vie
        from h, unnest(h.otros) with ordinality as t(v, i) group by t.i) a
     where a.nue is not null and a.vie > 0
  )
  select case when p_sube then g.v_max else g.v_min end, case when p_sube then g.n_min else g.n_max end
    from g, o
   where g.n_dias >= 2 and g.v_dias >= 2 and coalesce(o.acompana, false) and g.v_min > 0
     and case when p_sube then g.n_min >= g.v_max * 1.15 and g.n_min - g.v_max >= 5 and g.n_min <= g.v_max * 2.5
              else g.n_max <= g.v_min * 0.85 and g.v_min - g.n_max >= 3 and g.n_max >= g.v_min * 0.4 end
$$;
revoke all on function public.precio_movido(text, text, date, int, boolean) from public, anon, authenticated;

create or replace function public.euros_texto(p numeric)
returns text
language sql
immutable
as $$
  select case when p >= 20 or p = round(p) then replace(to_char(round(p), 'FM999,999,990'), ',', '.') else replace(to_char(p, 'FM990.00'), '.', ',') end || ' €'
$$;
create or replace function public.idioma_texto(p text)
returns text
language sql
immutable
as $$
  select case p when 'es' then 'español' when 'en' then 'inglés' when 'de' then 'alemán' when 'fr' then 'francés' when 'it' then 'italiano' when 'ja' then 'japonés' else p end
$$;

-- 3. El mejor motivo de una persona hoy, o ninguno. Va de lo que caduca antes a lo de siempre.
create or replace function public.aviso_para_volver(p_user uuid, p_ahora timestamptz default now())
returns table (tipo text, titulo text, texto text, link text, clave text)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_hoy date := (p_ahora at time zone 'Europe/Madrid')::date;
  -- La racha y los retos cuentan los días en UTC, como toda la web.
  v_utc date := (p_ahora at time zone 'UTC')::date;
  v_no text[];
  v_racha int;
  v_ultimo date;
  v_jugo boolean;
  v_juega boolean;
  r record;
begin
  v_no := (select coalesce(u.notification_prefs_disabled, '{}') from public.user_profiles u where u.id = p_user);
  v_racha := (select coalesce(u.current_streak, 0) from public.user_profiles u where u.id = p_user);
  v_ultimo := (select u.last_active_date from public.user_profiles u where u.id = p_user);
  v_jugo := exists (select 1 from public.retos_resultados x where x.user_id = p_user and x.day = v_utc);
  v_juega := exists (select 1 from public.retos_resultados x where x.user_id = p_user and x.day > v_utc - 30);

  -- La liga, el domingo por la tarde: solo si estás dentro y arriba.
  if extract(isodow from v_hoy) = 7 and extract(hour from p_ahora at time zone 'Europe/Madrid') >= 17 and not ('liga_cierra' = any (v_no)) then
    for r in
      with puntos as (
        select t.user_id, sum(t.xp)::int as xp, count(distinct t.day)::int as dias from (
          select x.user_id, x.day, x.xp from public.retos_resultados x where x.day between v_utc - 6 and v_utc
          union all select b.user_id, b.day, b.xp from public.retos_bonos b where b.day between v_utc - 6 and v_utc) t
        group by t.user_id having sum(t.xp) > 0
      ), orden as (select p.*, row_number() over (order by p.xp desc, p.dias desc, p.user_id) as puesto from puntos p)
      select o.puesto, (select a.xp - o.xp + 1 from orden a where a.puesto = o.puesto - 1) as faltan from orden o where o.user_id = p_user and o.puesto <= 20
    loop
      return query select 'liga_cierra'::text, 'La liga cierra esta noche'::text,
        case when r.puesto = 1 then 'Vas primero. Juega un reto y asegúralo.' else 'Vas ' || r.puesto || '.º. Te faltan ' || r.faltan || ' XP para subir al ' || (r.puesto - 1) || '.º.' end,
        '/retos'::text, null::text;
      return;
    end loop;
  end if;

  -- La racha de tres días o más que hoy se pierde.
  if v_racha >= 3 and v_ultimo = v_utc - 1 and not v_jugo and not ('reto_dia' = any (v_no)) then
    return query select 'reto_dia'::text, ('Llevas ' || v_racha || ' días seguidos')::text, 'Los retos de hoy ya están. Juega uno y no pierdas la racha.'::text, '/retos'::text, null::text;
    return;
  end if;

  -- Cambio redondo: te da una que buscas y busca una que das. Una vez por persona cada sesenta días.
  if not ('trade_redondo' = any (v_no)) then
    for r in
      select da.otro, da.card as la_suya, busca.card as la_mia, u.username from (
        select c.user_id as otro, min(w.card_id) as card from public.user_wants w
          join public.user_collection c on c.card_id = w.card_id and c.cambio > 0 and c.user_id <> p_user
           and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
         where w.user_id = p_user group by c.user_id) da
        join (
        select w.user_id as otro, min(c.card_id) as card from public.user_collection c
          join public.user_wants w on w.card_id = c.card_id and w.user_id <> p_user
           and (w.idioma is null or w.idioma = c.idioma) and (w.variante is null or w.variante = coalesce(c.variante, 'normal'))
         where c.user_id = p_user and c.cambio > 0 group by w.user_id) busca on busca.otro = da.otro
        join public.user_profiles u on u.id = da.otro
       where u.username is not null and coalesce(u.tipo, 'persona') = 'persona' and not coalesce(u.is_banned, false) and u.borrado_at is null
         and u.last_active_date > v_utc - 30 and not public.hay_bloqueo(p_user, da.otro)
         and not exists (select 1 from public.trade_offers t where ((t.de = p_user and t.para = da.otro) or (t.de = da.otro and t.para = p_user)) and t.created_at > p_ahora - interval '60 days')
         and not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'trade_redondo' and v.clave = da.otro::text and v.dia > v_hoy - 60)
         and (select count(*) from public.avisos_volver v where v.user_id = p_user and v.tipo = 'trade_redondo' and v.dia > v_hoy - 7) < 2
       order by u.last_active_date desc, da.otro limit 1
    loop
      return query select 'trade_redondo'::text, ('Cambio redondo con @' || r.username)::text,
        ('Da ' || (select coalesce(k.name_es, k.name) from public.tcg_cards k where k.id = r.la_suya limit 1) || ', que buscas, y busca ' || (select coalesce(k.name_es, k.name) from public.tcg_cards k where k.id = r.la_mia limit 1) || ', que das.')::text,
        ('/mi-coleccion?ver=cambios#cruce-' || r.otro)::text, r.otro::text;
      return;
    end loop;
  end if;

  -- Baja una que quieres, frente a hace un mes.
  if not ('carta_baja' = any (v_no)) and (select count(*) from public.avisos_volver v where v.user_id = p_user and v.tipo = 'carta_baja' and v.dia > v_hoy - 7) < 2 then
    for r in
      select w.card_id, coalesce(w.idioma, 'es') as idioma, m.antes, m.ahora, k.market, coalesce(k.name_es, k.name) as nombre
        from (select distinct on (y.card_id) y.* from public.user_wants y where y.user_id = p_user order by y.card_id, y.prioridad desc) w
        join lateral (select z.* from public.tcg_cards z where z.id = w.card_id order by z.market desc limit 1) k on true
        cross join lateral public.precio_movido(w.card_id, coalesce(w.idioma, case when k.market = 'JP' then 'ja' else 'es' end), v_hoy, 30, false) m
       where not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'carta_baja' and v.clave = w.card_id and v.dia > v_hoy - 30)
       order by w.prioridad desc, m.antes - m.ahora desc limit 1
    loop
      return query select 'carta_baja'::text, ('Baja una que quieres: ' || r.nombre)::text,
        ('Está en ' || public.euros_texto(r.ahora) || ', ' || public.euros_texto(r.antes - r.ahora) || ' menos que hace un mes.')::text,
        ('/carta?id=' || r.card_id || case when r.market = 'JP' then '&catalogo=JP' else '' end)::text, r.card_id::text;
      return;
    end loop;
  end if;

  -- Sube una tuya, frente a hace una semana. Ni gradeadas ni con el precio puesto a mano: su precio no es ese.
  if not ('carta_sube' = any (v_no)) and not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'carta_sube' and v.dia > v_hoy - 7) then
    for r in
      select c.card_id, c.idioma, m.antes, m.ahora, c.market, k.nombre
        -- Las cien que más valen: son las que importan, y así no se mira la gráfica de toda la colección.
        from (select y.card_id, y.idioma, y.market from public.user_collection y
                join public.tcg_card_prices p on p.card_id = y.card_id and greatest(p.cm_low_es, p.cm_low_en, p.cm_low_de, p.cm_low_fr, p.cm_low_it, p.cm_low_ja) >= 8
               where y.user_id = p_user and y.gradeo is null and y.valor_manual is null
                 and coalesce(y.variante, 'normal') in ('normal', 'holo') and y.idioma in ('es', 'en', 'de', 'fr', 'it', 'ja')
               group by 1, 2, 3 order by max(greatest(p.cm_low_es, p.cm_low_en, p.cm_low_de, p.cm_low_fr, p.cm_low_it, p.cm_low_ja)) desc limit 100) c
        join lateral (select coalesce(z.name_es, z.name) as nombre from public.tcg_cards z where z.id = c.card_id and z.market = c.market limit 1) k on true
        cross join lateral public.precio_movido(c.card_id, c.idioma, v_hoy, 7, true) m
       where not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'carta_sube' and v.clave = c.card_id and v.dia > v_hoy - 30)
       order by m.ahora - m.antes desc limit 1
    loop
      return query select 'carta_sube'::text, ('Tu ' || r.nombre || ' ha subido ' || public.euros_texto(r.ahora - r.antes))::text,
        ('Ahora está en ' || public.euros_texto(r.ahora) || ' en ' || public.idioma_texto(r.idioma) || '.')::text,
        ('/carta?id=' || r.card_id || case when r.market = 'JP' then '&catalogo=JP' else '' end)::text, r.card_id::text;
      return;
    end loop;
  end if;

  -- Te faltan pocas: el set completo (sin las secretas), como lo cuenta la web. Una vez por expansión cada tres semanas.
  if not ('set_casi' = any (v_no)) and not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'set_casi' and v.dia > v_hoy - 7) then
    for r in
      select s.id, s.market, coalesce(nullif(s.name, ''), s.name_en) as nombre, x.tengo, t.total from (
        select k.set_id, k.market, count(distinct k.id) as tengo from public.user_collection c
          join public.tcg_cards k on k.id = c.card_id and k.market = c.market
          join public.tcg_sets s1 on s1.id = k.set_id and s1.market = k.market and not s1.oculto and s1.card_count_official >= 20
         where c.user_id = p_user and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= s1.card_count_official)
         group by k.set_id, k.market, s1.card_count_official having count(distinct k.id) >= s1.card_count_official * 0.85) x
        join public.tcg_sets s on s.id = x.set_id and s.market = x.market
        cross join lateral (select count(*) as total from public.tcg_cards k where k.set_id = s.id and k.market = s.market
                              and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= s.card_count_official)) t
       where t.total - x.tengo between 1 and 5 and x.tengo >= t.total * 0.9
         and not exists (select 1 from public.avisos_volver v where v.user_id = p_user and v.tipo = 'set_casi' and v.clave = s.id and v.dia > v_hoy - 21)
       order by t.total - x.tengo, s.release_date desc nulls last limit 1
    loop
      return query select 'set_casi'::text,
        (case when r.total - r.tengo = 1 then 'Te falta 1 para acabar ' else 'Te faltan ' || (r.total - r.tengo) || ' para acabar ' end || r.nombre)::text,
        (select case count(distinct c.user_id) when 0 then 'Ya tienes ' || r.tengo || ' de ' || r.total || '.' when 1 then 'Una persona da alguna de ellas.' else count(distinct c.user_id) || ' personas dan alguna de ellas.' end
           from public.tcg_cards k join public.user_collection c on c.card_id = k.id and c.market = k.market and c.cambio > 0 and c.user_id <> p_user
          where k.set_id = r.id and k.market = r.market and (k.local_id !~ '^\d{1,6}$' or k.local_id::int <= (select s2.card_count_official from public.tcg_sets s2 where s2.id = r.id and s2.market = r.market))
            and not exists (select 1 from public.user_collection m where m.user_id = p_user and m.card_id = k.id and m.market = k.market))::text,
        ('/cartas?set=' || r.id || case when r.market = 'JP' then '&catalogo=JP' else '' end)::text, r.id::text;
      return;
    end loop;
  end if;

  -- Los retos de hoy, a quien juega. Sin racha en juego, dos por semana.
  if v_juega and not v_jugo and not ('reto_dia' = any (v_no)) and (select count(*) from public.avisos_volver v where v.user_id = p_user and v.tipo = 'reto_dia' and v.dia > v_hoy - 7) < 2 then
    return query select 'reto_dia'::text,
      (array['¿Quién es ese Pokémon?', '¿Qué carta es?', '¿Más caro o más barato?', '¿De qué expansión es?', 'Parejas', 'Ordena por precio'])[1 + (v_hoy - date '2026-01-01') % 6],
      'Los seis retos de hoy ya están. Te lleva dos minutos.'::text, '/retos'::text, null::text;
  end if;
end $$;
revoke all on function public.aviso_para_volver(uuid, timestamptz) from public, anon, authenticated;

-- 4. La pasada de cada hora: a quien le toca ya y hoy no se ha mirado. De cincuenta en cincuenta, que una consulta larga se corta.
create or replace function public.avisos_para_volver(p_ahora timestamptz default now(), p_tope int default 50)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_hoy date := (p_ahora at time zone 'Europe/Madrid')::date;
  v_utc date := (p_ahora at time zone 'UTC')::date;
  v_hora int := extract(hour from p_ahora at time zone 'Europe/Madrid');
  v_mirados int := 0;
  v_avisados int := 0;
  v_fallos int := 0;
  v_error text;
  p record;
  a record;
begin
  if v_hora < 10 or v_hora > 21 then
    return jsonb_build_object('mirados', 0, 'avisados', 0);
  end if;
  -- Un «los retos de hoy» de ayer ya no dice la verdad.
  delete from public.user_notifications where type in ('reto_dia', 'liga_cierra') and read_at is null and created_at < p_ahora - interval '20 hours' and created_at > p_ahora - interval '5 days';
  for p in
    select u.id, u.last_active_date from public.user_profiles u
      -- La hora a la que suele jugar, y si no se sabe, las seis. El domingo espera a la liga.
      cross join lateral (select greatest(10, least(21, coalesce((
          select extract(hour from x.created_at at time zone 'Europe/Madrid')::int as h from public.retos_resultados x
           where x.user_id = u.id and x.day > v_utc - 30 group by 1 having count(*) >= 3 order by count(*) desc, h limit 1), 18))) as h) t
     where u.last_active_date > v_utc - 30 and u.username is not null and coalesce(u.tipo, 'persona') = 'persona'
       and not coalesce(u.is_banned, false) and u.borrado_at is null
       and v_hora >= case when extract(isodow from v_hoy) = 7 and t.h < 17 and exists (select 1 from public.retos_resultados x where x.user_id = u.id and x.day > v_utc - 7) then 17 else t.h end
       and not exists (select 1 from public.avisos_volver v where v.user_id = u.id and v.dia = v_hoy)
     order by u.last_active_date desc, u.id limit p_tope
  loop
    v_mirados := v_mirados + 1;
    begin
      a := null;
      -- Cinco avisos sin que haya entrado: uno por semana, no uno al día.
      if not exists (select 1 from (select v.dia from public.avisos_volver v where v.user_id = p.id and v.tipo <> 'nada' order by v.dia desc limit 5) z
                      having count(*) = 5 and min(z.dia) > p.last_active_date and max(z.dia) > v_hoy - 7) then
        for a in select * from public.aviso_para_volver(p.id, p_ahora) limit 1 loop
          -- Primero el libro: si dos pasadas van a la vez, la segunda no entra.
          insert into public.avisos_volver (user_id, dia, tipo, clave) values (p.id, v_hoy, a.tipo, a.clave) on conflict do nothing;
          if found then
            insert into public.user_notifications (recipient_id, type, title, body, link) values (p.id, a.tipo, left(a.titulo, 120), left(a.texto, 200), a.link);
            v_avisados := v_avisados + 1;
          end if;
        end loop;
      end if;
    exception when others then
      v_fallos := v_fallos + 1; v_error := left(sqlerrm, 160);
    end;
    insert into public.avisos_volver (user_id, dia, tipo) values (p.id, v_hoy, 'nada') on conflict do nothing;
  end loop;
  -- El libro no crece para siempre: lo más viejo que se mira son sesenta días.
  delete from public.avisos_volver where dia < v_hoy - 90 or (tipo = 'nada' and dia < v_hoy - 2);
  return jsonb_build_object('mirados', v_mirados, 'avisados', v_avisados) || case when v_fallos > 0 then jsonb_build_object('fallos', v_fallos, 'error', v_error) else '{}'::jsonb end;
end $$;
revoke all on function public.avisos_para_volver(timestamptz, int) from public, anon, authenticated;
grant execute on function public.avisos_para_volver(timestamptz, int) to service_role;

-- 5. El aviso de la racha, por la tarde, solo a quien hoy no ha recibido otro. Devuelve a quién le toca.
create or replace function public.racha_reservar(p_ids uuid[])
returns setof uuid
language sql
security definer
set search_path = public, pg_catalog
as $$
  insert into public.avisos_volver (user_id, dia, tipo)
  select u.id, (now() at time zone 'Europe/Madrid')::date, 'racha' from public.user_profiles u
   where u.id = any (p_ids) and not ('reto_dia' = any (coalesce(u.notification_prefs_disabled, '{}')))
     -- Solo quien tiene dónde recibirlo: si no, le gastaría el aviso del día sin que lo vea.
     and (exists (select 1 from public.iphone_avisos m where m.user_id = u.id) or exists (select 1 from public.push_subscriptions s where s.user_id = u.id))
  on conflict (user_id, dia) do update set tipo = 'racha' where public.avisos_volver.tipo = 'nada'
  returning user_id
$$;
revoke all on function public.racha_reservar(uuid[]) from public, anon, authenticated;
grant execute on function public.racha_reservar(uuid[]) to service_role;

-- 6. Al borrar una cuenta, también esto.
do $$
declare
  v_def text := pg_get_functiondef('public.cuenta_borrar(uuid)'::regprocedure);
  v_ya constant text := 'array[''push_subscriptions'', ''user_id''],';
begin
  if position('avisos_volver' in v_def) = 0 then
    if position(v_ya in v_def) = 0 then
      raise exception 'cuenta_borrar no es la que se esperaba: avisa a Claude';
    end if;
    execute replace(v_def, v_ya, v_ya || ' array[''avisos_volver'', ''user_id''],');
  end if;
end $$;

notify pgrst, 'reload schema';

-- Comprobación: tiene que dar dos veces true.
select to_regclass('public.avisos_volver') is not null as libro, to_regprocedure('public.avisos_para_volver(timestamptz, int)') is not null as funcion;
