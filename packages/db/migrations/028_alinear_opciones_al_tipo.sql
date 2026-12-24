-- Arreglo único: premios a los que se les cambió el tipo antes del arreglo (ej. "Foto del año")
-- quedaron con opciones del tipo anterior. Se quitan las que no calzan con su tipo actual
-- (con sus nominaciones y votos, en cascada) y se borran los votos y apuestas de esos premios.
create temporary table _desalineados on commit drop as
select distinct c.id from categories c join options o on o.category_id = c.id
where (c.option_kind = 'member' and o.member_id is null)
   or (c.option_kind = 'text' and o.member_id is not null)
   or (c.option_kind = 'text' and c.media_kind is not null and (o.media is null or o.media->>'kind' <> c.media_kind));

delete from options o using categories c
where o.category_id = c.id and c.id in (select id from _desalineados)
  and ((c.option_kind = 'member' and o.member_id is null)
    or (c.option_kind = 'text' and o.member_id is not null)
    or (c.option_kind = 'text' and c.media_kind is not null and (o.media is null or o.media->>'kind' <> c.media_kind)));

delete from votes where category_id in (select id from _desalineados);
delete from bets where target_kind = 'category' and target_id in (select id from _desalineados);

-- Coherencia: en premios de integrantes nadie nomina; en los de cosas, sí. Toda la familia en los de integrantes.
update categories set members_can_nominate = (option_kind = 'text') where members_can_nominate <> (option_kind = 'text');
insert into options (category_id, label, member_id)
select c.id, m.name, m.id from categories c cross join members m
where c.option_kind = 'member' and not c.is_demo
on conflict (category_id, member_id) do nothing;

update members set completion = member_completion(id);
