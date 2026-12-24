-- Más juegos de Claude por import (para tener variedad): al menos 18.
update settings set value = '18', updated_at = now()
where key = 'ai_count' and value ~ '^[0-9]+$' and value::int < 18;
