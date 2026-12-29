-- Tanda 1738: las cartas que más gente tiene en «Quiero»
--
-- QUÉ AÑADE. Una función que cuenta cuántas personas quieren cada carta y
-- devuelve las primeras. La usa el buscador (web y apps) para enseñar algo
-- antes de escribir. No dice quién las quiere, solo cuántos.
--
-- QUÉ TOCA DE LO QUE HAY. Nada: ni tablas ni datos.
--
-- Se puede ejecutar dos veces. Al final sale una fila con `ok`.
-- La web y las apps funcionan antes y después: sin esto, ese trozo no sale.

create or replace function public.cartas_mas_buscadas(p_limite integer default 12)
returns table (card_id text, personas bigint)
    language sql stable security definer
    set search_path to 'public'
as $$
  select w.card_id, count(distinct w.user_id)
    from public.user_wants w
   group by w.card_id
  having count(distinct w.user_id) >= 2
   order by 2 desc, max(w.created_at) desc, 1
   limit least(greatest(coalesce(p_limite, 12), 1), 40);
$$;

revoke all on function public.cartas_mas_buscadas(integer) from public;
grant execute on function public.cartas_mas_buscadas(integer) to anon, authenticated;

select 'ok' as "1738", count(*) as cartas from public.cartas_mas_buscadas(12);
