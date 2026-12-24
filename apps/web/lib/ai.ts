// Sorpresas de Claude: preguntas generadas con IA a partir de lo que respondió la familia.
import { categories, game, members, profile, settings, state } from '@fw/db';
import { UserError, type AiSettings, type GuessWhoPlan, type MemberPublic, type RoundChoice, type SurpriseDetail } from '@fw/shared';
import { saveGuessWhoQueue } from './gamePlan';
import { ApiError } from './api';
import { buildExport } from './export';

export const DEFAULT_AI_NAME = 'Sorpresa Claude';
export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** Prompt por defecto. Se edita en /admin/ia (se guarda en la base). */
export const DEFAULT_PROMPT = `Eres el anfitrión de "Zamorano Lara Wrapped", una fiesta de Navidad familiar estilo Spotify Wrapped.
Vas a recibir en JSON todo lo que la familia respondió durante el año: categorías con nominados, motivos y resultados,
encuestas de "¿quién es más probable que…?", sus respuestas personales ("Yo" y "Mis números") y su música.

Tu tarea: armar los JUEGOS de la fiesta y el orden en que se juegan. Se juegan en vivo desde el celular, entre premio y premio.

Reglas de tono y contenido:
1. Usa SOLO lo que está en los datos. Nunca inventes datos.
2. Busca conclusiones nuevas cruzando información (ej. si alguien ganó "el más chistoso" y también "el que más sale de fiesta",
   pregunta "¿Quién es el alma de la fiesta de la familia?").
3. Tono cariñoso y chistoso, en español de Chile, apto para todas las edades. Nada que pueda ofender o avergonzar de verdad.
4. Textos cortos: preguntas de máximo ~120 caracteres, pistas de máximo ~100.
5. Si hay pocos datos, haz menos juegos pero buenos.`;

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
};

export async function getAiSettings(): Promise<AiSettings> {
  const s = await settings.getAll();
  return {
    enabled: s.ai_enabled !== 'false',
    aiName: s.ai_name || DEFAULT_AI_NAME,
    prompt: s.ai_prompt || DEFAULT_PROMPT,
    count: num(s.ai_count, 18),
    everyMin: num(s.ai_every_min, 3),
    everyMax: num(s.ai_every_max, 4),
    model: s.ai_model || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
  };
}

export async function saveAiSettings(v: AiSettings) {
  await Promise.all([
    settings.set('ai_enabled', String(v.enabled)),
    settings.set('ai_name', v.aiName),
    v.prompt.trim() === DEFAULT_PROMPT.trim() ? settings.remove('ai_prompt') : settings.set('ai_prompt', v.prompt),
    settings.set('ai_count', String(v.count)),
    settings.set('ai_every_min', String(Math.min(v.everyMin, v.everyMax))),
    settings.set('ai_every_max', String(Math.max(v.everyMin, v.everyMax))),
    settings.set('ai_model', v.model),
  ]);
}

export const hasApiKey = () => !!process.env.ANTHROPIC_API_KEY?.trim();

// ───────────── Cuándo toca una sorpresa ─────────────

/** Cuántas categorías y preguntas de datos se han revelado. */
export async function revealedCount(): Promise<number> {
  const [cats, qs] = await Promise.all([categories.listAll(), profile.listQuestions()]);
  return cats.filter((c) => c.phase === 'revealed').length + qs.filter((q) => q.phase === 'revealed').length;
}

export async function getNextAt(): Promise<number | null> {
  const v = await settings.get('ai_next_at');
  return v === null ? null : Number(v);
}

/** Programa la próxima sorpresa para dentro de entre everyMin y everyMax revelaciones. */
export async function scheduleNext(fromCount?: number) {
  const s = await getAiSettings();
  const base = fromCount ?? (await revealedCount());
  const gap = s.everyMin + Math.floor(Math.random() * (s.everyMax - s.everyMin + 1));
  await settings.set('ai_next_at', String(base + gap));
}

