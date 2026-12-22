# Familia Wrapped 2026 🎧🎉

Web estilo Spotify Wrapped para la familia: nominaciones, votaciones (4 modos), comentarios, música del año
y un **modo fiesta** bloqueado hasta que el admin lo libera, con pantalla grande para la tele y celulares como controles.

## Estructura

```
familia-wrapped/
├─ apps/web/            Next.js (páginas + API en app/api)
│  ├─ app/(app)/        celulares: inicio, categoría /c/[id], /musica, /jugar
│  ├─ app/entrar/       elegir perfil + PIN
│  ├─ app/admin/        panel admin (resumen, categorías, integrantes, música, control fiesta)
│  ├─ app/fiesta/       pantalla grande para la tele (solo admin)
│  ├─ app/api/          backend (route handlers)
│  ├─ components/       UI, modos de votación, pantallas de la fiesta
│  └─ lib/              auth, lógica de servidor, cliente de API
├─ packages/db/         Postgres: migraciones SQL, seed y consultas
└─ packages/shared/     tipos, validaciones (zod) y cálculo de resultados
```

## Lo que necesitas instalado

- **Node.js 22** (`node -v`) y **pnpm** (`corepack enable` o `npm i -g pnpm`)
- **Git**
- Una base Postgres para desarrollar, a elegir:
  - **Docker** (recomendado si lo tienes): `pnpm db:up` levanta Postgres local.
  - **Supabase**: crea un segundo proyecto gratis llamado `familia-dev` y usa su conexión.

## Partir en modo desarrollo

```bash
pnpm install

# 1. Variables de entorno
cp apps/web/.env.example apps/web/.env.local
#    Edita apps/web/.env.local: DATABASE_URL, SESSION_SECRET y ADMIN_PASSWORD
#    SESSION_SECRET se genera con:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Base de datos
pnpm db:up          # solo si usas Docker
pnpm db:migrate     # crea las tablas
#    Edita los nombres en packages/db/scripts/seed-data.ts (los 16 integrantes)
pnpm db:seed        # carga integrantes, categorías de ejemplo (en borrador) y la fecha de la fiesta

# 3. Levantar la app
pnpm dev            # http://localhost:3000
```

- Celulares: `http://localhost:3000` → elegir perfil → crear PIN.
- Admin: `http://localhost:3000/admin` (clave = `ADMIN_PASSWORD`).
- Pantalla de la fiesta: `http://localhost:3000/fiesta` (con la sesión de admin abierta).

### Probar desde tu celular en la misma Wi‑Fi

1. Busca la IP de tu PC (`ipconfig` en Windows, `ipconfig getifaddr en0` en Mac). Ej: `192.168.1.50`.
2. En `.env.local` agrega `ALLOWED_DEV_ORIGINS=192.168.1.50`.
3. `pnpm dev:lan` y abre `http://192.168.1.50:3000` en el celular.

### Otros comandos

| Comando | Qué hace |
|---|---|
| `pnpm typecheck` | Revisa los tipos de todo el monorepo |
| `pnpm build` | Build de producción |
| `pnpm db:reset -- --yes` | Borra todas las tablas (solo desarrollo) |

## Desplegar gratis (Supabase + Vercel)

1. **Supabase** → proyecto `familia-prod` → *Connect* → copia el **Transaction pooler** (puerto 6543)
   y agrégale `?sslmode=require` al final.
2. Crea las tablas en producción. **Sin terminal:** abre Supabase → *SQL Editor*, pega `supabase/setup.sql` y toca *Run*.
   O desde tu PC:
   ```bash
   DATABASE_URL="postgresql://...6543/postgres?sslmode=require" pnpm db:migrate
   DATABASE_URL="postgresql://...6543/postgres?sslmode=require" pnpm db:seed
   ```
   (En Windows PowerShell: `$env:DATABASE_URL="..."; pnpm db:migrate`)
