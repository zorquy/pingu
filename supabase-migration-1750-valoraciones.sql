-- 1750: valorar a las tiendas y a las personas, con lo mismo.
--
-- Hasta ahora solo se podia decir bien o mal de un trato entre personas, sin
-- motivo, y a una tienda no se la podia valorar. Desde aqui, las dos: todo
-- bien o algo fallo, los motivos y un comentario.
--
--   · A una tienda la valora quien le compro, cuando ha confirmado que le ha
--     llegado (o si a los 14 dias dice que no le ha llegado). Se ve al
--     momento, con su nombre, y se puede cambiar durante 30 dias.
--   · Entre personas se valoran las dos. No se ve nada hasta que han valorado
--     las dos o pasan 14 dias: asi nadie pone una mala para vengarse de la
--     que le han puesto. Y sale sin nombre.
--
-- Va en una tabla suya y no en trade_confirmations porque esa fila la leen
-- entera los dos: lo que dijo el otro se veria antes de tiempo.
--
-- Las valoraciones de antes siguen contando. Sus notas no se publican: quien
-- las escribio no sabia que se iban a ver.
--
-- De paso: reportar a una persona no entraba en la lista de tipos, asi que el
-- boton de la web y de la app fallaba.
--
-- Se puede ejecutar dos veces.

create table if not exists public.valoraciones (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references auth.users(id) on delete cascade,
  para uuid not null references auth.users(id) on delete cascade,
  oferta_id uuid references public.tienda_ofertas(id) on delete cascade,
  confirmacion_id uuid references public.trade_confirmations(id) on delete cascade,
  valor text not null check (valor in ('bien', 'problema')),
  motivos text[] not null default '{}',
  texto text check (char_length(texto) <= 300),
  -- Lo que se escribio en una version vieja de la app, donde ponia que solo lo veia el equipo.
  texto_privado text,
  respuesta text check (char_length(respuesta) <= 300),
  respuesta_at timestamptz,
  visible_at timestamptz not null default now(),
  avisada_at timestamptz,
  oculta_at timestamptz,
  antigua boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(oferta_id, confirmacion_id) = 1),
  check (de <> para)
);

create unique index if not exists valoraciones_oferta_una on public.valoraciones (de, oferta_id) where oferta_id is not null;

create unique index if not exists valoraciones_trato_una on public.valoraciones (de, confirmacion_id) where confirmacion_id is not null;

create index if not exists valoraciones_para_idx on public.valoraciones (para, visible_at desc);

create index if not exists valoraciones_oferta_idx on public.valoraciones (oferta_id);

create index if not exists valoraciones_trato_idx on public.valoraciones (confirmacion_id);

create index if not exists valoraciones_por_avisar_idx on public.valoraciones (visible_at) where avisada_at is null;

alter table public.valoraciones enable row level security;

-- Cada uno lee las que ha puesto el. Lo que le han puesto a alguien sale por
-- valoraciones_de, que decide que se ve y cuando.
drop policy if exists valoraciones_las_mias on public.valoraciones;

create policy valoraciones_las_mias on public.valoraciones for select to authenticated using (de = auth.uid() or public.is_admin());

revoke all on public.valoraciones from anon, authenticated;

grant select on public.valoraciones to authenticated;

alter table public.tienda_ofertas add column if not exists no_llega_at timestamptz;

alter table public.tienda_ofertas add column if not exists valorar_recordado_at timestamptz;

alter table public.trade_confirmations add column if not exists valorar_recordado_at timestamptz;

-- Lo cerrado antes de hoy no recibe el recordatorio: serian avisos de golpe a
-- todo el mundo por tratos de hace semanas. Se puede valorar igual.
update public.trade_confirmations set valorar_recordado_at = created_at where valorar_recordado_at is null and created_at < timestamptz '2026-12-30 00:00:00+01';

update public.tienda_ofertas set valorar_recordado_at = updated_at where valorar_recordado_at is null and estado = 'hecha' and updated_at < timestamptz '2026-12-25 00:00:00+01';

