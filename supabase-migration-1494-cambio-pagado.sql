-- ═══════════════════════════════════════════════════════════════════
-- EL PAGO DE UN TRATO: YA TE HE PAGADO (tanda 1494)
--
-- PINGU, comprando por correo: a quien vende le sale la direccion, Ya lo
-- he enviado y Dinero recibido; a mi solo Cartas recibidas, no me sale el
-- boton de he pagado, ni a donde puedo pagar.
--
-- Dos cosas:
--   1. Quien paga dice que ya ha pagado (cambio_pagado), como quien manda
--      cartas dice que ya las ha enviado (1103): su columna y un aviso al
--      otro en la conversacion. PokeDoc no cobra ni lo comprueba: confirma
--      el que recibe el dinero, con Dinero recibido, como siempre.
--   2. Un trato por correo que se acepto sin Bizum ni PayPal (sin elegir,
--      En mano u Otro) dejaba al comprador sin saber a donde pagar. Ahora
--      quien cobra puede elegir Bizum o PayPal ya aceptado y poner su dato:
--      cambio_cobro_poner con p_como. Como cambia su firma, la de dos
--      argumentos se quita antes (si no, PostgREST no sabria cual llamar).
--
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

alter table public.trade_offers add column if not exists pagado_de_at timestamptz;
alter table public.trade_offers add column if not exists pagado_para_at timestamptz;

create or replace function public.cambio_pagado(p_oferta uuid)
returns public.trade_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  o public.trade_offers;
  v_otro uuid;
  v_da_de boolean;
  v_da_para boolean;
  v_paga_envio uuid;
  v_paga numeric := 0;
begin
  select * into o from public.trade_offers where id = p_oferta for update;
  if o.id is null or yo is null or yo not in (o.de, o.para) then raise exception 'Esa propuesta no es tuya.'; end if;
  if o.estado <> 'aceptada' then raise exception 'Ese trato no está aceptado.'; end if;
  if o.envio is distinct from 'correo' or o.envio_tipo = 'mano' then raise exception 'Ese trato no va por correo: el pago es en mano.'; end if;
  v_da_de := exists (select 1 from public.trade_offer_items i where i.oferta = o.id and i.quien = o.de);
  v_da_para := exists (select 1 from public.trade_offer_items i where i.oferta = o.id and i.quien = o.para);
  -- El envio lo paga quien recibe cartas sin dar ninguna (una venta).
  v_paga_envio := case when v_da_de and not v_da_para then o.para when v_da_para and not v_da_de then o.de end;
  if coalesce(o.dinero, 0) > 0 and ((o.dinero_paga = 'de' and yo = o.de) or (o.dinero_paga = 'para' and yo = o.para)) then
    v_paga := v_paga + o.dinero;
  end if;
  if coalesce(o.envio_precio, 0) > 0 and v_paga_envio = yo then
    v_paga := v_paga + o.envio_precio;
  end if;
  if v_paga <= 0 then raise exception 'En ese trato no pagas tú.'; end if;
  v_otro := case when yo = o.de then o.para else o.de end;
  if yo = o.de then
    update public.trade_offers set pagado_de_at = coalesce(pagado_de_at, now()), updated_at = now() where id = o.id returning * into o;
  else
    update public.trade_offers set pagado_para_at = coalesce(pagado_para_at, now()), updated_at = now() where id = o.id returning * into o;
  end if;
  perform public.cambio_avisar(o.id, yo, v_otro, 'cambio_pagado', 'Te ha pagado',
    'Ya te he pagado ' || replace(to_char(v_paga, 'FM999990.00'), '.', ',') || ' €' ||
    case o.dinero_como when 'bizum' then ' por Bizum' when 'paypal' then ' por PayPal' else '' end || '. Cuando te llegue, confírmalo.');
  return o;
end
$$;

revoke all on function public.cambio_pagado(uuid) from public, anon;
grant execute on function public.cambio_pagado(uuid) to authenticated;

drop function if exists public.cambio_cobro_poner(uuid, text);

create or replace function public.cambio_cobro_poner(p_oferta uuid, p_dato text, p_como text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  o public.trade_offers;
  v_otro uuid;
  v_dato text := btrim(coalesce(p_dato, ''));
  v_como text;
begin
  select * into o from public.trade_offers where id = p_oferta for update;
  if o.id is null or yo is null or yo not in (o.de, o.para) then raise exception 'Esa propuesta no es tuya.'; end if;
  if o.estado not in ('enviada', 'aceptada') then raise exception 'Ese trato ya no está en marcha.'; end if;
  if coalesce(o.dinero_como, '') in ('bizum', 'paypal') then
    v_como := o.dinero_como;
  elsif o.estado = 'aceptada' and p_como in ('bizum', 'paypal') and o.envio = 'correo' and o.envio_tipo is distinct from 'mano' then
    -- Aceptado por correo sin Bizum ni PayPal: quien cobra lo elige ahora.
    v_como := p_como;
  else
    raise exception 'Ese trato no se paga por Bizum ni por PayPal.';
  end if;
  if public.cambio_quien_cobra(o.id) is distinct from yo then raise exception 'En ese trato no cobras tú.'; end if;
  if v_como = 'bizum' then
    v_dato := regexp_replace(v_dato, '[^0-9+]', '', 'g');
    if v_dato !~ '^\+?[0-9]{9,15}$' then raise exception 'Ese no parece un número de teléfono para Bizum.'; end if;
  elsif char_length(v_dato) < 3 or char_length(v_dato) > 120 or v_dato !~ '^(@?[A-Za-z0-9._-]+|[^@ ]+@[^@ ]+\.[^@ ]+|(https?://)?(www\.)?paypal\.me/[A-Za-z0-9._-]+)$' then
    raise exception 'Pon el email o el usuario de PayPal.';
  end if;
  if v_como is distinct from o.dinero_como then
    update public.trade_offers set dinero_como = v_como, updated_at = now() where id = o.id;
  end if;
  v_otro := case when yo = o.de then o.para else o.de end;
  insert into public.trade_offer_cobros (oferta, quien, como, dato)
  values (o.id, yo, v_como, v_dato)
  on conflict (oferta, quien) do update set como = excluded.como, dato = excluded.dato, created_at = now();
  if o.estado = 'aceptada' then
    perform public.cambio_avisar(o.id, yo, v_otro, 'cambio_cobro', 'Ya tienes cómo pagarle',
      case v_como when 'bizum' then 'Ya tienes mi Bizum para pagarme.' else 'Ya tienes mi PayPal para pagarme.' end);
  end if;
end
$$;

revoke all on function public.cambio_cobro_poner(uuid, text, text) from public, anon;
grant execute on function public.cambio_cobro_poner(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
