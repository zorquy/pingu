-- Tanda 1676: las 141 cartas de Delta Reign se quedaron sin foto: TCGGO movio las suyas de sitio y las de antes
-- dan error. TCGdex ya las tiene (me06, con el mismo numero): comprobadas una a una por su nombre.
-- De paso, el total que lleva impreso la carta es 103 (138/103), no 141: con el, el escaner la reconoce antes.
-- Se puede ejecutar mas de una vez.
update public.tcg_cards
   set image_path = 'me/me06/' || lpad(local_id, 3, '0')
 where set_id = 'dlr' and market = 'WEST' and local_id ~ '^[0-9]{1,3}$' and local_id::int between 1 and 141
   and image_path is null;

update public.tcg_sets
   set card_count_official = 103
 where id = 'dlr' and market = 'WEST' and card_count_official = 141;

select count(*) as con_foto from public.tcg_cards where set_id = 'dlr' and market = 'WEST' and image_path like 'me/me06/%';