-- Las de antes, sin sus notas.
insert into public.valoraciones (de, para, confirmacion_id, valor, visible_at, avisada_at, antigua, created_at, updated_at)
select x.de, x.para, x.id, x.valor, x.cuando, x.cuando, true, x.cuando, x.cuando
from (
  select c.user_a as de, c.user_b as para, c.id, c.valoracion_a as valor, coalesce(greatest(c.hecho_a_at, c.hecho_b_at), c.created_at) as cuando from public.trade_confirmations c
  union all
  select c.user_b, c.user_a, c.id, c.valoracion_b, coalesce(greatest(c.hecho_a_at, c.hecho_b_at), c.created_at) from public.trade_confirmations c
) x
where x.valor is not null
on conflict do nothing;

-- Cuando mando la tienda la compra (o la dio en mano).
create or replace function public.tienda_oferta_mandada_at(p_pasos jsonb, p_si_no timestamptz)
returns timestamptz
language sql
stable
set search_path to 'public'
as $$
  select coalesce((select max((x ->> 'at')::timestamptz) from jsonb_array_elements(coalesce(p_pasos, '[]'::jsonb)) x where x ->> 'que' in ('enviada', 'entregada')), p_si_no)
$$;

revoke all on function public.tienda_oferta_mandada_at(jsonb, timestamptz) from public, anon, authenticated;

