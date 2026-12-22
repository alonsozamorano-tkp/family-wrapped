-- Portada de una categoría: foto de algún candidato (al azar pero estable, no delata al ganador).
-- Si ningún candidato tiene foto, una de las fotos de la familia que subió el admin.
create or replace function category_cover(cid int) returns text language sql stable as $$
  select coalesce(
    (select coalesce(o.image_url, member_photo(o.member_id, cid::text)) from options o
      where o.category_id = cid and coalesce(o.image_url, member_photo(o.member_id, cid::text)) is not null
      order by md5(o.id::text || '-' || cid::text) limit 1),
    (select d.url from default_photos d order by md5(d.id::text || '-' || cid::text) limit 1)
  )
$$;

-- Más preguntas para "Mis números del 2026" (respuesta numérica, con pista para "Adivina quién es").
insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party)
select v.prompt, 'number', v.unit, '[]'::jsonb, 'open', v.sort_order, 'fun', v.clue, true
from (values
  ('¿A cuántos conciertos fuiste este año?', 'conciertos', 220, 'Fue a {} conciertos este año'),
  ('¿Cuántos libros leíste este año?', 'libros', 221, 'Leyó {} libros este año'),
  ('¿A cuántos asados fuiste este año? (aprox.)', 'asados', 222, 'Fue a {} asados este año'),
  ('¿Cuántas veces llegaste tarde a algo importante?', 'veces', 223, 'Llegó tarde {} veces a algo importante'),
  ('¿Cuántas ciudades distintas visitaste este año?', 'ciudades', 224, 'Visitó {} ciudades este año'),
  ('¿Cuántas horas al día pasas en el celular? (aprox.)', 'horas', 225, 'Pasa {} horas al día en el celular')
) as v(prompt, unit, sort_order, clue)
where not exists (select 1 from profile_questions q where q.prompt = v.prompt);