/** ¿Toca sorpresa ahora? (hay preguntas en cola y ya se revelaron suficientes categorías) */
export async function surpriseDue(): Promise<boolean> {
  const s = await getAiSettings();
  if (!s.enabled) return false;
  const [nextAt, count, queue] = await Promise.all([getNextAt(), revealedCount(), game.queued()]);
  return queue.length > 0 && nextAt !== null && count >= nextAt;
}

// ───────────── Generación ─────────────

/** Reglas fijas del formato (no se editan: el importador depende de ellas). */
const GAME_RULES = `TIPOS DE JUEGO (mezcla los 4, más o menos en partes iguales, y nunca pongas dos del mismo tipo seguidos):

A) "guess_who" — Adivina quién es: eliges a UNA persona y escribes entre 6 y 10 pistas sobre ella, sacadas de SUS respuestas
   (Yo, Mis números, música, premios que ganó o en los que la nominaron). Ordénalas de la más difícil (vaga) a la más fácil
   (casi la delata). Escríbelas en tercera persona y SIN su nombre ni el de otros. Cada "guess_who" sobre una persona distinta.
B) "conclusion" — Claude concluye: una pregunta nueva cuya respuesta deduces cruzando los datos
   (ej. "¿Quién es el más entretenido de la familia?"). Puede ser:
   - answerType "choice": la respuesta es un integrante; da 3 a 5 opciones (nombres EXACTOS) incluyendo la correcta.
   - answerType "number": un número entero calculado con los datos (sumas, diferencias, totales), con "unit" opcional.
C) "who_said" — ¿Quién dijo esto?: copias tal cual una respuesta de texto que alguien dio (en "quote"), la pregunta que
   respondió (en "context") y quién fue (en "answer"); das 3 a 5 opciones (nombres EXACTOS) incluyendo la correcta.
   Elige respuestas graciosas o sorprendentes, no obvias.
D) "most_likely" — ¿Quién es más probable que…?: en "question" escribes cómo termina la frase (ej. "se quede dormido en la
   cena de Navidad") y en "correctChoice" quién es según los datos (premios, encuestas, respuestas); da 3 a 5 opciones
   (nombres EXACTOS) incluyendo la correcta. Que NO repita una encuesta "¿quién es más probable que…?" que ya existe en los datos:
   saca una nueva cruzando información.

VARIEDAD: no repitas temas ni personas seguidas; reparte las respuestas correctas entre muchos integrantes distintos.

En todos, "explanation" es una línea que explica la respuesta (se muestra al revelarla).
El orden de la lista "games" es el orden en que se jugarán: arma una buena progresión (empieza liviano y deja lo mejor para el final).`;

const JSON_FORMAT = `{
  "games": [
    { "type": "guess_who", "target": "Nombre", "clues": ["pista difícil", "…", "pista fácil"] },
    { "type": "conclusion", "question": "¿…?", "answerType": "choice", "choices": ["Nombre 1", "Nombre 2", "Nombre 3"], "correctChoice": "Nombre 2", "explanation": "…" },
    { "type": "who_said", "quote": "respuesta tal cual", "context": "la pregunta que respondió", "answer": "Nombre 3", "choices": ["Nombre 1", "Nombre 3", "Nombre 4"], "explanation": "…" },
    { "type": "most_likely", "question": "se quede dormido en la cena de Navidad", "choices": ["Nombre 1", "Nombre 2", "Nombre 4"], "correctChoice": "Nombre 4", "explanation": "…" },
    { "type": "conclusion", "question": "¿…?", "answerType": "number", "correctNumber": 42, "unit": "piscolas", "explanation": "…" }
  ]
}`;