-- El nombre con el que sale alguien.
create or replace function public.nombre_de_persona(p_user uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((select coalesce(nullif(p.display_name, ''), p.username) from user_profiles p where p.id = p_user), 'Alguien')
$$;

revoke all on function public.nombre_de_persona(uuid) from public, anon, authenticated;

-- Que puede hacer quien pregunta con cada compra o trato: su valoracion, si la
-- puede poner o cambiar y hasta cuando.
create or replace function public.valoraciones_estado(p_ids uuid[])
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with compras as (
    select o.id, v.id as v_id, v.valor, v.motivos, v.texto, v.visible_at, v.created_at, v.oculta_at,
           (o.estado = 'hecha' and (o.recibida_at is not null or o.no_llega_at is not null)) as toca,
           case when v.id is not null then v.created_at + interval '30 days' end as hasta, o.envio = 'mano' as en_mano, o.no_llega_at is not null and o.recibida_at is null as sin_llegar, o.tienda_id as otro
      from tienda_ofertas o
      left join valoraciones v on v.oferta_id = o.id and v.de = auth.uid()
     where o.comprador_id = auth.uid() and o.id = any (p_ids)
  ),
  tratos as (
    select c.id, v.id as v_id, v.valor, v.motivos, v.texto, v.visible_at, v.created_at, v.oculta_at, v.antigua,
           (c.hecho_a_at is not null and c.hecho_b_at is not null) as toca,
           s.id is not null as el_otro_ya,
           -- Lo que dijo el otro ya se ve: valorar ahora seria contestarle.
           coalesce(s.visible_at <= now() and not s.antigua, false) as tarde,
           coalesce((select t.envio = 'mano' from trade_offers t where t.confirmacion = c.id limit 1), false) as en_mano,
           case when c.user_a = auth.uid() then c.user_b else c.user_a end as otro
      from trade_confirmations c
      left join valoraciones v on v.confirmacion_id = c.id and v.de = auth.uid()
      left join valoraciones s on s.confirmacion_id = c.id and s.para = auth.uid()
     where auth.uid() in (c.user_a, c.user_b) and c.id = any (p_ids)
  ),
  todo as (
    select id, 'tienda' as a_quien, v_id, valor, motivos, texto, visible_at, oculta_at, hasta, false as el_otro_ya, en_mano, sin_llegar, otro,
           toca and (v_id is null or (hasta > now() and oculta_at is null)) as puede
      from compras
    union all
    select id, 'persona', v_id, valor, motivos, texto, visible_at, oculta_at, case when v_id is not null then visible_at end, el_otro_ya, en_mano, false, otro,
           toca and not tarde and (v_id is null or antigua or visible_at > now())
      from tratos
  )
  select coalesce(jsonb_object_agg(t.id, jsonb_build_object(
    'a_quien', t.a_quien, 'puede', t.puede, 'el_otro_ya', t.el_otro_ya, 'hasta', t.hasta, 'en_mano', t.en_mano, 'sin_llegar', t.sin_llegar, 'nombre', nombre_de_persona(t.otro),
    'mia', case when t.v_id is not null then jsonb_build_object('id', t.v_id, 'valor', t.valor, 'motivos', to_jsonb(t.motivos), 'texto', t.texto, 'visible', t.visible_at <= now() and t.oculta_at is null) end
  )), '{}'::jsonb) from todo t
$$;

revoke all on function public.valoraciones_estado(uuid[]) from public, anon;

grant execute on function public.valoraciones_estado(uuid[]) to authenticated;

-- A donde lleva un aviso de valoraciones: la pagina de quien las recibe, con la hoja abierta.
create or replace function public.valoraciones_enlace(p_user uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select case when p.tipo = 'tienda' then '/tiendas/' else '/usuario/' end || p.username || '?opiniones=1' from user_profiles p where p.id = p_user
$$;

revoke all on function public.valoraciones_enlace(uuid) from public, anon, authenticated;

-- Poner o cambiar una valoracion. Una compra a una tienda o un trato entre
-- personas: uno de los dos identificadores.
create or replace function public.valorar(p_oferta uuid default null, p_trato uuid default null, p_valor text default null, p_motivos text[] default '{}', p_texto text default null, p_privado text default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
  v_c trade_confirmations%rowtype;
  v_mia valoraciones%rowtype;
  v_suya valoraciones%rowtype;
  v_para uuid;
  v_buenos text[] := array['rapido', 'protegida', 'como_decia', 'trato', 'puntual'];
  v_malos text[] := array['tardo', 'mal_protegida', 'no_era', 'faltaba', 'no_llego', 'no_vino', 'mal_trato'];
  v_motivos text[];
  v_texto text := nullif(left(btrim(coalesce(p_texto, '')), 300), '');
  v_nueva boolean;
begin
  if v_uid is null then
    raise exception 'Hace falta entrar.' using errcode = '42501';
  end if;
  if p_valor is null or p_valor not in ('bien', 'problema') or num_nonnulls(p_oferta, p_trato) <> 1 then
    raise exception 'Elige si fue bien o si algo falló.' using errcode = '22023';
  end if;
  -- Solo motivos que existen y que pegan con lo que se ha elegido, sin repetir.
  select coalesce(array_agg(distinct m), '{}') into v_motivos from unnest(coalesce(p_motivos, '{}')) m
   where m = any (case when p_valor = 'bien' then v_buenos else v_malos end);

  if p_oferta is not null then
    select * into v_o from tienda_ofertas where id = p_oferta and comprador_id = v_uid for update;
    if not found then
      raise exception 'Esa compra no es tuya.' using errcode = '42501';
    end if;
    if v_o.estado <> 'hecha' or (v_o.recibida_at is null and v_o.no_llega_at is null) then
      raise exception 'Podrás valorarla cuando confirmes que te ha llegado.' using errcode = '22023';
    end if;
    v_para := v_o.tienda_id;
    select * into v_mia from valoraciones where oferta_id = p_oferta and de = v_uid;
    if v_mia.id is not null and (v_mia.oculta_at is not null or v_mia.created_at < now() - interval '30 days') then
      raise exception 'Esa opinión ya no se puede cambiar.' using errcode = '22023';
    end if;
  else
    select * into v_c from trade_confirmations where id = p_trato and v_uid in (user_a, user_b) for update;
    if not found then
      raise exception 'Ese trato no es tuyo.' using errcode = '42501';
    end if;
    if v_c.hecho_a_at is null or v_c.hecho_b_at is null then
      raise exception 'Primero tenéis que marcarlo los dos como hecho.' using errcode = '22023';
    end if;
    v_para := case when v_uid = v_c.user_a then v_c.user_b else v_c.user_a end;
    select * into v_mia from valoraciones where confirmacion_id = p_trato and de = v_uid;
    select * into v_suya from valoraciones where confirmacion_id = p_trato and de = v_para;
    -- Lo del otro ya se ve: contestarle con una valoración es lo que se quiere evitar.
    if v_suya.id is not null and not v_suya.antigua and v_suya.visible_at <= now() then
      raise exception 'Ya no se puede: lo que ha dicho la otra persona ya se ve.' using errcode = '22023';
    end if;
    if v_mia.id is not null and not v_mia.antigua and v_mia.visible_at <= now() then
      raise exception 'Esa valoración ya no se puede cambiar.' using errcode = '22023';
    end if;
  end if;

  v_nueva := v_mia.id is null;
  if v_nueva then
    insert into valoraciones (de, para, oferta_id, confirmacion_id, valor, motivos, texto, texto_privado, visible_at)
    values (v_uid, v_para, p_oferta, p_trato, p_valor, v_motivos, v_texto, left(p_privado, 500),
            -- La primera de un trato espera a la otra, y como mucho 14 dias.
            case when p_trato is null or v_suya.id is not null then now() else now() + interval '14 days' end)
    returning * into v_mia;
  else
    update valoraciones set valor = p_valor, motivos = v_motivos, texto = v_texto, texto_privado = left(p_privado, 500), updated_at = now()
     where id = v_mia.id returning * into v_mia;
  end if;

  if p_oferta is not null then
    if v_nueva then
      update valoraciones set avisada_at = now() where id = v_mia.id;
      insert into user_notifications (recipient_id, type, title, body, link)
      values (v_para, 'valoracion',
        nombre_de_persona(v_uid) || case when p_valor = 'bien' then ' ha valorado su compra: todo bien' else ' ha valorado su compra: algo falló' end,
        coalesce(v_texto, 'Mira lo que dice. Puedes contestarle.'), valoraciones_enlace(v_para));
    end if;
  elsif v_suya.id is not null and v_nueva then
    -- Ya estan las dos: se ven a la vez y se avisa a quien estaba esperando.
    update valoraciones set visible_at = least(visible_at, now()), avisada_at = coalesce(avisada_at, now()) where confirmacion_id = p_trato;
    update trade_confirmations set
      valoracion_a = case when v_uid = user_a then p_valor else v_suya.valor end,
      valoracion_b = case when v_uid = user_b then p_valor else v_suya.valor end
     where id = p_trato;
    if not hay_bloqueo(v_uid, v_para) then
      insert into user_notifications (recipient_id, type, title, body, link)
      values (v_para, 'valoracion', nombre_de_persona(v_uid) || ' también ha valorado vuestro trato', 'Ya puedes ver lo que ha dicho de ti.', valoraciones_enlace(v_para));
    end if;
  end if;
  return valoraciones_estado(array[coalesce(p_oferta, p_trato)]) -> (coalesce(p_oferta, p_trato))::text;
end;
$$;

revoke all on function public.valorar(uuid, uuid, text, text[], text, text) from public, anon;

grant execute on function public.valorar(uuid, uuid, text, text[], text, text) to authenticated;

-- La de siempre, para las apps que aun no se han actualizado: hace lo mismo,
-- sin motivos. Su nota se guarda aparte, porque alli ponia que solo la veia el
-- equipo. Si ya no toca, no dice nada: esa pantalla no sabria explicarlo.
create or replace function public.cambio_valorar(p_id uuid, p_valor text, p_nota text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if exists (
    select 1 from valoraciones v where v.confirmacion_id = p_id and not v.antigua and v.visible_at <= now()
       and auth.uid() in (v.de, v.para)
  ) then
    return;
  end if;
  perform public.valorar(p_trato => p_id, p_valor => p_valor, p_privado => p_nota);
end
$$;

revoke all on function public.cambio_valorar(uuid, text, text) from public, anon;

grant execute on function public.cambio_valorar(uuid, text, text) to authenticated;

-- Que fue un trato para una persona: cambio, venta o compra.
create or replace function public.tipo_de_trato(p_trato uuid, p_user uuid)
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select case
      when bool_or(i.quien = p_user) and bool_or(i.quien <> p_user) then 'cambio'
      when bool_or(i.quien = p_user) then 'venta'
      when bool_or(i.quien <> p_user) then 'compra'
    end
    from public.trade_offers o
    join public.trade_offer_items i on i.oferta = o.id
   where o.confirmacion = p_trato
$$;

revoke all on function public.tipo_de_trato(uuid, uuid) from public, anon, authenticated;

-- La reputacion cuenta solo lo que ya se ve.
create or replace function public.reputacion_de(p_user uuid)
returns table(hechos bigint, bien bigint, problemas bigint, cambios bigint, ventas bigint, compras bigint, primero timestamp with time zone, ultimo timestamp with time zone)
language sql
stable
security definer
set search_path to 'public'
as $$
  with mias as (
    select c.id, greatest(c.hecho_a_at, c.hecho_b_at) as cuando,
      -- Lo que dijo EL OTRO de este trato, si ya se ve.
      (select v.valor from public.valoraciones v
        where v.confirmacion_id = c.id and v.para = p_user and v.visible_at <= now() and v.oculta_at is null limit 1) as suya
    from public.trade_confirmations c
    where p_user in (c.user_a, c.user_b)
      and c.hecho_a_at is not null
      and c.hecho_b_at is not null
  ),
  con_tipo as (
    select m.cuando, m.suya, public.tipo_de_trato(m.id, p_user) as tipo from mias m
  )
  select
    count(*),
    count(*) filter (where suya = 'bien'),
    count(*) filter (where suya = 'problema'),
    count(*) filter (where coalesce(tipo, 'cambio') = 'cambio'),
    count(*) filter (where tipo = 'venta'),
    count(*) filter (where tipo = 'compra'),
    min(cuando),
    max(cuando)
  from con_tipo
$$;

create or replace function public.cambios_de(p_user uuid)
returns table(hechos bigint, bien bigint)
language sql
stable
security definer
set search_path to 'public'
as $$
  select r.hechos, r.bien from public.reputacion_de(p_user) r
$$;

-- Lo que le han dicho a una tienda o a una persona. A una tienda, con el
-- nombre de quien opina; a una persona, solo que tipo de trato fue.
create or replace function public.valoraciones_de(p_user uuid, p_desde int default 0, p_cuantas int default 20)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  with quien as (
    select p.id, p.tipo = 'tienda' as tienda from user_profiles p
    where p.id = p_user and p.borrado_at is null and (p.tipo is distinct from 'tienda' or tienda_publica(p.id))
  ),
  suyas as (
    select v.* from valoraciones v join quien q on q.id = v.para
    where v.visible_at <= now() and v.oculta_at is null
      and case when q.tienda then v.oferta_id is not null else v.confirmacion_id is not null end
  ),
  pagina as (
    -- Primero lo escrito: una lista de caritas sin nada que leer no ayuda.
    select s.* from suyas s order by (s.texto is not null) desc, s.created_at desc, s.id
    offset greatest(coalesce(p_desde, 0), 0) limit least(greatest(coalesce(p_cuantas, 20), 1), 50)
  )
  select case when not exists (select 1 from quien) then null else jsonb_build_object(
    'tienda', (select tienda from quien),
    'total', (select count(*) from suyas),
    'bien', (select count(*) from suyas where valor = 'bien'),
    'motivos', (select coalesce(jsonb_object_agg(x.m, x.n), '{}'::jsonb) from (select m, count(*) as n from suyas, unnest(motivos) m group by m) x),
    'lista', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'valor', s.valor, 'motivos', to_jsonb(s.motivos), 'texto', s.texto, 'cuando', s.created_at,
        'respuesta', s.respuesta, 'respuesta_at', s.respuesta_at,
        'mia', coalesce(s.de = auth.uid(), false),
        'puedo_contestar', coalesce(s.para = auth.uid(), false) and s.respuesta is null,
        'tipo', case when s.confirmacion_id is not null then coalesce(tipo_de_trato(s.confirmacion_id, p_user), 'cambio') end,
        'quien', case when s.oferta_id is not null then (select jsonb_build_object('id', p.id, 'username', p.username, 'nombre', coalesce(nullif(p.display_name, ''), p.username), 'avatar_url', p.avatar_url) from user_profiles p where p.id = s.de) end
      ) order by (s.texto is not null) desc, s.created_at desc, s.id), '[]'::jsonb) from pagina s)
  ) end
