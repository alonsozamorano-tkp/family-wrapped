'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { canNominate, MODE_INFO, POINTS, stageOf, type CategoryDetail, type OptionItem } from '@fw/shared';
import { BetButton, BetStrip, useCategoryBet } from '@/components/BetStrip';
import { TitleLabel } from '@/components/CategoryCard';
import { RankingMode } from '@/components/modes/RankingMode';
import { RatingMode } from '@/components/modes/RatingMode';
import { SwipeMode } from '@/components/modes/SwipeMode';
import { NominateFab, NominateSheet } from '@/components/NominateSheet';
import { NominationPreviewProvider, POOP_ICON, SUPER_ICON } from '@/components/NominationPreview';
import { ResultsList } from '@/components/ResultsList';
import { BackLink, ErrorBox, Loading, Notice } from '@/components/ui';
import { VoteBoard } from '@/components/VoteBoard';
import { useApi } from '@/lib/client';

/**
 * Tinder, Ranking y Estrellas: arriba "Tu apuesta" y, en cada candidato, un botón "Apostar"
 * separado de la forma de votar (para que nunca se confunda apostar con votar).
 */
function OtherModes({ data, open, onSaved }: { data: CategoryDetail; open: boolean; onSaved: () => void }) {
  const { category, options, myVotes, me } = data;
  const betsOpen = !data.betsLocked;
  const { bet, placeBet, busy, error } = useCategoryBet(category.id, data.myBet);
  const renderBet = betsOpen
    ? (o: OptionItem, small?: boolean) => <BetButton option={o} bet={bet} busy={busy} onBet={placeBet} small={small} />
    : undefined;
  const props = { category, options, myVotes, meId: me.id, onSaved, renderBet };
  return (
    <div className="space-y-6">
      <BetStrip
        option={options.find((o) => o.id === bet)}
        betsOpen={betsOpen}
        busy={busy}
        onClear={() => placeBet(null)}
        hint={`Toca “Apostar” en un candidato (no es tu voto). Si aciertas, +${POINTS.bet} puntos.`}
      />
      {error && <Notice tone="red">{error}</Notice>}
      {open ? (
        <>
          {category.mode === 'swipe' && <SwipeMode {...props} />}
          {category.mode === 'ranking' && <RankingMode {...props} />}
          {category.mode === 'rating' && <RatingMode {...props} />}
        </>
      ) : (
        betsOpen && (
          <ul className="space-y-2">
            {options.map((o) => (
              <li key={o.id} className="flex items-center gap-3 rounded-[14px] bg-white/[0.06] p-2.5">
                <span className="min-w-0 flex-1 truncate font-bold">{o.label}</span>
                {renderBet?.(o, true)}
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

export default function CategoryPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<CategoryDetail>(`/api/categories/${id}`);
  const [nominating, setNominating] = useState(false);
  // Opciones nuevas desde la última visita: se fijan con la primera carga (al votar no desaparecen)
  const [newIds, setNewIds] = useState<number[] | null>(null);
  useEffect(() => {
    if (data && newIds === null) setNewIds(data.newOptionIds ?? []);
  }, [data, newIds]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { category, options, myVotes, myNominations, me } = data;
  const mode = MODE_INFO[category.mode];
  const revealed = category.phase === 'revealed';
  const stage = stageOf(data.betsLocked);
  const open = stage === 'pre' && !revealed;
  const nominable = open && canNominate(category);
  // Al cambiar votos/opciones/apuesta desde el servidor, el tablero se reinicia con los datos nuevos.
  const boardKey = `${category.id}-${options.map((o) => o.id).join('.')}-${myVotes.map((v) => v.optionId).join('.')}-${data.myBet}`;

  return (
    <main className={nominable ? 'pb-24' : ''}>
      <BackLink href="/premios" />
      <header className="mb-2 mt-4">
        <span className="-ml-1 flex">
          <TitleLabel size="lg">{category.title}</TitleLabel>
        </span>
        {open && category.mode !== 'vote' && <p className="mt-3 text-sm text-white/55">{mode.help}</p>}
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

          {open && (newIds?.length ?? 0) > 0 && (
            <div className="fw-anim-border mt-4 rounded-[18px] p-[2px]">
              <div className="flex items-center gap-3 rounded-[16px] bg-black px-4 py-3">
                <span className="text-2xl">🆕</span>
                <p className="text-sm">
                  <b>
                    {newIds!.length === 1 ? 'Se agregó 1 opción nueva' : `Se agregaron ${newIds!.length} opciones nuevas`}
                  </b>{' '}
                  desde tu última visita.
                  {myVotes.length > 0 ? ' Ya votaste: revísalas por si quieres cambiar tu voto.' : ' Están marcadas con “Nueva”.'}
                </p>
              </div>
            </div>
          )}

          <NominationPreviewProvider initial={data.reactions} meId={me.id} myNominations={myNominations}>
          {options.some((o) => !(o.memberId !== null && o.createdBy === null)) && (
            <p className="mt-4 text-xs text-white/50">
              ¡Califica las nominaciones para saber quién sabe nominar y quién no! Toca una tarjeta y dale {SUPER_ICON} super like o {POOP_ICON} caca.
            </p>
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
                newIds={newIds ?? []}
              />
            </div>
          ) : (
            <div className="mt-4">
              <OtherModes key={`${category.id}-${data.myBet}-${options.length}`} data={data} open={open} onSaved={reload} />
            </div>
          )}
          </NominationPreviewProvider>
        </>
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
