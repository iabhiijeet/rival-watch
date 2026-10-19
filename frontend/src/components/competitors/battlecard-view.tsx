'use client';
import { strategistResultSchema } from '@rivalwatch/shared';
import Link from 'next/link';
import { z } from 'zod';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/view-state';
import { useBattlecards, useCompetitors } from '@/hooks/use-intelligence';
import { errorMessage, formatTime } from '@/lib/utils';
const sourcesSchema = z.object({ sources: z.array(z.url({ protocol: /^https?$/ })).optional() });
export function BattlecardView({ competitorId }: { competitorId?: string | undefined }) {
  const cards = useBattlecards();
  const competitors = useCompetitors();
  const visible = cards.data?.filter((card) => !competitorId || card.competitorId === competitorId);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-primary uppercase">
          Ready for the conversation
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Competitor battlecards</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Living strategy, refreshed as significant changes arrive.
        </p>
      </div>
      {cards.isPending || competitors.isPending ? (
        <LoadingState />
      ) : cards.error || competitors.error ? (
        <ErrorState
          message={errorMessage(cards.error ?? competitors.error)}
          retry={() => {
            void cards.refetch();
            void competitors.refetch();
          }}
        />
      ) : !visible?.length ? (
        <EmptyState
          title="No battlecard yet"
          detail="A significant change triggers research and creates a strategy for this competitor."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visible.map((card) => {
            const strategy = strategistResultSchema.strip().safeParse(card.content);
            const sources = sourcesSchema.safeParse(card.content);
            const competitor = competitors.data?.find((item) => item.id === card.competitorId);
            return (
              <Card key={card.id}>
                <CardHeader>
                  <CardTitle>
                    <Link href={`/battlecards/${card.competitorId}`} className="hover:text-primary">
                      {competitor?.name ?? 'Competitor'}
                    </Link>
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Updated <time dateTime={card.generatedAt}>{formatTime(card.generatedAt)}</time>
                  </p>
                </CardHeader>
                <CardContent className="space-y-5">
                  {strategy.success ? (
                    <>
                      <div>
                        <h3 className="text-xs font-semibold uppercase">What this means for us</h3>
                        <p className="mt-2 text-sm leading-6 text-muted-foreground">
                          {strategy.data.whatThisMeans}
                        </p>
                      </div>
                      <div className="rounded-lg bg-primary/5 p-4">
                        <h3 className="text-xs font-semibold text-primary uppercase">
                          Suggested response
                        </h3>
                        <p className="mt-2 text-sm leading-6">{strategy.data.recommendation}</p>
                      </div>
                    </>
                  ) : (
                    <ErrorState message="This battlecard has an unsupported format. Run a new check to regenerate it." />
                  )}
                  {sources.success && sources.data.sources?.length ? (
                    <div>
                      <h3 className="text-xs font-semibold uppercase">Sources</h3>
                      <ul className="mt-2 space-y-1">
                        {sources.data.sources.map((url) => (
                          <li key={url}>
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="break-all text-xs text-primary underline"
                            >
                              {url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
