-- Tanda 1704: los avisos salen al momento, y se puede mirar por qué no. Se puede ejecutar dos veces.
-- El timbre (1310) miraba una vez por minuto, así que un mensaje esperaba hasta un minuto antes de salir. Ahora la base
-- toca el timbre en cuanto se guarda. La pasada de cada minuto se queda, para lo que se escape.

-- 1. Tocar ya. Nunca lanza: si algo falla aquí, el mensaje o el aviso se guardan igual.
create or replace function public.timbre_ya(p_que text)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_secreto text;
  v_esperando boolean := false;
begin
  if p_que not in ('torneos', 'correos', 'push') then
    return;
  end if;
  select decrypted_secret into v_secreto from vault.decrypted_secrets where name = 'timbre_secreto' limit 1;
  if v_secreto is null or v_secreto = '' then
    return;
  end if;
  -- Si ya hay una llamada igual sin salir, esa recoge también lo de ahora.
  begin
    execute 'select exists (select 1 from net.http_request_queue where url like $1)' into v_esperando using '%timbre?que=' || p_que;
  exception when others then
    v_esperando := false;
  end;
  if v_esperando then
    return;
  end if;
  perform net.http_post(
    url := 'https://pokedoc.es/.netlify/functions/timbre?que=' || p_que,
    headers := jsonb_build_object('x-timbre', v_secreto, 'content-type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  );
exception when others then
  raise warning 'timbre_ya: %', sqlerrm;
end $$;
revoke all on function public.timbre_ya(text) from public, anon, authenticated;

-- 2. Al guardar. Por sentencia y no por fila: avisar a mil personas a la vez es una sola llamada.
create or replace function public.timbre_ya_push()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  -- Un mensaje a quien no tiene iPhone no apunta ninguna fila, pero la sentencia dispara igual.
  if tg_table_name = 'iphone_cola' and not exists (select 1 from public.iphone_cola) then
    return null;
  end if;
  perform public.timbre_ya('push');
  return null;
end $$;
revoke all on function public.timbre_ya_push() from public, anon, authenticated;

drop trigger if exists iphone_cola_timbre on public.iphone_cola;
create trigger iphone_cola_timbre after insert on public.iphone_cola
  for each statement execute function public.timbre_ya_push();
drop trigger if exists user_notifications_timbre on public.user_notifications;
create trigger user_notifications_timbre after insert on public.user_notifications
  for each statement execute function public.timbre_ya_push();

-- 3. La revisión: cada paso, si va y qué hacer si no. Solo desde el SQL Editor. No enseña la clave.
create or replace function public.timbre_revision()
returns table (paso text, va text, detalle text)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_n int;
  v_t text;
  v_f timestamptz;
  v_bien boolean;
begin
  paso := '1. La clave en Supabase';
  begin
    select count(*), max(length(decrypted_secret)), bool_or(decrypted_secret <> btrim(decrypted_secret, E' \n\r\t'))
      into v_n, v_t, v_bien from vault.decrypted_secrets where name = 'timbre_secreto';
    va := case when v_n = 1 and not v_bien then 'SI' else 'NO' end;
    detalle := case when v_n = 0 then 'No hay ninguna que se llame timbre_secreto.'
                    when v_n > 1 then 'Hay ' || v_n || ' con el mismo nombre: deja una.'
                    when v_bien then 'Lleva un espacio o un salto de línea al principio o al final.'
                    else 'Está, y tiene ' || v_t || ' letras.' end;
  exception when others then
    va := 'NO'; detalle := sqlerrm;
  end;
  return next;

  paso := '2. El reloj de cada minuto';
  begin
    execute 'select count(*) from cron.job where jobname = $1 and active' into v_n using 'pokedoc-timbre';
    execute 'select max(start_time) from cron.job_run_details d join cron.job j using (jobid) where j.jobname = $1' into v_f using 'pokedoc-timbre';
    va := case when v_n = 1 and v_f > now() - interval '3 minutes' then 'SI' else 'NO' end;
    detalle := case when v_n = 0 then 'No está programado.' when v_f is null then 'Está programado pero aún no ha corrido: espera un minuto y vuelve a mirar.'
                    else 'Última vez hace ' || greatest(0, extract(epoch from now() - v_f))::int || ' segundos.' end;
  exception when others then
    va := 'NO'; detalle := 'Falta pg_cron: ' || sqlerrm;
  end;
  return next;

  paso := '3. Lo que contesta la web';
  begin
    execute 'select count(*) from net._http_response where created > now() - interval ''1 hour''' into v_n;
    execute 'select coalesce(status_code::text, ''sin respuesta'') || '' '' || coalesce(left(error_msg, 120), left(content, 120), ''''), created, status_code = 200
      from net._http_response order by created desc limit 1' into v_t, v_f, v_bien;
    va := case when v_bien then 'SI' else 'NO' end;
    detalle := case when v_f is null then 'Todavía no se ha llamado: espera unos segundos y vuelve a mirar.'
                    when v_t like '401%' then 'La web no reconoce la clave: no es la misma que TIMBRE_SECRETO en Netlify.'
                    else 'Última respuesta hace ' || greatest(0, extract(epoch from now() - v_f))::int || ' segundos (' || v_n || ' en la última hora): ' || v_t end;
  exception when others then
    va := 'NO'; detalle := 'Falta pg_net: ' || sqlerrm;
  end;
  return next;

  paso := '4. Los iPhone apuntados';
  select count(*) into v_n from public.iphone_avisos;
  va := case when v_n > 0 then 'SI' else 'NO' end;
  detalle := v_n || case when v_n = 1 then ' móvil.' else ' móviles.' end;
  return next;

  paso := '5. Lo que dijo Apple';
  select valor -> 'ultimoError' ->> 'motivo', updated_at into v_t, v_f from public.scrydex_estado where clave = 'avisos_iphone';
  va := case when v_f is not null and v_t is null then 'SI' else 'NO' end;
  detalle := case when v_f is null then 'Aún no se le ha mandado nada.' else coalesce('Falló: ' || v_t, 'Último envío bien') || ', hace ' || greatest(0, extract(epoch from now() - v_f) / 60)::int || ' minutos.' end;
  return next;

  paso := '6. Avisos sin salir';
  select (select count(*) from public.iphone_cola) + (select count(*) from public.user_notifications where pushed_at is null and created_at > now() - interval '24 hours') into v_n;
  va := case when v_n < 20 then 'SI' else 'NO' end;
  detalle := v_n || ' esperando.';
  return next;
end $$;
revoke all on function public.timbre_revision() from public, anon, authenticated;

-- 4. Una llamada de prueba, para que el paso 3 tenga algo que enseñar.
select public.timbre_ya('push');
