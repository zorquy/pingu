export const COLUMNAS_CARTA_DE_SET = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,rarity,rarity_en,category,variants,types,stage,trainer_type,illustrator,dex_ids,cm_id_product_propio,tp_id_product_propio,tcg_sets(tcg_online_code,serie_id,release_date)'

// `tcg_card_versions` (861): una fila por versión, con su etiqueta y su precio.
export const COLUMNAS_VERSION = 'tcggo_id,card_id,set_id,etiqueta,cm_id_product,link_cm,cm_low,cm_low_en,cm_low_de,cm_low_fr,cm_low_es,cm_low_it,cm_avg7,cm_avg30,cm_disponibles,tp_market_eur,tp_mid_eur,actualizado_at'
export const COLUMNAS_A_MANO = ',numero,imagen,icono,salio_en,lanzamiento,clase,origen'
export const faltanColumnasAMano = (texto) => /42703|imagen|salio_en|lanzamiento|clase|origen|icono|numero/.test(String(texto || ''))

export const esIdDeSet = (id) => /^[\w.-]{1,64}$/.test(String(id || ''))
