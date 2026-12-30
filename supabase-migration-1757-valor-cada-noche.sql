-- Tanda 1757 — El valor de cada colección, guardado por la propia base.
--
-- Desde el 3 de diciembre no se guardaba el de nadie. Lo pedía una función de Netlify por la
-- API, que corta lo que tarda más de unos segundos; hecho aquí dentro, el mismo cálculo acaba.
-- Ahora lo lanza pg_cron, apunta cómo ha ido (se ve en /admin) y no calcula gradeos donde no hay.
-- Se puede ejecutar dos veces.

-- 1. El mismo valor de siempre, sin abrir los precios de gradeadas de una copia sin gradear.
create or replace function public.valor_de_copia(c public.user_collection, pr public.tcg_card_prices) returns numeric
    language sql stable
    as $$
  select case
    when (c).gradeo is not null and coalesce((c).valor_manual, 0) = 0
     and public.valor_gradeado((c).gradeo, (pr).cm_gradeadas, (pr).ebay_gradeadas) is not null
    then public.valor_gradeado((c).gradeo, (pr).cm_gradeadas, (pr).ebay_gradeadas) * greatest(coalesce((c).cantidad, 1), 0)
    else public.valor_de_linea(
      (c).valor_manual, (c).cantidad, (c).variante, (c).idioma,
      (pr).cm_low_es, (pr).cm_low_en, (pr).cm_low_de, (pr).cm_low_fr, (pr).cm_low_it, (pr).cm_low_ja,
      (pr).cm_trend, (pr).cm_avg30, (pr).cm_low,
      (pr).cm_trend_holo, (pr).cm_avg30_holo, (pr).cm_low_holo,
      (pr).tp_market_eur,
      (pr).tp_normal_market, (pr).tp_normal_low, (pr).tp_holo_market, (pr).tp_holo_low,
      (pr).tp_reverse_market, (pr).tp_reverse_low, (pr).tp_primera_market, (pr).tp_primera_low)
  end
$$;

create or replace function public.sin_precio(c public.user_collection, pr public.tcg_card_prices) returns boolean
    language sql stable
    as $$
  select coalesce((c).valor_manual, 0) = 0
     and ((c).gradeo is null or public.valor_gradeado((c).gradeo, (pr).cm_gradeadas, (pr).ebay_gradeadas) is null)
     and coalesce((pr).cm_low_es, (pr).cm_low_en, (pr).cm_low_de, (pr).cm_low_fr, (pr).cm_low_it, (pr).cm_low_ja, 0) = 0
     and coalesce((pr).cm_trend, (pr).cm_avg30, (pr).cm_low, 0) = 0
     and coalesce((pr).tp_market_eur, 0) = 0
     and coalesce((pr).tp_normal_market, (pr).tp_normal_low, (pr).tp_holo_market, (pr).tp_holo_low, (pr).tp_reverse_market, (pr).tp_reverse_low, (pr).tp_primera_market, (pr).tp_primera_low, 0) = 0
$$;

-- 2. Guardar el de hoy y apuntar cómo ha ido: callada, estuvo un mes sin que nadie lo viera.
create or replace function public.valor_coleccion_guardar() returns integer
    language plpgsql security definer
    set search_path to 'public'
    as $$
declare
  v_n integer;
  v_de timestamptz := clock_timestamp();
  v_error text;
begin
  begin
    v_n := public.coleccion_foto_diaria();
    if v_n = 0 then v_error := 'no ha guardado ninguna colección'; end if;
  exception when others or query_canceled then
    v_error := sqlerrm;
  end;
  insert into public.scrydex_estado as e (clave, valor, updated_at)
  values ('valor_coleccion',
          jsonb_build_object('colecciones', v_n, 'ms', round(extract(epoch from clock_timestamp() - v_de) * 1000))
          || case when v_error is null then '{}'::jsonb else jsonb_build_object('ultimoError', jsonb_build_object('fecha', now(), 'motivo', v_error)) end,
          now())
  on conflict (clave) do update set valor = excluded.valor, updated_at = excluded.updated_at;
  return v_n;
end $$;

revoke all on function public.valor_coleccion_guardar() from public, anon, authenticated;

-- 3. Cada noche, a las 4:21 (UTC). El mismo nombre sustituye a la tarea de antes.
do $$
begin
  perform cron.schedule('pokedoc-valor-coleccion', '21 4 * * *', 'select public.valor_coleccion_guardar()');
exception when undefined_function or invalid_schema_name then
  raise notice 'pg_cron no está activado: actívalo en Supabase, Database, Extensions, y vuelve a ejecutar esto.';
end $$;

-- 4. Y ahora mismo, para probarla.
select public.valor_coleccion_guardar();

-- Comprobación: tres true.
select exists (select 1 from public.user_collection_value where dia = current_date) as hoy_guardado,
       exists (select 1 from cron.job where jobname = 'pokedoc-valor-coleccion' and active) as cada_noche,
       (select not (valor ? 'ultimoError') from public.scrydex_estado where clave = 'valor_coleccion') as sin_fallos;
