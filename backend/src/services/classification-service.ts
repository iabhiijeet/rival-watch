import {
  type ClassifierResult,
  classifierResultSchema,
  type DiffResult,
  type PageKind,
} from '@rivalwatch/shared';

import type { LlmService } from '../llm/llm-service.js';
import type { TraceContext } from './event-bus.js';

export function parseClassification(value: unknown): ClassifierResult {
  return classifierResultSchema.parse(value);
}

export function mockClassification(diff: DiffResult, kind: PageKind): ClassifierResult {
  if (!diff.hasChanges)
    return {
      classification: 'noise',
      reasoning: 'No meaningful content changed after whitespace normalization.',
    };
  if (diff.truncated)
    return {
      classification: 'minor',
      reasoning:
        'The diff is incomplete; review the full snapshots before drawing a strategic conclusion.',
    };
  const changedText = diff.patch
    .split('\n')
    .filter((line) => /^[+-](?![+-])/.test(line))
    .join('\n');
  const noiseOnly = changedText
    .split('\n')
    .filter(Boolean)
    .every((line) => /copyright|last updated|page views|visitors today/i.test(line));
  if (noiseOnly)
    return {
      classification: 'noise',
      reasoning: 'Only volatile counters, timestamps, or copyright text changed.',
    };
  if (
    /\$\d|€\d|£\d|enterprise|free tier|deprecat|launch|security|soc 2|hiring|engineer/i.test(
      changedText,
    ) ||
    kind === 'pricing'
  ) {
    return {
      classification: 'significant',
      reasoning: `A substantive ${kind} change affects pricing, product capabilities, trust, or hiring signals.`,
    };
  }
  return {
    classification: 'minor',
    reasoning:
      'Visible copy changed without a clear pricing, product, or market-positioning signal.',
  };
}

export class ClassificationService {
  constructor(private readonly llm: LlmService) {}

  async classify(
    diff: DiffResult,
    kind: PageKind,
    context: TraceContext,
  ): Promise<ClassifierResult> {
    const mocked = mockClassification(diff, kind);
    if (!diff.hasChanges) return mocked;
    return this.llm.structured(
      classifierResultSchema,
      'Classify the competitor page diff as noise, minor, or significant. Explain the evidence. Cosmetic changes are noise; business-impacting changes are significant. An incomplete diff is not sufficient evidence of strategic impact.',
      { kind, diff },
      mocked,
      context,
    );
  }
}
