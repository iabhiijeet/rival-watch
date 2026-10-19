import type { Competitor } from '@rivalwatch/shared';
import { ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { brandAppearance } from '@/lib/brand';
export function CompetitorCard({
  competitor,
  pageCount,
}: {
  competitor: Competitor;
  pageCount: number;
}) {
  const { logo, color } = brandAppearance(competitor.brand);
  return (
    <Card className="overflow-hidden">
      <div className="h-1" style={{ backgroundColor: color }} />
      <CardHeader>
        <div className="flex items-center justify-between">
          <span
            className="grid size-10 place-items-center overflow-hidden rounded-xl bg-muted font-semibold"
            style={{ color }}
          >
            {logo ? (
              <Image unoptimized src={logo} alt="" width={40} height={40} />
            ) : (
              competitor.name.slice(0, 2).toUpperCase()
            )}
          </span>
          <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
            Tracking
          </span>
        </div>
        <h3 className="pt-2 font-semibold">{competitor.name}</h3>
        <a
          href={competitor.websiteUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
        >
          {new URL(competitor.websiteUrl).hostname}
          <ArrowUpRight aria-hidden="true" className="size-3" />
        </a>
      </CardHeader>
      <CardContent>
        <p className="min-h-12 text-xs leading-5 text-muted-foreground">
          {competitor.description ?? 'No description available yet.'}
        </p>
        <div className="mt-4 flex justify-between border-t pt-4 text-xs">
          <span className="text-muted-foreground">{pageCount} tracked pages</span>
          <Link href={`/battlecards/${competitor.id}`} className="font-medium text-primary">
            View battlecard →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