interface RawGame {
  type?: unknown;
  // guess_who
  target?: unknown;
  clues?: unknown;
  // conclusion / who_said
  question?: unknown;
  answerType?: unknown;
  choices?: unknown;
  correctChoice?: unknown;
  correctNumber?: unknown;
  unit?: unknown;
  explanation?: unknown;
  quote?: unknown;
  context?: unknown;
  answer?: unknown;
}

const TOOL = {
  name: 'guardar_juegos',
  description: 'Guarda los juegos de la fiesta, en el orden en que se jugarán.',
  input_schema: {
    type: 'object',
    properties: {
      games: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['guess_who', 'conclusion', 'who_said', 'most_likely'] },
            target: { type: 'string', description: 'guess_who: nombre exacto de la persona' },
            clues: { type: 'array', items: { type: 'string' }, description: 'guess_who: 6 a 10 pistas, de la más difícil a la más fácil' },
            question: { type: 'string', description: 'conclusion: la pregunta · most_likely: cómo termina "¿Quién es más probable que…?"' },
            answerType: { type: 'string', enum: ['choice', 'number'] },
            choices: { type: 'array', items: { type: 'string' }, description: 'conclusion choice / who_said: 3 a 5 nombres exactos' },
            correctChoice: { type: 'string', description: 'conclusion choice: el nombre correcto' },
            correctNumber: { type: 'integer', description: 'conclusion number: la respuesta' },
            unit: { type: 'string' },
            quote: { type: 'string', description: 'who_said: la respuesta tal cual' },
            context: { type: 'string', description: 'who_said: la pregunta que respondió' },
            answer: { type: 'string', description: 'who_said: quién lo dijo (nombre exacto)' },
            explanation: { type: 'string', description: 'Una línea: de dónde sale la respuesta' },
          },
          required: ['type'],
        },
      },
    },
    required: ['games'],
  },
};

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Busca a un integrante por nombre (exacto, sin tildes, o solo por el primer nombre si es único). */
function findMember(people: MemberPublic[], label: string): MemberPublic | undefined {
  const n = norm(label);
  const exact = people.find((p) => norm(p.name) === n);
  if (exact) return exact;
  const byFirst = people.filter((p) => norm(p.name).split(' ')[0] === n.split(' ')[0]);
  return byFirst.length === 1 ? byFirst[0] : undefined;
}

type RoundDraft = { prompt: string; detail: SurpriseDetail; choices: RoundChoice[]; correctChoice: number | null };
type GameDraft = { kind: 'round'; round: RoundDraft } | { kind: 'guess_who'; targetId: number; clues: string[] };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Opciones de integrantes: 3 a 5, siempre con la correcta, en orden al azar. */
function memberChoices(people: MemberPublic[], raw: unknown, correctName: string): { choices: RoundChoice[]; correct: MemberPublic } | null {
  if (!Array.isArray(raw)) return null;
  const correct = findMember(people, correctName);
  if (!correct) return null;
  const found = [...new Map(raw.map((c) => findMember(people, String(c))).filter((m): m is MemberPublic => !!m).map((m) => [m.id, m])).values()];
  if (!found.some((m) => m.id === correct.id)) found.push(correct);
  if (found.length < 3) return null;
  const list = found.slice(0, 5);
  if (!list.some((m) => m.id === correct.id)) list[list.length - 1] = correct;
  return {
    correct,
    choices: list.sort(() => Math.random() - 0.5).map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color, imageUrl: m.photoUrl })),
  };
}

