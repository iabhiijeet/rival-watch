'use client';
import type { Change, Snapshot } from '@rivalwatch/shared';
import { ArrowUpRight, Lightbulb } from 'lucide-react';
import Image from 'next/image';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { diffLines } from '@/lib/diff';
import { cn, formatTime } from '@/lib/utils';
export function ChangeCard({
  change,
  competitorName,
  snapshot,
}: {
  change: Change;
  competitorName: string;
  snapshot?: Snapshot | undefined;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase',
                change.classification === 'significant'
                  ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  : change.classification === 'minor'
                    ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                    : 'bg-muted text-muted-foreground',
              )}
            >
              {change.classification}
            </span>
            <span className="text-xs font-medium">{competitorName}</span>
          </div>
          <time dateTime={change.detectedAt} className="text-xs text-muted-foreground">
            {formatTime(change.detectedAt)}
          </time>
        </div>
        <h2 className="pt-1 text-lg font-semibold">{change.summary}</h2>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <h3 className="text-xs font-semibold tracking-wide uppercase">Agent reasoning</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{change.reasoning}</p>
        </div>
        {change.impact && (
          <div>
            <h3 className="text-xs font-semibold tracking-wide uppercase">
              What this means for us
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{change.impact}</p>
          </div>
        )}
        {change.recommendation && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Lightbulb aria-hidden="true" className="size-4" />
              Recommended response
            </h3>
            <p className="mt-2 text-sm leading-6">{change.recommendation}</p>
          </div>
        )}
        <details open>
          <summary className="cursor-pointer text-xs font-medium">Before / after diff</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {(['before', 'after'] as const).map((side) => (
              <div key={side} className="min-w-0 overflow-hidden rounded-lg border">
                <h4 className="border-b bg-muted/50 px-3 py-2 text-xs font-medium capitalize">
                  {side}
                </h4>
                <pre
                  aria-label={`${side} diff`}
                  className="max-h-72 overflow-auto p-3 text-[11px] leading-6"
                >
                  {diffLines(change.diff, side).map((line, index) => (
                    <span
                      key={index}
                      className={cn(
                        'block min-h-6 whitespace-pre-wrap break-words',
                        line.changed &&
                          (side === 'before'
                            ? 'bg-red-500/10 text-red-800 dark:text-red-300'
                            : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'),
                      )}
                    >
                      {line.changed ? (side === 'before' ? '− ' : '+ ') : '  '}
                      {line.text}
                    </span>
                  ))}
                </pre>
              </div>
            ))}
          </div>
        </details>
        {snapshot?.screenshotUrl && (
          <details>
            <summary className="cursor-pointer text-xs font-medium">Captured screenshot</summary>
            <a href={snapshot.screenshotUrl} target="_blank" rel="noreferrer">
              <Image
                unoptimized
                src={snapshot.screenshotUrl}
                width={1280}
                height={800}
                className="mt-3 h-auto max-h-96 w-full rounded-lg border object-contain"
                alt={`${competitorName} page captured after the change`}
              />
            </a>
          </details>
        )}
        {snapshot && (
          <a
            href={snapshot.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary"
          >
            View source page
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </a>
        )}
      </CardContent>
    </Card>
  );
}
