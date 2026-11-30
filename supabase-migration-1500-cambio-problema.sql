-- ═══════════════════════════════════════════════════════════════════
-- ALGO VA MAL (tanda 1500)
--
-- PINGU eligio lo recomendado de Tratos, mas mejoras. Si en un trato no
-- llega la carta, no es la que era, esta peor de lo dicho o no te pagan,
-- desde el menu del trato se avisa a moderacion (cambio_problema):
--   · entra en content_reports como trade_offer, con el motivo y una linea;
--   · al otro le llega en la conversacion que se ha avisado;
--   · un trato aceptado queda en revision (problema_at) y NO se puede cerrar
--     hasta que un admin lo mire (el disparador trg_cambio_congelado frena
--     el paso a hecha, venga de donde venga);
--   · el admin lo ve en Reportes y lo saca de revision con
--     cambio_problema_resolver.
-- Un trato hecho hace menos de 14 dias tambien se puede reportar (por si la
-- carta no era la que era), sin congelar nada.
--
-- Re-ejecutable.
-- ═══════════════════════════════════════════════════════════════════

alter table public.trade_offers add column if not exists problema_at timestamptz;
alter table public.trade_offers add column if not exists problema_de uuid;

alter table public.content_reports drop constraint if exists content_reports_content_type_check;
alter table public.content_reports add constraint content_reports_content_type_check
  check (content_type in ('guide', 'profile_comment', 'guide_comment', 'profile_review', 'private_message', 'forum_post', 'trade_offer')) not valid;

-- El admin ve los tratos reportados (y solo esos), como los mensajes.
drop policy if exists trade_offers_admin_reportados on public.trade_offers;
create policy trade_offers_admin_reportados on public.trade_offers
  for select using (
    public.is_admin() and exists (
      select 1 from public.content_reports r
       where r.content_type = 'trade_offer' and r.content_id = trade_offers.id
    )
  );

create or replace function public.cambio_problema(p_oferta uuid, p_motivo text, p_texto text default null)
returns public.trade_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  yo uuid := auth.uid();
  o public.trade_offers;
  v_otro uuid;
  v_texto text := nullif(btrim(coalesce(p_texto, '')), '');
  v_que text;
begin
  select * into o from public.trade_offers where id = p_oferta for update;
  if o.id is null or yo is null or yo not in (o.de, o.para) then raise exception 'Esa propuesta no es tuya.'; end if;
  if not (o.estado = 'aceptada' or (o.estado = 'hecha' and o.hecha_at > now() - interval '14 days')) then
    raise exception 'Solo se puede avisar de un trato en marcha o hecho hace menos de dos semanas.';
  end if;
  v_que := case p_motivo
    when 'no_llega' then 'no me ha llegado'
    when 'no_es' then 'no es la carta que era'
    when 'estado' then 'está peor de lo que se dijo'
    when 'no_paga' then 'no me ha pagado'
    when 'otro' then 'otra cosa'
  end;
  if v_que is null then raise exception 'Elige qué pasa.'; end if;
  if char_length(coalesce(v_texto, '')) > 500 then raise exception 'Cuéntalo en menos de 500 letras.'; end if;
  if o.estado = 'aceptada' and o.problema_at is not null then raise exception 'Ya está avisado: lo estamos mirando.'; end if;
  insert into public.content_reports (reporter_id, content_type, content_id, reason)
  values (yo, 'trade_offer', o.id, initcap(left(v_que, 1)) || substr(v_que, 2) || coalesce(': ' || v_texto, ''));
  if o.estado = 'aceptada' then
    update public.trade_offers set problema_at = now(), problema_de = yo where id = o.id returning * into o;
  end if;
  v_otro := case when yo = o.de then o.para else o.de end;
  perform public.cambio_avisar(o.id, yo, v_otro, 'cambio_problema', 'Hay un problema con el trato',
    'He avisado a PokeDoc de un problema con el trato: ' || v_que || '.' ||
    case when o.estado = 'aceptada' then ' Mientras lo miran, no se puede cerrar.' else '' end);
  return o;
end
$$;

revoke all on function public.cambio_problema(uuid, text, text) from public, anon;
grant execute on function public.cambio_problema(uuid, text, text) to authenticated;

create or replace function public.cambio_problema_resolver(p_oferta uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Solo moderación.'; end if;
  update public.trade_offers set problema_at = null, problema_de = null where id = p_oferta;
  update public.content_reports set status = 'reviewed'
   where content_type = 'trade_offer' and content_id = p_oferta and status = 'pending';
end
$$;

revoke all on function public.cambio_problema_resolver(uuid) from public, anon;
grant execute on function public.cambio_problema_resolver(uuid) to authenticated;

-- En revision, un trato no pasa a hecho, lo intente quien lo intente.
create or replace function public.cambio_congelado()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.problema_at is not null and new.estado = 'hecha' and old.estado is distinct from 'hecha' then
    raise exception 'Este trato está en revisión: lo estamos mirando y, mientras, no se puede cerrar.';
  end if;
  return new;
end
$$;

drop trigger if exists trg_cambio_congelado on public.trade_offers;
create trigger trg_cambio_congelado before update on public.trade_offers
  for each row execute function public.cambio_congelado();

notify pgrst, 'reload schema';
