-- Ideas de preguntas y premios (pedido del admin), y pistas para "Adivina quién es"
-- en las preguntas que no tenían. Corre una sola vez; no duplica si ya existe el mismo texto.

-- ───────── Yo ─────────
insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party)
select v.prompt, v.kind, v.unit, v.choices::jsonb, 'open', v.ord, 'basic', v.clue, false
from (values
  ('¿Cuál es tu comida favorita?', 'text', '', '[]', 110, 'Su comida favorita es {}'),
  ('¿Cómo te decían de chico/a?', 'text', '', '[]', 111, 'De chico/a le decían {}'),
  ('¿Perro, gato o ninguno?', 'choice', '', '["Perro","Gato","Ninguno"]', 112, 'Es team {}'),
  ('¿Cuánto mides?', 'number', 'cm', '[]', 113, 'Mide {} cm'),
  ('¿Tu canción para cantar en la ducha?', 'song', '', '[]', 114, 'En la ducha canta {}'),
  ('¿Tu foto favorita de niño/a?', 'photo', '', '[]', 115, ''),
  ('¿Tu talento más inútil?', 'text', '', '[]', 116, 'Su talento inútil: {}'),
  ('¿Tu placer culpable?', 'text', '', '[]', 117, 'Su placer culpable es {}'),
  ('¿Qué serie viste completa a escondidas?', 'text', '', '[]', 118, 'Vio entera {} y no le contó a nadie'),
  ('¿Tu peor corte de pelo de la vida?', 'photo', '', '[]', 119, ''),
  ('¿La mentira más grande que le dijiste a tus papás?', 'text', '', '[]', 120, 'Le dijo a sus papás que {}'),
  ('¿A quién de la familia le copiarías la vida un día?', 'text', '', '[]', 121, 'Le copiaría la vida un día a {}')
) as v(prompt, kind, unit, choices, ord, clue)
where not exists (select 1 from profile_questions q where lower(q.prompt) = lower(v.prompt));

-- ───────── Mis números del 2026 (todas de número; se revelan y se apuestan en la fiesta) ─────────
insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party)
select v.prompt, 'number', v.unit, '[]'::jsonb, 'open', v.ord, v.section, v.clue, true
from (values
  ('¿Cuántos libros terminaste?', 'libros', 'year', 200, 'Terminó {} libros este año'),
  ('¿Cuántos países o ciudades nuevas visitaste?', 'lugares', 'year', 201, 'Conoció {} lugares nuevos'),
  ('¿Cuántos conciertos o eventos fuiste?', 'eventos', 'year', 202, 'Fue a {} conciertos o eventos'),
  ('¿Cuántas horas de pantalla promedio al día?', 'horas', 'year', 203, 'Pasa {} horas al día frente a una pantalla'),
  ('¿Cuántos kilómetros corriste o caminaste (más o menos)?', 'km', 'year', 204, 'Corrió o caminó {} km'),
  ('¿Cuántas veces dijiste "este año sí voy al gimnasio"?', 'veces', 'year', 205, 'Dijo {} veces "este año sí voy al gimnasio"'),
  ('¿Cuántas suscripciones pagas y no usas?', 'suscripciones', 'year', 206, 'Paga {} suscripciones que no usa'),
  ('¿Cuántos asados fuiste?', 'asados', 'fun', 300, 'Fue a {} asados'),
  ('¿Cuántas completadas o sushis te comiste?', 'veces', 'fun', 301, 'Se comió {} completadas o sushis'),
  ('¿Cuántas veces llegaste tarde a algo familiar?', 'veces', 'fun', 302, 'Llegó tarde {} veces a algo familiar'),
  ('¿Cuántos mensajes de "ya voy saliendo" mandaste sin haber salido?', 'mensajes', 'fun', 303, 'Mandó {} "ya voy saliendo" sin haber salido'),
  ('¿Cuántos audios de más de 2 minutos mandaste?', 'audios', 'fun', 304, 'Mandó {} audios de más de 2 minutos'),
  ('¿Cuántas veces te quedaste dormido/a en una junta familiar?', 'veces', 'fun', 305, 'Se quedó dormido/a {} veces en juntas familiares'),
  ('¿Cuántos "último carrete" tuviste antes del siguiente?', 'carretes', 'fun', 306, 'Tuvo {} "último carrete"'),
  ('¿Cuántos grupos de WhatsApp silenciaste (incluido el de la familia)?', 'grupos', 'fun', 307, 'Silenció {} grupos de WhatsApp')
) as v(prompt, unit, section, ord, clue)
where not exists (select 1 from profile_questions q where lower(q.prompt) = lower(v.prompt));

