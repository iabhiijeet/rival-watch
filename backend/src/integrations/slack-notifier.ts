import type { Change, Snapshot } from '@rivalwatch/shared';

import { AppError } from '../utils/app-error.js';

function escapeText(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export class SlackNotifier {
  constructor(
    private readonly webhookUrl: string | undefined,
    private readonly http: typeof fetch = fetch,
  ) {}

  async notify(change: Change, snapshot: Snapshot): Promise<'sent' | 'skipped'> {
    if (!this.webhookUrl) return 'skipped';
    const text = `${change.summary}\n${change.impact ?? change.reasoning}\nSuggested response: ${change.recommendation ?? 'Review the change.'}\nSource: ${snapshot.sourceUrl}`;
    const blocks: object[] = [
      { type: 'section', text: { type: 'mrkdwn', text: escapeText(text).slice(0, 2_900) } },
    ];
    if (snapshot.screenshotUrl)
      blocks.push({
        type: 'image',
        image_url: snapshot.screenshotUrl,
        alt_text: 'Competitor page capture',
      });
    const response = await this.http(this.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, blocks }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new AppError('Slack notification failed', 502, 'NOTIFICATION_FAILED');
    return 'sent';
  }
}
