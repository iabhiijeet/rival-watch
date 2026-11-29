import type { Change } from '@rivalwatch/shared';

export function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function changesCsv(changes: Change[]): string {
  const header = [
    'detectedAt',
    'competitorId',
    'pageId',
    'classification',
    'summary',
    'reasoning',
    'impact',
    'recommendation',
  ];
  const rows = changes.map((change) =>
    [
      change.detectedAt,
      change.competitorId,
      change.pageId,
      change.classification,
      change.summary,
      change.reasoning,
      change.impact,
      change.recommendation,
    ]
      .map(escapeCsv)
      .join(','),
  );
  return [header.join(','), ...rows].join('\r\n');
}

export function downloadText(filename: string, content: string, mime = 'text/csv') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