/** Convierte lo que devolvió Claude en juegos válidos, en su orden (descarta los que no cuadran). */
function toGames(raw: RawGame[], people: MemberPublic[]): GameDraft[] {
  const out: GameDraft[] = [];
  const usedTargets = new Set<number>();
  for (const g of raw) {
    const explanation = str(g.explanation, 300);
    const type = g.type ?? (g.question ? 'conclusion' : undefined); // formato antiguo: { questions: [...] }
    if (type === 'guess_who') {
      const target = findMember(people, str(g.target, 80));
      const clues = Array.isArray(g.clues) ? g.clues.map((c) => str(c, 160)).filter(Boolean).slice(0, 10) : [];
      if (!target || clues.length < 3 || usedTargets.has(target.id)) continue;
      usedTargets.add(target.id);
      out.push({ kind: 'guess_who', targetId: target.id, clues });
    } else if (type === 'who_said') {
      const quote = str(g.quote, 140);
      const mc = memberChoices(people, g.choices, str(g.answer, 80));
      if (!quote || !mc) continue;
      out.push({
        kind: 'round',
        round: {
          prompt: `¿Quién respondió “${quote}”?`,
          detail: { answerType: 'choice', explanation, style: 'who_said', context: str(g.context, 160) },
          choices: mc.choices,
          correctChoice: mc.correct.id,
        },
      });
    } else if (type === 'most_likely') {
      // Acepta "se quede dormido…" o la pregunta completa
      const rest = str(g.question, 170).replace(/^¿?\s*qui[eé]n es (el|la )?m[aá]s probable que\s*/i, '').replace(/\?+\s*$/, '');
      if (!rest) continue;
      const mc = memberChoices(people, g.choices, str(g.correctChoice, 80));
      if (!mc) continue;
      out.push({
        kind: 'round',
        round: { prompt: `¿Quién es más probable que ${rest}?`, detail: { answerType: 'choice', explanation, style: 'most_likely' }, choices: mc.choices, correctChoice: mc.correct.id },
      });
    } else if (type === 'conclusion') {
      const prompt = str(g.question, 200);
      if (!prompt) continue;
      if (g.answerType === 'number') {
        const n = Number(g.correctNumber);
        if (!Number.isFinite(n)) continue;
        out.push({
          kind: 'round',
          round: {
            prompt,
            detail: { answerType: 'number', correctNumber: Math.round(n), explanation, unit: str(g.unit, 30), style: 'conclusion' },
            choices: [],
            correctChoice: Math.round(n),
          },
        });
      } else {
        const mc = memberChoices(people, g.choices, str(g.correctChoice, 80));
        if (!mc) continue;
        out.push({ kind: 'round', round: { prompt, detail: { answerType: 'choice', explanation, style: 'conclusion' }, choices: mc.choices, correctChoice: mc.correct.id } });
      }
    }
  }
  return out;
}

/** Reemplaza la cola de juegos por estos (en este orden). */
async function saveQueue(games: GameDraft[]) {
  await game.deleteQueued();
  const plans: GuessWhoPlan[] = [];
  for (const [i, g] of games.entries()) {
    if (g.kind === 'guess_who') {
      plans.push({ order: i + 1, targetId: g.targetId, clues: g.clues });
      continue;
    }
    await game.create({
      kind: 'ai',
      status: 'queued',
      sortOrder: i + 1,
      prompt: g.round.prompt,
      detail: g.round.detail as unknown as Record<string, unknown>,
      choices: g.round.choices,
      correctChoice: g.round.correctChoice,
      excludedMemberId: null,
      points: 1,
    });
  }
  await saveGuessWhoQueue(plans);
}

function summary(games: GameDraft[], total: number) {
  return {
    count: games.length,
    discarded: total - games.length,
    guessWho: games.filter((g) => g.kind === 'guess_who').length,
  };
}

/** Texto listo para pegar en un chat de claude.ai (opción sin API): prompt + reglas + datos + formato de respuesta. */
export async function buildChatText(): Promise<string> {
  const s = await getAiSettings();
  const [data, people] = await Promise.all([buildExport(), members.listPublic()]);
  return `${s.prompt}

${GAME_RULES}

Integrantes de la familia (usa estos nombres EXACTOS): ${people.map((p) => p.name).join(', ')}.

Crea ${s.count} juegos.

IMPORTANTE: responde SOLO con un bloque JSON con este formato (sin texto antes ni después):
${JSON_FORMAT}

Datos de la familia:
${JSON.stringify(data)}`;
}