$$;

revoke all on function public.valoraciones_de(uuid, int, int) from public;

grant execute on function public.valoraciones_de(uuid, int, int) to anon, authenticated;

-- Solo las cifras de varias tiendas, para la lista.
create or replace function public.valoraciones_notas(p_ids uuid[])
returns table(id uuid, total bigint, bien bigint)
language sql
stable
security definer
set search_path to 'public'
as $$
  select v.para, count(*), count(*) filter (where v.valor = 'bien')
    from valoraciones v
   where v.para = any (p_ids[1:300]) and v.oferta_id is not null and v.visible_at <= now() and v.oculta_at is null and tienda_publica(v.para)
   group by v.para
$$;

revoke all on function public.valoraciones_notas(uuid[]) from public;

grant execute on function public.valoraciones_notas(uuid[]) to anon, authenticated;

-- Contestar, una vez. La respuesta se ve debajo.
create or replace function public.valoracion_responder(p_id uuid, p_texto text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_texto text := nullif(left(btrim(coalesce(p_texto, '')), 300), '');
  v_v valoraciones%rowtype;
begin
  if v_texto is null then
    raise exception 'Escribe tu respuesta.' using errcode = '22023';
  end if;
  select * into v_v from valoraciones where id = p_id and para = auth.uid() and visible_at <= now() and oculta_at is null for update;
  if not found then
    raise exception 'Esa opinión no es para ti.' using errcode = '42501';
  end if;
  if v_v.respuesta is not null then
    raise exception 'Ya le habías contestado.' using errcode = '22023';
  end if;
  update valoraciones set respuesta = v_texto, respuesta_at = now() where id = p_id;
  if not hay_bloqueo(v_v.de, v_v.para) then
    insert into user_notifications (recipient_id, type, title, body, link)
    values (v_v.de, 'valoracion', nombre_de_persona(v_v.para) || ' ha contestado a tu opinión', v_texto, valoraciones_enlace(v_v.para));
  end if;
end;
$$;

revoke all on function public.valoracion_responder(uuid, text) from public, anon;

grant execute on function public.valoracion_responder(uuid, text) to authenticated;

-- El equipo quita una opinion (o la devuelve) y se le dice a quien la escribio.
create or replace function public.valoracion_ocultar(p_id uuid, p_ocultar boolean default true)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_v valoraciones%rowtype;
begin
  if not is_admin() then
    raise exception 'Solo el equipo.' using errcode = '42501';
  end if;
  select * into v_v from valoraciones where id = p_id for update;
  if not found then
    raise exception 'Esa opinión ya no está.' using errcode = '22023';
  end if;
  update valoraciones set oculta_at = case when p_ocultar then coalesce(oculta_at, now()) end where id = p_id;
  update content_reports set status = 'reviewed' where content_type = 'valoracion' and content_id = p_id and status = 'pending';
  if p_ocultar and v_v.oculta_at is null then
    insert into user_notifications (recipient_id, type, title, body, link)
    values (v_v.de, 'valoracion', 'Hemos quitado tu opinión sobre ' || nombre_de_persona(v_v.para),
      'La hemos revisado y no cumple las normas. Si crees que es un error, escríbenos a info@pokedoc.es.', '/terminos.html');
  end if;
end;
$$;

revoke all on function public.valoracion_ocultar(uuid, boolean) from public, anon;

grant execute on function public.valoracion_ocultar(uuid, boolean) to authenticated;

-- A los 14 dias de mandarla sin confirmar: se le dice a la tienda y ya se
-- puede valorar. Si luego llega, se confirma igual.
create or replace function public.tienda_oferta_no_llega(p_oferta uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_o tienda_ofertas%rowtype;
begin
  select * into v_o from tienda_ofertas where id = p_oferta and comprador_id = v_uid for update;
  if v_uid is null or not found then
    raise exception 'Esa compra no es tuya.' using errcode = '42501';
  end if;
  if v_o.estado <> 'hecha' or v_o.recibida_at is not null then
    raise exception 'Esa compra no está pendiente de llegar.' using errcode = '22023';
  end if;
  if tienda_oferta_mandada_at(v_o.pasos, v_o.updated_at) > now() - interval '14 days' then
    raise exception 'Espera a que pasen 14 días desde que la mandó.' using errcode = '22023';
  end if;
  if v_o.no_llega_at is null then
    update tienda_ofertas set no_llega_at = now() where id = v_o.id returning * into v_o;
    perform public.tienda_oferta_avisar(v_o.id, v_uid, v_o.tienda_id, 'oferta_no_llega', 'Una compra no ha llegado',
      case when v_o.envio = 'correo' then 'Han pasado más de 14 días y no me ha llegado. ¿Puedes mirarlo?' else 'Han pasado más de 14 días y todavía no la tengo. ¿Puedes mirarlo?' end);
  end if;
  return jsonb_build_object('id', v_o.id, 'no_llega_at', v_o.no_llega_at);
end;
$$;

revoke all on function public.tienda_oferta_no_llega(uuid) from public, anon;

grant execute on function public.tienda_oferta_no_llega(uuid) to authenticated;

-- La pasada de cada hora: el recordatorio (uno, a los tres dias) y avisar de
-- lo que se destapa a los 14 dias porque la otra persona no ha valorado.
create or replace function public.valoraciones_al_dia()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  r record;
  n integer := 0;
begin
  -- De 10 a 21 de Madrid: un aviso de madrugada no lo lee nadie.
  if extract(hour from (now() at time zone 'Europe/Madrid')) not between 10 and 21 then return 0; end if;
  for r in
    select o.id, o.comprador_id, o.tienda_id from tienda_ofertas o
     where o.recibida_at < now() - interval '3 days' and o.valorar_recordado_at is null
       and not exists (select 1 from valoraciones v where v.oferta_id = o.id)
     order by o.recibida_at limit 200 for update skip locked
  loop
    update tienda_ofertas set valorar_recordado_at = now() where id = r.id;
    insert into user_notifications (recipient_id, type, title, body, link)
    values (r.comprador_id, 'valorar', '¿Qué tal tu compra en ' || nombre_de_persona(r.tienda_id) || '?', 'Valórala en un momento: ayuda a quien venga detrás.',
      '/mensajes.html?c=' || cambio_conversacion(r.comprador_id, r.tienda_id));
    n := n + 1;
  end loop;
  for r in
    select c.id, x.yo, x.otro, exists (select 1 from valoraciones v where v.confirmacion_id = c.id) as el_otro_ya
      from trade_confirmations c, lateral (values (c.user_a, c.user_b), (c.user_b, c.user_a)) x(yo, otro)
     where greatest(c.hecho_a_at, c.hecho_b_at) < now() - interval '3 days' and c.hecho_a_at is not null and c.hecho_b_at is not null
       and c.valorar_recordado_at is null
     order by c.created_at, c.id limit 400
  loop
    update trade_confirmations set valorar_recordado_at = now() where id = r.id;
    -- Ni a quien ya ha valorado, ni a quien ya no puede porque lo del otro se ve.
    if exists (select 1 from valoraciones v where v.confirmacion_id = r.id and (v.de = r.yo or (v.visible_at <= now() and not v.antigua))) or hay_bloqueo(r.yo, r.otro) then continue; end if;
    insert into user_notifications (recipient_id, type, title, body, link)
    values (r.yo, 'valorar', '¿Qué tal tu trato con ' || nombre_de_persona(r.otro) || '?',
      case when r.el_otro_ya then 'Ya ha valorado. Cuando valores tú, veréis lo que habéis dicho.' else 'Valóralo en un momento: ayuda a quien venga detrás.' end,
      valoraciones_enlace(r.yo));
    n := n + 1;
  end loop;
  for r in
    select v.id, v.de, v.para from valoraciones v
     where v.avisada_at is null and v.visible_at <= now() and v.oculta_at is null
     order by v.visible_at limit 200 for update skip locked
  loop
    update valoraciones set avisada_at = now() where id = r.id;
    insert into user_notifications (recipient_id, type, title, body, link)
    values (r.para, 'valoracion', 'Tienes una valoración nueva', 'Ya puedes ver qué tal fue uno de tus tratos.', valoraciones_enlace(r.para));
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.valoraciones_al_dia() from public, anon, authenticated;

grant execute on function public.valoraciones_al_dia() to service_role;

-- Quien borra su cuenta se lleva lo que escribio; la carita se queda, sin nombre.
create or replace function public.valoraciones_sin_su_autor()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.borrado_at is not null and old.borrado_at is null then
    update valoraciones set texto = null, texto_privado = null where de = new.id;
    update valoraciones set respuesta = null, respuesta_at = null where para = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.valoraciones_sin_su_autor() from public, anon, authenticated;

drop trigger if exists trg_valoraciones_sin_su_autor on public.user_profiles;

create trigger trg_valoraciones_sin_su_autor after update of borrado_at on public.user_profiles for each row execute function public.valoraciones_sin_su_autor();

-- Reportar una valoracion, y a una persona (que no estaba en la lista).
alter table public.content_reports drop constraint if exists content_reports_content_type_check;

alter table public.content_reports add constraint content_reports_content_type_check
  check (content_type in ('guide', 'profile_comment', 'guide_comment', 'profile_review', 'private_message', 'forum_post', 'trade_offer', 'user', 'valoracion')) not valid;

notify pgrst, 'reload schema';

-- Tienen que salir tres true.
select to_regclass('public.valoraciones') is not null as tabla,
  to_regprocedure('public.valorar(uuid, uuid, text, text[], text, text)') is not null as valorar,
  (select count(*) from public.trade_confirmations where valoracion_a is not null) + (select count(*) from public.trade_confirmations where valoracion_b is not null) <= (select count(*) from public.valoraciones where confirmacion_id is not null) as las_de_antes;
