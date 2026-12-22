'use client';

import { useParams } from 'next/navigation';
import { canNominate, MODE_INFO, SECTION_INFO, STAGE_INFO, stageOf, type CategoryDetail } from '@fw/shared';
import { BetPanel } from '@/components/BetPanel';
import { Comments } from '@/components/Comments';
import { RankingMode } from '@/components/modes/RankingMode';
import { RatingMode } from '@/components/modes/RatingMode';
import { SwipeMode } from '@/components/modes/SwipeMode';
import { VoteMode } from '@/components/modes/VoteMode';
import { NominatePanel } from '@/components/NominatePanel';
import { ResultsList } from '@/components/ResultsList';
import { BackLink, Badge, ErrorBox, Loading, Notice } from '@/components/ui';
import { useApi } from '@/lib/client';

export default function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<CategoryDetail>(`/api/categories/${id}`);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { category, options, myVotes, myNominations, me } = data;
  const mode = MODE_INFO[category.mode];
  const revealed = category.phase === 'revealed';
  const stage = stageOf(data.betsLocked);
  const open = stage === 'pre' && !revealed;
  const nominable = canNominate(category);
  const modeProps = { category, options, myVotes, meId: me.id, onSaved: reload };

  return (
    <main>
      <BackLink href={category.section === 'family' ? '/mas-probable' : '/inicio'} />
      <header className="mb-6 mt-4">
        <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight">{category.title}</h1>
        {category.description && <p className="mt-2 text-white/60">{category.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>{SECTION_INFO[category.section].label}</Badge>
          <Badge tone={revealed ? 'blue' : open ? 'green' : 'default'}>{revealed ? 'Revelada' : STAGE_INFO[stage].label}</Badge>
          {open && <Badge>{mode.label} · {mode.help}</Badge>}
        </div>
      </header>

      {!revealed && (
        <div className="mb-6">
          <BetPanel
            key={`${category.id}-${data.myBet}`}
            targetKind="category"
            targetId={category.id}
            myBet={data.myBet}
            locked={data.betsLocked}
            candidates={options.map((o) => ({ id: o.id, label: o.label, emoji: o.memberEmoji, color: o.memberColor, photo: o.memberPhoto, imageUrl: o.imageUrl }))}
          />
        </div>
      )}

      {open && (
        <div className="space-y-8">
          {nominable && (
            <section className="space-y-3">
              <h2 className="text-xl font-black">Nomina</h2>
              <NominatePanel category={category} options={options} myNominations={myNominations} onChange={reload} />
            </section>
          )}
          <section className="space-y-3">
            {nominable && <h2 className="text-xl font-black">Vota</h2>}
            {nominable && options.length > 0 && (
              <p className="text-sm text-white/55">Pueden seguir llegando nominaciones: vuelve antes de la fiesta para ver las nuevas.</p>
            )}
            {options.length === 0 ? (
              <Notice>Todavía no hay nominaciones. ¡Sé el primero en nominar!</Notice>
            ) : (
              <>
                {/* key: si el admin cambia el modo, el componente se reinicia */}
                {category.mode === 'vote' && <VoteMode key="vote" {...modeProps} />}
                {category.mode === 'ranking' && <RankingMode key={`ranking-${options.length}`} {...modeProps} />}
                {category.mode === 'swipe' && <SwipeMode key="swipe" {...modeProps} />}
                {category.mode === 'rating' && <RatingMode key="rating" {...modeProps} />}
              </>
            )}
          </section>
        </div>
      )}

      {!open && !revealed && (
        <Notice>
          Empezó la fiesta: esta categoría está cerrada. {myVotes.length > 0 ? 'Tus votos quedaron guardados. ' : ''}Los resultados
          se revelan en la pantalla de la fiesta.
        </Notice>
      )}

      {revealed && data.results && <ResultsList results={data.results} voters={data.voters} />}

      {category.allowComments && <Comments categoryId={category.id} meId={me.id} options={options} />}
    </main>
  );
}
