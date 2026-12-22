-- Las categorías y preguntas ya no tienen fases manuales: antes de la fiesta todo está abierto
-- (nominar, votar, apostar, responder) y al empezar la fiesta todo se cierra solo.
-- En la columna phase solo quedan dos valores en uso: 'voting' (activa) y 'revealed' (ya mostrada en la fiesta).
update categories set phase = 'voting' where phase <> 'revealed';
update profile_questions set phase = 'open' where phase <> 'revealed';

-- Categorías de integrantes: toda la familia es candidata (sin nominaciones).
-- Categorías de cosas: la familia nomina.
update categories set members_can_nominate = (option_kind = 'text');
insert into options (category_id, label, member_id)
select c.id, m.name, m.id from categories c cross join members m
where c.option_kind = 'member'
on conflict (category_id, member_id) do nothing;

alter table categories alter column phase set default 'voting';
alter table profile_questions alter column phase set default 'open';
