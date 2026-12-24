-- Tanda 1677: lo que la app de las tiendas necesita y la web no tenia.
--   1. El cierre de caja: lo que deberia haber y lo que se ha contado, un dia
--      cada fila. Solo lo ve su tienda.
--   2. El recibo que se lleva quien compra (/recibo): con el codigo del tique,
--      que es al azar, se ve que tienda, que cartas y cuanto. Nunca lo que le
--      costo a la tienda, ni lo que gana, ni nada de quien compro.
-- Se puede ejecutar mas de una vez.

create table if not exists public.tienda_cajas (
  tienda_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dia date not null,
  esperado numeric(12,2) not null,
  contado numeric(12,2) not null,
  cerrada_el timestamptz not null default now(),
  primary key (tienda_id, dia),
  constraint tienda_cajas_dinero check (contado >= 0)
);
alter table public.tienda_cajas enable row level security;
revoke all on public.tienda_cajas from anon, authenticated;
grant select, insert, update on public.tienda_cajas to authenticated;
drop policy if exists tienda_cajas_suyas on public.tienda_cajas;
create policy tienda_cajas_suyas on public.tienda_cajas for all to authenticated
  using (tienda_id = (select auth.uid()))
  with check (tienda_id = (select auth.uid())
    and exists (select 1 from public.user_profiles p where p.id = (select auth.uid()) and p.tipo = 'tienda'));

create or replace function public.recibo_publico(p_ticket uuid) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'tienda', jsonb_build_object(
      'nombre', coalesce(nullif(u.display_name, ''), u.username, 'Tienda'),
      'username', case when coalesce(t.de_pruebas, false) or coalesce(u.is_banned, false) then null else u.username end,
      'avatar_url', u.avatar_url, 'ciudad', t.ciudad),
    'el', x.el, 'pago', x.pago, 'total', x.total, 'lineas', x.lineas)
  from (
    select v.tienda_id, min(v.vendida_el) as el, min(v.pago) as pago, sum(v.precio * v.unidades) as total,
      jsonb_agg(jsonb_build_object(
        'unidades', v.unidades, 'precio', v.precio, 'idioma', v.idioma, 'estado', v.estado, 'variante', v.variante, 'gradeo', v.gradeo,
        'carta', case when c.id is null then null else jsonb_build_object(
          'id', c.id, 'market', c.market, 'set_id', c.set_id, 'local_id', c.local_id, 'name', c.name, 'name_es', c.name_es, 'name_en', c.name_en,
          'image_path', c.image_path, 'image_tcggo', c.image_tcggo, 'image_scrydex', c.image_scrydex,
          'set', jsonb_build_object('name', s.name, 'name_en', s.name_en)) end,
        'producto', case when p.id is null then null else jsonb_build_object('name', p.name, 'image', p.image) end
      ) order by v.precio desc, v.id) as lineas
    from tienda_ventas v
    left join tcg_cards c on c.id = v.card_id and c.market = v.market
    left join tcg_sets s on s.id = c.set_id and s.market = c.market
    left join tcg_products p on p.id = v.product_id
    where v.ticket = p_ticket
    group by v.tienda_id
  ) x
  join user_profiles u on u.id = x.tienda_id
  left join tiendas t on t.user_id = x.tienda_id
  limit 1
$$;
revoke all on function public.recibo_publico(uuid) from public;
grant execute on function public.recibo_publico(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
