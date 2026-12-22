// Sorpresas de Claude: preguntas generadas con IA a partir de lo que respondió la familia.
import { categories, game, members, profile, settings, state } from '@fw/db';
import { UserError, type AiSettings, type MemberPublic, type SurpriseDetail } from '@fw/shared';
import { ApiError } from './api';
import { buildExport } from './export';

export const DEFAULT_AI_NAME = 'Sorpresa Claude';
export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** Prompt por defecto. Se edita en /admin/ia (se guarda en la base). */
export const DEFAULT_PROMPT = `Eres el anfitrión de "Zamorano Lara Wrapped", una fiesta de Navidad familiar estilo Spotify Wrapped.
Vas a recibir en JSON todo lo que la familia respondió durante el año: categorías con nominados, motivos y resultados,
encuestas de "¿quién es más probable que…?", datos personales ("Mi año en datos") y su música.

Tu tarea: crear preguntas sorpresa NUEVAS, divertidas e ingeniosas, que la familia responderá en vivo desde el celular.

Reglas:
1. Cada pregunta debe tener UNA respuesta correcta que se pueda deducir de los datos. Nunca inventes datos.
2. No repitas categorías ni preguntas que ya existen: combínalas o crúzalas para sacar conclusiones nuevas.
   Ejemplo: si alguien ganó "el más chistoso" y también "el que más sale de fiesta", pregunta
   "¿Quién es el alma de la fiesta de la familia?".
3. Mezcla dos tipos de pregunta, mitad y mitad aproximadamente:
   - "choice": la respuesta es un integrante de la familia. Da entre 3 y 5 opciones (nombres EXACTOS de la familia),
     incluyendo la correcta y opciones creíbles.
   - "number": la respuesta es un número entero calculado con los datos (sumas, diferencias, totales).
     Ejemplo: "¿Cuántas piscolas sumaron Alonso y Antonia este año?" si existe esa pregunta en los datos.
4. Usa solo información de texto y números (no hay fotos).
5. Tono: cariñoso, chistoso, en español de Chile, apto para todas las edades. Nada que pueda ofender o avergonzar de verdad.
6. Preguntas cortas (máximo ~120 caracteres).
7. En "explanation", explica en una línea de dónde sale la respuesta (se muestra al revelarla).
8. Si hay pocos datos, haz menos preguntas pero buenas.`;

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
    count: num(s.ai_count, 8),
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

interface RawQuestion {
  question?: unknown;
  answerType?: unknown;
  choices?: unknown;
  correctChoice?: unknown;
  correctNumber?: unknown;
  unit?: unknown;
  explanation?: unknown;
}

const TOOL = {
  name: 'guardar_preguntas',
  description: 'Guarda las preguntas sorpresa generadas para la fiesta.',
  input_schema: {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            question: { type: 'string', description: 'La pregunta, corta y divertida' },
            answerType: { type: 'string', enum: ['choice', 'number'] },
            choices: { type: 'array', items: { type: 'string' }, description: 'Solo para choice: 3 a 5 nombres exactos de la familia' },
            correctChoice: { type: 'string', description: 'Solo para choice: el nombre correcto (debe estar en choices)' },
            correctNumber: { type: 'integer', description: 'Solo para number: la respuesta correcta' },
            unit: { type: 'string', description: 'Solo para number: unidad opcional, ej. "piscolas"' },
            explanation: { type: 'string', description: 'Una línea: de dónde sale la respuesta' },
          },
          required: ['question', 'answerType', 'explanation'],
        },
      },
    },
    required: ['questions'],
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

/** Convierte lo que devolvió Claude en rondas válidas (descarta las que no cuadran). */
function toRounds(raw: RawQuestion[], people: MemberPublic[]) {
  const rounds: { prompt: string; detail: SurpriseDetail; choices: { id: number; label: string; emoji: string; color: string; imageUrl: string | null }[]; correctChoice: number | null }[] = [];
  for (const q of raw) {
    const prompt = typeof q.question === 'string' ? q.question.trim().slice(0, 200) : '';
    const explanation = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 300) : '';
    if (!prompt) continue;
    if (q.answerType === 'number') {
      const n = Number(q.correctNumber);
      if (!Number.isFinite(n)) continue;
      rounds.push({
        prompt,
        detail: { answerType: 'number', correctNumber: Math.round(n), explanation, unit: typeof q.unit === 'string' ? q.unit.slice(0, 30) : '' },
        choices: [],
        correctChoice: Math.round(n),
      });
    } else if (q.answerType === 'choice' && Array.isArray(q.choices) && typeof q.correctChoice === 'string') {
      const found = [...new Map(q.choices.map((c) => findMember(people, String(c))).filter((m): m is MemberPublic => !!m).map((m) => [m.id, m])).values()];
      const correct = findMember(people, q.correctChoice);
      if (!correct) continue;
      if (!found.some((m) => m.id === correct.id)) found.push(correct);
      if (found.length < 3) continue;
      const choices = found.slice(0, 5);
      if (!choices.some((m) => m.id === correct.id)) choices[choices.length - 1] = correct;
      rounds.push({
        prompt,
        detail: { answerType: 'choice', explanation },
        choices: choices.sort(() => Math.random() - 0.5).map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color, imageUrl: m.photoUrl })),
        correctChoice: correct.id,
      });
    }
  }
  return rounds;
}

