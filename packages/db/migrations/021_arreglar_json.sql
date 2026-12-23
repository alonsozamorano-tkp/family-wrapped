-- Reparación: algunos valores JSON quedaron guardados como texto (un string con el JSON adentro)
-- en vez de como JSON. Los convertimos a su forma correcta en todas las columnas jsonb.
-- Solo toca valores que son un string cuyo contenido es un objeto o una lista JSON; no borra nada.
create or replace function fw_unwrap_json(j jsonb) returns jsonb language plpgsql immutable as $$
declare parsed jsonb;
begin
  if j is null or jsonb_typeof(j) <> 'string' then return j; end if;
  begin
    parsed := (j #>> '{}')::jsonb;
  exception when others then
    return j;
  end;
  if jsonb_typeof(parsed) in ('object', 'array') then return parsed; end if;
  return j;
end $$;

do $$
declare c record;
begin
  for c in
    select table_name, column_name from information_schema.columns
    where table_schema = 'public' and data_type = 'jsonb'
  loop
    execute format(
      'update %I set %I = fw_unwrap_json(%I) where jsonb_typeof(%I) = ''string''',
      c.table_name, c.column_name, c.column_name, c.column_name
    );
  end loop;
end $$;
