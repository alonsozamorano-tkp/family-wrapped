'use client';

import { useParams } from 'next/navigation';
import { MODE_INFO, PHASE_INFO, SECTION_INFO, type CategoryDetail } from '@fw/shared';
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
  const modeProps = { category, options, myVotes, meId: me.id, onSaved: reload };

  return (
    <main>
      <BackLink href={category.section === 'family' ? '/mas-probable' : '/inicio'} />
      <header className="mb-6 mt-4">
        <span className="text-6xl">{category.emoji}</span>
        <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight">{category.title}</h1>
        {category.description && <p className="mt-2 text-white/60">{category.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>{SECTION_INFO[category.section].emoji} {SECTION_INFO[category.section].label}</Badge>
          <Badge tone="blue">{PHASE_INFO[category.phase].label}</Badge>
          {category.phase === 'voting' && (
            <Badge>
              {mode.emoji} {mode.label} · {mode.help}
            </Badge>
          )}
        </div>
      </header>

      {category.phase !== 'revealed' && (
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

      {category.phase === 'nominating' && (
        <NominatePanel category={category} options={options} myNominations={myNominations} onChange={reload} />
      )}

      {category.phase === 'voting' && (
        <>
          {/* key: si el admin cambia el modo, el componente se reinicia */}
          {category.mode === 'vote' && <VoteMode key="vote" {...modeProps} />}
          {category.mode === 'ranking' && <RankingMode key="ranking" {...modeProps} />}
          {category.mode === 'swipe' && <SwipeMode key="swipe" {...modeProps} />}
          {category.mode === 'rating' && <RatingMode key="rating" {...modeProps} />}
        </>
      )}

      {category.phase === 'closed' && (
        <Notice>
          🔒 La votación está cerrada. {myVotes.length > 0 ? 'Tus votos quedaron guardados. ' : ''}Los resultados se revelan en
          la fiesta.
        </Notice>
      )}

      {category.phase === 'revealed' && data.results && <ResultsList results={data.results} voters={data.voters} />}

      {category.allowComments && <Comments categoryId={category.id} meId={me.id} options={options} />}
    </main>
  );
}