/** Importa la respuesta de Claude pegada por el admin (acepta texto con \`\`\`json … \`\`\`). */
export async function importSurprises(text: string): Promise<{ count: number; discarded: number; guessWho: number }> {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new UserError('No encontré un JSON en lo que pegaste. Copia la respuesta completa de Claude.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new UserError('El JSON está incompleto o mal formado. Pídele a Claude que lo responda de nuevo solo como JSON.');
  }
  const p = parsed as { games?: unknown; questions?: unknown };
  const raw = Array.isArray(p.games) ? p.games : p.questions;
  if (!Array.isArray(raw)) throw new UserError('El JSON no tiene la lista "games".');
  const games = toGames(raw as RawGame[], await members.listPublic());
  if (!games.length) throw new UserError('Ningún juego era válido (revisa que los nombres coincidan con los de la familia).');
  await saveQueue(games);
  return summary(games, raw.length);
}

/**
 * Le pide a Claude (con la API) los juegos y los deja en cola (reemplaza los anteriores que no se usaron).
 */
export async function generateSurprises(): Promise<{ count: number; discarded: number; guessWho: number; model: string }> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new UserError('Falta ANTHROPIC_API_KEY en las variables de Vercel');
  const s = await getAiSettings();
  const [data, people] = await Promise.all([buildExport(), members.listPublic()]);

  const userMessage = `${GAME_RULES}

Integrantes de la familia (usa estos nombres EXACTOS): ${people.map((p) => p.name).join(', ')}.

Crea ${s.count} juegos. Llama a la herramienta "${TOOL.name}" con todos, en el orden en que se jugarán.

Datos de la familia:
${JSON.stringify(data)}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: s.model,
      max_tokens: 8192,
      system: s.prompt,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: TOOL.name },
      messages: [{ role: 'user', content: userMessage }],
    }),
    signal: AbortSignal.timeout(110_000),
  });
  const body = (await res.json().catch(() => null)) as {
    content?: { type: string; input?: { games?: RawGame[] } }[];
    error?: { message?: string };
  } | null;
  if (!res.ok) {
    const msg = body?.error?.message ?? `Error ${res.status}`;
    if (res.status === 401) throw new ApiError(502, 'Claude rechazó la clave: revisa ANTHROPIC_API_KEY en Vercel');
    if (res.status === 400 && /credit|balance/i.test(msg)) throw new ApiError(502, 'Tu cuenta de la API no tiene crédito (console.anthropic.com → Billing)');
    if (res.status === 404 || /model/i.test(msg)) throw new ApiError(502, `Modelo no disponible ("${s.model}"). Cámbialo en /admin/ia. Detalle: ${msg}`);
    throw new ApiError(502, `Claude respondió con un error: ${msg}`);
  }
  const raw = body?.content?.find((c) => c.type === 'tool_use')?.input?.games ?? [];
  const games = toGames(Array.isArray(raw) ? raw : [], people);
  if (!games.length) throw new UserError('Claude no devolvió juegos válidos. Prueba de nuevo o ajusta el prompt en /admin/ia.');

  await saveQueue(games);
  return { ...summary(games, raw.length), model: s.model };
}

/** Al liberar la fiesta: muestra "Preparando fiesta…", genera las preguntas y pasa a la sala de espera. */
export async function prepareParty() {
  if (!hasApiKey()) {
    // Sin clave: se usan las preguntas importadas a mano.
    await scheduleNext();
    return { count: (await game.queued()).length, discarded: 0, guessWho: 0, model: 'importadas' };
  }
  await state.setScreen({ type: 'preparing' });
  try {
    const r = await generateSurprises();
    await scheduleNext();
    return r;
  } finally {
    const s = await state.get();
    if (s.screen.type === 'preparing') await state.setScreen({ type: 'lobby' });
  }
}