3. Sube el repo a GitHub (incluye `pnpm-lock.yaml`, **nunca** `.env.local`).
4. **Vercel** → *Add New Project* → importa el repo:
   - **Root Directory**: `apps/web`
   - Framework: Next.js (lo detecta solo)
   - **Environment Variables**: `DATABASE_URL`, `SESSION_SECRET` (uno nuevo, distinto al de dev), `ADMIN_PASSWORD`,
     `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (para las fotos)
5. Deploy. Cada `git push` a `main` vuelve a desplegar.

**Migraciones automáticas:** en cada despliegue de producción, Vercel corre `pnpm --filter @fw/db migrate`
antes del build. Para cambiar la base basta con agregar un archivo nuevo en `packages/db/migrations/`
(ej. `003_algo.sql`) y hacer push. Cada migración se aplica una sola vez (quedan en la tabla `_migrations`);
si una falla, el despliegue no se publica. Los previews no migran, porque comparten la base de producción.

`apps/web/vercel.json` agenda una llamada diaria a `/api/health` para que Supabase no pause la base por inactividad.

## Cómo funciona

**Login:** cada persona elige su perfil; la primera vez inventa un PIN (4–6 números). Si lo olvida, el admin lo resetea
en *Integrantes*. Después de 5 intentos fallidos el perfil se bloquea 5 minutos.

**Fases de una categoría** (las cambias tú en *Categorías*):
`Borrador → Nominaciones → Votación → Cerrada → Revelada`.
Los resultados **no salen del servidor** hasta que la categoría está *Revelada*, que ocurre cuando muestras sus
resultados en la pantalla de la fiesta. Tú, como admin, los ves en vivo en el detalle de cada categoría.

**Modos de votación** (los eliges por categoría):

| Modo | Cómo vota cada uno | Cómo se calcula |
|---|---|---|
| 🗳️ Votación | Elige 1 favorito (o hasta N) | 1 punto por voto |
| 📊 Ranking | Ordena todas las opciones | Borda: el 1° recibe N puntos, el 2° N‑1… |
| 🔥 Tinder | Desliza derecha/izquierda | Cantidad de likes (desempata el %) |
| ⭐ Estrellas | 1 a 5 estrellas por opción | Promedio |

Las opciones pueden ser **integrantes** o **cosas** (texto con foto opcional). Puedes dejar que la familia nomine o
cargar tú las opciones (incluye "Agregar a toda la familia").

**Secciones de la pre-fiesta:**
- 🏆 **Premios**: se nominan personas o contenido (canciones, series, momentos…) y se vota con cualquiera de los 4 modos.
- 🤔 **¿Quién es más probable que…?**: toda la familia es candidata; mazo de preguntas en `/mas-probable`.
  En *Categorías* puedes crear muchas de una vez (una por línea).
- 📋 **Mi año en datos** (`/datos`): preguntas que defines en `/admin/datos` (número, texto u opciones) + Mi música.

**Apuestas:** en cada categoría y en cada pregunta numérica hay un botón 🎰 para apostar quién gana.
Se pueden cambiar hasta que liberas la fiesta. En la fiesta, acertar suma **1 punto** y ganar una categoría suma **1 punto**
(se ajusta en `packages/shared/src/scoring.ts`, constante `POINTS`).

**Fotos (Supabase Storage):** fotos de perfil (`/perfil`), nominar con foto y preguntas tipo foto en "Mi año en datos".
Se comprimen en el celular (máx. 1024 px) antes de subirse al bucket público `images`, que la app crea sola.
Requiere en Vercel `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (Supabase → Settings → API Keys → Secret keys).

**Música:** Spotify solo permite 5 usuarios en apps en modo desarrollo, así que cada persona copia a mano su Wrapped
en *Mi música* (minutos, top 5 artistas y canciones, género, dato curioso).

**Día de la fiesta:**
1. *Resumen* → **Liberar fiesta** (por defecto cierra las votaciones abiertas).
2. Abre `/fiesta` en el PC conectado a la tele → *Pantalla completa*.
3. Maneja todo desde *Control fiesta* (idealmente en otra pestaña o en tu celular con la sesión de admin):
   - **🚪 Sala de espera**: la tele muestra quién se va uniendo desde su celular.
   - **⏭️ Siguiente categoría**: a mano, o al azar con **🎡 Ruleta** o **🎰 Tragamonedas**.
   - Por categoría: **Presentar → Nominados → Resultados**. La animación depende de los votos: barras si hubo
     paliza, revelación uno por uno si el top 3 estuvo reñido, empate, o podio. Después aparecen el ganador
     y quienes acertaron la apuesta con su **+1**.
   - **Siempre conectados**: abrir la app durante la fiesta lleva directo a la sala; si se cae internet, el celular
     se reconecta solo y la pantalla se mantiene encendida. La sala muestra quién está conectado en vivo (📵 = se desconectó).
   - **🏅 Tabla de puntuaciones**: apuestas + categorías ganadas + juegos.
   - **🏁 Tabla final** (estilo Mario Party): con el botón *Terminar fiesta*, o sola ~25 s después de revelar la última
     categoría. Columnas: categorías ganadas, apuestas ganadas/perdidas, nominaciones ganadoras, votos al ganador,
     juegos y comentarios; luego premios especiales y el campeón.

**Sesiones:** cookies de 400 días que se renuevan solas con el uso: nadie tiene que volver a poner su PIN.

**✨ Sorpresas de Claude** (`/admin/ia`): Claude lee todo lo respondido (solo texto) y crea preguntas nuevas
(elegir entre 3–5 integrantes, o un número calculado con los datos). Aparecen solas cada 3–4 categorías reveladas
(al usar la ruleta/tragamonedas) o con "Lanzar sorpresa ahora". Acertar (o quedar más cerca, en números) = 1 punto.
- **Sin API (copiar y pegar):** "📋 Copiar para Claude" → pegar en claude.ai → pegar la respuesta en "Importar preguntas".
- **Con API (automático):** agrega `ANTHROPIC_API_KEY` (y opcional `ANTHROPIC_MODEL`) en Vercel: al liberar la fiesta
  la tele muestra "Preparando fiesta…" mientras Claude genera las preguntas.
- El prompt se edita en `/admin/ia` (botón para restaurar el original).

**Exportar datos:** `/api/admin/export` (con sesión de admin) devuelve un JSON con todas las categorías, nominados,
motivos, resultados, comentarios, respuestas de "Mi año en datos" y música. `?download=1` lo descarga.
   - **¿De quién es este Wrapped?**: muestra el top de alguien y la familia adivina (2 pts).
   - **Pregunta libre**: "¿Quién dijo…?" con respuesta, o encuesta sin respuesta.
   - **Ranking del juego** y **Estadísticas de la familia**.
4. Los celulares van a *Modo Fiesta* y responden; la pantalla y los celulares se actualizan solos cada 1,5–2 s.

## Ideas para seguir iterando

- Subir fotos directo (Supabase Storage) en vez de pegar links.
- Supabase Realtime en vez de consultar cada 2 s.
- Código QR en la pantalla de bienvenida.
- Conexión real con Spotify (OAuth) para quienes quieran, hasta 5 personas.
- Más juegos: "¿Verdad o mentira?", trivia con temporizador y puntos por rapidez.
