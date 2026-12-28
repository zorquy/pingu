-- Tanda 1734: cerrar un tema del foro diciendo por qué
--
-- QUÉ AÑADE. Una columna, `cierre`, en los temas del foro: venta, spam, repetido
-- o resuelto. Se elige al cerrar y lo lee quien entra en el tema. Solo la cambia
-- el equipo, igual que cerrar y fijar, y al reabrir se borra sola.
--
-- QUÉ TOCA DE LO QUE HAY. Dos cosas: apunta el motivo al tema «Venta en wallapop»,
-- que ya está cerrado, y añade una línea a las normas fijadas del foro, debajo de
-- «Nada de spam».
--
-- Se puede ejecutar dos veces. Al final sale una fila con `ok`.
-- La web y las apps funcionan antes y después: sin esto se cierra igual, pero sin motivo.

alter table public.forum_threads add column if not exists cierre text;
alter table public.forum_threads drop constraint if exists forum_threads_cierre_valido;
alter table public.forum_threads add constraint forum_threads_cierre_valido check (cierre in ('venta', 'spam', 'repetido', 'resuelto'));

create or replace function public.forum_solo_staff_modera() returns trigger
    language plpgsql security definer
    set search_path to 'public', 'pg_catalog'
    as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    new.is_pinned := old.is_pinned;
    new.is_locked := old.is_locked;
    new.board_id := old.board_id;
    new.cierre := old.cierre;
    if coalesce(current_setting('pokedoc.contando_visita', true), '') <> '1' then
      new.view_count := old.view_count;
    end if;
  end if;
  if not new.is_locked then
    new.cierre := null;
  end if;
  return new;
end;
$$;

update public.forum_threads set cierre = 'venta'
where id = '75b00c3a-8532-443a-8e9e-818a5156b52f' and is_locked and cierre is null;

update public.forum_posts
set body_html = replace(body_html, '</li><li><strong>Una cuenta por persona.</strong>',
  '</li><li><strong>Ventas, en Cambios.</strong> No abras temas para vender ni pongas enlaces a Wallapop, Vinted o parecidos: pon tus cartas en Cambios, que ahí las ve quien las busca. Preguntar cuánto vale algo o si es falso, sin problema.</li><li><strong>Una cuenta por persona.</strong>')
where id = '5fbcde2c-8939-432a-a819-3b07d132b8d9' and body_html not like '%Ventas, en Cambios.%';

select 'ok' as "1734",
  (select cierre from public.forum_threads where id = '75b00c3a-8532-443a-8e9e-818a5156b52f') as tema_de_wallapop,
  (select body_html like '%Ventas, en Cambios.%' from public.forum_posts where id = '5fbcde2c-8939-432a-a819-3b07d132b8d9') as normas_al_dia;
