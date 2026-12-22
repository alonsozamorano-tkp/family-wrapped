// Todo lo que respondió la familia, en un objeto fácil de leer (para el admin y para Claude).
import { categories, comments, members, music, options, profile, votes } from '@fw/db';
import { computeResults, countVoters } from '@fw/shared';

export async function buildExport() {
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
          section: c.section === 'family' ? 'quien_es_mas_probable_que' : 'premios',
          title: c.title,
          description: c.description || undefined,
          votingMode: c.mode,
          candidates: opts.map((o) => ({
            label: o.label,
            isFamilyMember: o.memberId !== null,
            nominations: o.nominationCount,
            reasons: o.reasons.length ? o.reasons : undefined,
          })),
          voters: countVoters(vs),
          results: results.filter((r) => r.voters > 0).map((r) => ({ rank: r.rank, label: r.option.label, score: r.display })),
          comments: cm.length
            ? cm.map((x) => ({ by: x.memberName, about: x.optionId ? opts.find((o) => o.id === x.optionId)?.label ?? undefined : undefined, text: x.body }))
            : undefined,
        };
      }),
  );

  return {
    generatedAt: new Date().toISOString(),
    family: people.map((p) => p.name),
    categories: categoryData,
    // Las preguntas de foto no se envían: Claude solo trabaja con texto.
    myYearInData: questions
      .filter((q) => q.phase !== 'draft' && q.kind !== 'photo')
      .map((q) => ({
        question: q.prompt,
        type: q.kind,
        unit: q.unit || undefined,
        answers: answers
          .filter((a) => a.questionId === q.id && name.has(a.memberId))
          .map((a) => ({ member: name.get(a.memberId), value: q.kind === 'number' ? a.valueNum : a.valueText })),
      })),
    music: songs.map((m) => ({
      member: m.name,
      minutesListened: m.minutes,
      topArtists: m.topArtists,
      topSongs: m.topSongs,
      topGenre: m.topGenre || undefined,
      funFact: m.note || undefined,
    })),
  };
}
