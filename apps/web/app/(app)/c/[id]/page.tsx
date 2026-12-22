'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { canNominate, MODE_INFO, SECTION_INFO, STAGE_INFO, stageOf, type CategoryDetail } from '@fw/shared';
import { BetPanel } from '@/components/BetPanel';
import { TitleLabel } from '@/components/CategoryCard';
import { Comments } from '@/components/Comments';
import { RankingMode } from '@/components/modes/RankingMode';
import { RatingMode } from '@/components/modes/RatingMode';
import { SwipeMode } from '@/components/modes/SwipeMode';
import { NominateFab, NominateSheet } from '@/components/NominateSheet';
import { ResultsList } from '@/components/ResultsList';
import { BackLink, Badge, ErrorBox, Loading, Notice } from '@/components/ui';
import { VoteBoard } from '@/components/VoteBoard';
import { useApi } from '@/lib/client';

export default function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<CategoryDetail>(`/api/categories/${id}`);
  const [nominating, setNominating] = useState(false);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { category, options, myVotes, myNominations, me } = data;
  const mode = MODE_INFO[category.mode];
  const revealed = category.phase === 'revealed';
  const stage = stageOf(data.betsLocked);
  const open = stage === 'pre' && !revealed;
  const nominable = open && canNominate(category);
  const modeProps = { category, options, myVotes, meId: me.id, onSaved: reload };
  // Al cambiar votos/opciones/apuesta desde el servidor, el tablero se reinicia con los datos nuevos.
  const boardKey = `${category.id}-${options.map((o) => o.id).join('.')}-${myVotes.map((v) => v.optionId).join('.')}-${data.myBet}`;

  return (
    <main className={nominable ? 'pb-24' : ''}>
      <BackLink href={category.section === 'family' ? '/mas-probable' : '/inicio'} />
      <header className="mb-2 mt-4">
        <span className="-ml-1 flex">
          <TitleLabel size="lg">{category.title}</TitleLabel>
        </span>
        {category.description && <p className="mt-3 text-white/60">{category.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>{SECTION_INFO[category.section].label}</Badge>
          <Badge tone={revealed ? 'blue' : open ? 'green' : 'default'}>{revealed ? 'Revelada' : STAGE_INFO[stage].label}</Badge>
          {open && category.mode !== 'vote' && <Badge>{mode.label} · {mode.help}</Badge>}
        </div>
      </header>

      {revealed ? (
        data.results && (
          <div className="mt-6">
            <ResultsList results={data.results} voters={data.voters} />
          </div>
        )
      ) : (
        <>
          {!open && (
            <div className="my-4">
              <Notice>Empezó la fiesta: esta categoría está cerrada. Los resultados se revelan en la pantalla de la fiesta.</Notice>
            </div>
          )}

          {options.length === 0 ? (
            <div className="mt-6">
              <Notice>{nominable ? 'Todavía no hay nominaciones. ¡Toca el + para nominar la primera!' : 'Todavía no hay candidatos.'}</Notice>
            </div>
          ) : category.mode === 'vote' ? (
            <div className="mt-4">
              <VoteBoard
                key={boardKey}
                category={category}
                options={options}
                myVotes={myVotes}
                myBet={data.myBet}
                meId={me.id}
                open={open}
                betsOpen={!data.betsLocked}
                onSaved={reload}
              />
            </div>
          ) : (
            <div className="mt-4 space-y-6">
              <BetPanel
                key={`${category.id}-${data.myBet}`}
                targetKind="category"
                targetId={category.id}
                myBet={data.myBet}
                locked={data.betsLocked}
                candidates={options.map((o) => ({ id: o.id, label: o.label, emoji: o.memberEmoji, color: o.memberColor, photo: o.memberPhoto, imageUrl: o.imageUrl }))}
              />
              {open && category.mode === 'ranking' && <RankingMode key={`ranking-${options.length}`} {...modeProps} />}
              {open && category.mode === 'swipe' && <SwipeMode key="swipe" {...modeProps} />}
              {open && category.mode === 'rating' && <RatingMode key="rating" {...modeProps} />}
            </div>
          )}
        </>
      )}

      {category.allowComments && (
        <div className="mt-10">
          <Comments categoryId={category.id} meId={me.id} options={options} />
        </div>
      )}

      {nominable && <NominateFab onClick={() => setNominating(true)} />}
      {nominating && (
        <NominateSheet
          category={category}
          options={options}
          myNominations={myNominations}
          onClose={() => setNominating(false)}
          onChange={reload}
        />
      )}
    </main>
  );
}
