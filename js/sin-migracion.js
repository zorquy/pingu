export const sinMigracion = (e) =>
  !!e && (['PGRST202', 'PGRST205', '42P01', '42883'].includes(e.code) || /could not find the function|could not find the table|does not exist|schema cache/i.test(e.message || ''))
