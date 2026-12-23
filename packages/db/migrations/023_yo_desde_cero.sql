-- "Yo del 2026": se borran las preguntas de perfil actuales (con sus respuestas), menos
-- el cumpleaños y dónde naciste. La música no es una pregunta: no se toca.
-- Las nuevas se crean en Admin → Preguntas → Yo. Corre una sola vez.
delete from profile_questions
where section = 'basic'
  and not (kind = 'date' and prompt ilike '%cumplea%')
  and prompt not ilike '%naciste%';
update members set completion = member_completion(id);