/** Reemplaza la cola de sorpresas por estas rondas. */
async function saveQueue(rounds: ReturnType<typeof toRounds>) {
  await game.deleteQueued();
  for (const [i, r] of rounds.entries()) {
    await game.create({
      kind: 'ai',
      status: 'queued',
      sortOrder: i + 1,
      prompt: r.prompt,
      detail: r.detail as unknown as Record<string, unknown>,
      choices: r.choices,
      correctChoice: r.correctChoice,
      excludedMemberId: null,
      points: 1,
    });
  }
}

const JSON_FORMAT = `{
  "questions": [
    { "question": "¿…?", "answerType": "choice", "choices": ["Nombre 1", "Nombre 2", "Nombre 3"], "correctChoice": "Nombre 2", "explanation": "…" },
    { "question": "¿…?", "answerType": "number", "correctNumber": 42, "unit": "piscolas", "explanation": "…" }
  ]
}`;

/** Texto listo para pegar en un chat de claude.ai (opción sin API): prompt + datos + formato de respuesta. */
export async function buildChatText(): Promise<string> {
  const s = await getAiSettings();
  const [data, people] = await Promise.all([buildExport(), members.listPublic()]);
  return `${s.prompt}

Integrantes de la familia (usa estos nombres EXACTOS en las opciones): ${people.map((p) => p.name).join(', ')}.

Crea ${s.count} preguntas sorpresa.

IMPORTANTE: responde SOLO con un bloque JSON con este formato (sin texto antes ni después):
${JSON_FORMAT}

Datos de la familia:
${JSON.stringify(data)}`;
}

/** Importa la respuesta de Claude pegada por el admin (acepta texto con \`\`\`json … \`\`\`). */
export async function importSurprises(text: string): Promise<{ count: number; discarded: number }> {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new UserError('No encontré un JSON en lo que pegaste. Copia la respuesta completa de Claude.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new UserError('El JSON está incompleto o mal formado. Pídele a Claude que lo responda de nuevo solo como JSON.');
  }
  const raw = (parsed as { questions?: unknown }).questions;
  if (!Array.isArray(raw)) throw new UserError('El JSON no tiene la lista "questions".');
  const rounds = toRounds(raw as RawQuestion[], await members.listPublic());
  if (!rounds.length) throw new UserError('Ninguna pregunta era válida (revisa que los nombres coincidan con los de la familia).');
  await saveQueue(rounds);
  return { count: rounds.length, discarded: raw.length - rounds.length };
}

/**
 * Le pide a Claude las preguntas sorpresa y las deja en cola (reemplaza las anteriores que no se usaron).
 * Devuelve cuántas quedaron.
 */
export async function generateSurprises(): Promise<{ count: number; discarded: number; model: string }> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new UserError('Falta ANTHROPIC_API_KEY en las variables de Vercel');
  const s = await getAiSettings();
  const [data, people] = await Promise.all([buildExport(), members.listPublic()]);

  const userMessage = `Integrantes de la familia (usa estos nombres EXACTOS en las opciones): ${people.map((p) => p.name).join(', ')}.

Crea ${s.count} preguntas sorpresa. Llama a la herramienta "guardar_preguntas" con todas.

Datos de la familia:
${JSON.stringify(data)}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: s.model,
      max_tokens: 4096,
      system: s.prompt,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: TOOL.name },
      messages: [{ role: 'user', content: userMessage }],
    }),
    signal: AbortSignal.timeout(110_000),
  });
  const body = (await res.json().catch(() => null)) as {
    content?: { type: string; input?: { questions?: RawQuestion[] } }[];
    error?: { message?: string };
  } | null;
  if (!res.ok) {
    const msg = body?.error?.message ?? `Error ${res.status}`;
    if (res.status === 401) throw new ApiError(502, 'Claude rechazó la clave: revisa ANTHROPIC_API_KEY en Vercel');
    if (res.status === 400 && /credit|balance/i.test(msg)) throw new ApiError(502, 'Tu cuenta de la API no tiene crédito (console.anthropic.com → Billing)');
    if (res.status === 404 || /model/i.test(msg)) throw new ApiError(502, `Modelo no disponible ("${s.model}"). Cámbialo en /admin/ia. Detalle: ${msg}`);
    throw new ApiError(502, `Claude respondió con un error: ${msg}`);
  }
  const raw = body?.content?.find((c) => c.type === 'tool_use')?.input?.questions ?? [];
  const rounds = toRounds(Array.isArray(raw) ? raw : [], people);
  if (!rounds.length) throw new UserError('Claude no devolvió preguntas válidas. Prueba de nuevo o ajusta el prompt en /admin/ia.');

  await saveQueue(rounds);
  return { count: rounds.length, discarded: raw.length - rounds.length, model: s.model };
}

/** Al liberar la fiesta: muestra "Preparando fiesta…", genera las preguntas y pasa a la sala de espera. */
export async function prepareParty() {
  if (!hasApiKey()) {
    // Sin clave: se usan las preguntas importadas a mano.
    await scheduleNext();
    return { count: (await game.queued()).length, discarded: 0, model: 'importadas' };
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