-- ───────── Pistas para las preguntas que no tenían (las creadas a mano) ─────────
-- "¿Cuál es tu X?" → "Su X es {}"; "¿Cuáles son tus X?" → "Sus X son {}"; el resto: "¿Pregunta?": {}
update profile_questions set clue = case
    when prompt ~* '^¿cuál es tu (.+)\?$' then regexp_replace(prompt, '^¿[Cc]uál es tu (.+)\?$', 'Su \1 es {}')
    when prompt ~* '^¿cuáles son tus (.+)\?$' then regexp_replace(prompt, '^¿[Cc]uáles son tus (.+)\?$', 'Sus \1 son {}')
    else '“' || prompt || '”: {}' || case when kind = 'number' and unit <> '' then ' ' || unit else '' end
  end
where clue = '' and kind <> 'photo' and not is_demo;

-- ───────── Premios: integrantes de la familia ─────────
insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
  max_nominations, max_votes, allow_self_vote, allow_comments, sort_order)
select v.title, v.description, v.emoji, 'awards', 'vote', 'voting', 'member', false, 20, 1, true, false, v.ord
from (values
  ('El/la más chistoso/a del año', 'Quien más nos hizo reír.', '😂', 100),
  ('El/la mejor cocinero/a', 'La mano de oro de la cocina.', '👩‍🍳', 101),
  ('El/la más deportista', 'Siempre en movimiento.', '🏃', 102),
  ('El/la que mejor da consejos', 'A quien todos llamamos cuando hay un problema.', '🧠', 103),
  ('El/la más dormilón/a', 'Donde se sienta, se duerme.', '😴', 104),
  ('El/la más atrasado/a', '"Voy en 5 minutos" (no venía).', '⏰', 105),
  ('El/la que más audios largos manda', 'Podcasts gratis por WhatsApp.', '🎙️', 106),
  ('El/la que siempre dice "yo pago la próxima"', 'La próxima nunca llega.', '💸', 107),
  ('El/la más dramático/a', 'Todo es una telenovela.', '🎭', 108),
  ('El/la que peor maneja', 'Agárrense fuerte.', '🚗', 109),
  ('El/la que más veces se fue sin despedirse', 'El clásico "irse a la francesa".', '🥷', 110),
  ('El/la que pide prestado y no devuelve', 'Todavía esperamos ese táper.', '🫳', 111)
) as v(title, description, emoji, ord)
where not exists (select 1 from categories c where lower(c.title) = lower(v.title));

-- Toda la familia queda como candidata en los premios de integrantes
insert into options (category_id, label, member_id)
select c.id, m.name, m.id from categories c cross join members m
where c.option_kind = 'member' and not c.is_demo
on conflict (category_id, member_id) do nothing;

-- ───────── Premios: cosas que nomina la familia (nombre y foto) ─────────
insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
  max_nominations, max_votes, allow_self_vote, allow_comments, sort_order)
select v.title, v.description, v.emoji, 'awards', 'vote', 'voting', 'text', true, 20, 1, true, false, v.ord
from (values
  ('El mejor viaje del año', 'Nomina el viaje con una foto.', '✈️', 200),
  ('La mejor comida casera', 'Ese plato que no olvidamos.', '🍲', 201),
  ('El mejor panorama familiar', 'El mejor plan que hicimos juntos.', '🎡', 202),
  ('La mejor compra del año', 'La compra que valió cada peso.', '🛍️', 203),
  ('La frase del año', 'Quién la dijo y qué dijo.', '💬', 204),
  ('La peor compra del año', 'La que nunca debió pasar.', '🤦', 205),
  ('La foto más vergonzosa del año', 'Sin piedad (pero con cariño).', '📸', 206),
  ('El momento más incómodo del año', 'Ese silencio que todos recordamos.', '😬', 207),
  ('La pelea más tonta del año', 'Por algo que ya nadie recuerda.', '🥊', 208),
  ('La promesa que nadie cumplió', '"Este año sí…"', '🤞', 209)
) as v(title, description, emoji, ord)
where not exists (select 1 from categories c where lower(c.title) = lower(v.title));

-- ───────── Premios con búsqueda ─────────
insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
  max_nominations, max_votes, allow_self_vote, allow_comments, sort_order, media_kind)
select v.title, v.description, v.emoji, 'awards', 'vote', 'voting', 'text', true, 20, 1, true, false, v.ord, v.media_kind
from (values
  ('Canción del año', 'La que más sonó en la familia. Búscala con el +.', '🎵', 504, 'track'),
  ('Canción que no soportamos más', 'La que alguien puso hasta el cansancio.', '🙉', 505, 'track'),
  ('Película que nadie entendió', '¿Alguien me explica el final?', '🤯', 506, 'movie'),
  ('Serie que alguien vio sin esperar al resto', 'La traición del año.', '🐍', 507, 'tv')
) as v(title, description, emoji, ord, media_kind)
where not exists (select 1 from categories c where lower(c.title) = lower(v.title));

update members set completion = member_completion(id);
