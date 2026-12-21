import { categories, comments, members, music, options, profile, votes } from '@fw/db';
import { computeResults, countVoters } from '@fw/shared';
import { ApiError } from '@/lib/api';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Todo lo que respondió la familia en un JSON (solo admin): categorías con nominados, motivos, resultados
 * y comentarios; preguntas de "Mi año en datos" con respuestas; y música.
 * Pensado para dárselo a Claude y generar preguntas nuevas para la fiesta.
 * Con ?download=1 se descarga como archivo.
 */
export async function GET(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: 'Solo el admin puede hacer esto' }, { status: 401 });
  try {
    const [people, cats, allOptions, allVotes, questions, answers, songs] = await Promise.all([
      members.listPublic(),
      categories.listAll(),
      options.listAll(),
      votes.listAll(),
      profile.listQuestions(true),
      profile.allAnswers(),
      music.listAll(),
    ]);
    const name = new Map(people.map((p) => [p.id, p.name]));

    const categoryData = await Promise.all(
      cats
        .filter((c) => c.phase !== 'draft')
        .map(async (c) => {
          const opts = allOptions.filter((o) => o.categoryId === c.id);
          const vs = allVotes.filter((v) => v.categoryId === c.id);
          const results = computeResults(c.mode, opts, vs);
          const cm = await comments.list(c.id, 100);
          return {
            id: c.id,
            section: c.section === 'family' ? 'quien_es_mas_probable_que' : 'premios',
            title: c.title,
            description: c.description,
            votingMode: c.mode,
            phase: c.phase,
            candidates: opts.map((o) => ({
              label: o.label,
              isFamilyMember: o.memberId !== null,
              nominations: o.nominationCount,
              reasons: o.reasons,
            })),
            voters: countVoters(vs),
            results: results.filter((r) => r.voters > 0).map((r) => ({ rank: r.rank, label: r.option.label, score: r.display })),
            comments: cm.map((x) => ({ by: x.memberName, about: x.optionId ? opts.find((o) => o.id === x.optionId)?.label ?? null : null, text: x.body })),
          };
        }),
    );

    const body = {
      generatedAt: new Date().toISOString(),
      family: people.map((p) => p.name),
      categories: categoryData,
      myYearInData: questions
        .filter((q) => q.phase !== 'draft')
        .map((q) => ({
          question: q.prompt,
          type: q.kind,
          unit: q.unit || undefined,
          answers: answers
            .filter((a) => a.questionId === q.id && name.has(a.memberId))
            .map((a) => ({ member: name.get(a.memberId), value: q.kind === 'number' ? a.valueNum : q.kind === 'photo' ? '(foto)' : a.valueText })),
        })),
      music: songs.map((m) => ({
        member: m.name,
        minutesListened: m.minutes,
        topArtists: m.topArtists,
        topSongs: m.topSongs,
        topGenre: m.topGenre,
        funFact: m.note,
      })),
    };

    const download = new URL(req.url).searchParams.has('download');
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        ...(download ? { 'content-disposition': 'attachment; filename="familia-wrapped-datos.json"' } : {}),
      },
    });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
