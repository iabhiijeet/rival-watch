import { createTwoFilesPatch, diffLines } from 'diff';

import type { DiffResult } from '../shared/index.js';

export function normalizeContent(content: string): string {
  return content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/[\t ]+/g, ' '))
    .filter(Boolean)
    .join('\n');
}

export function diffContent(before: string, after: string): DiffResult {
  const oldText = normalizeContent(before);
  const newText = normalizeContent(after);
  if (oldText === newText)
    return { hasChanges: false, patch: '', addedLines: 0, removedLines: 0, truncated: false };
  // Bound the diff algorithm as well as model context. Full originals remain in immutable snapshots.
  const changes =
    oldText.length + newText.length <= 200_000
      ? diffLines(oldText, newText, { timeout: 1_000, maxEditLength: 2_000 })
      : undefined;
  if (!changes) {
    return {
      hasChanges: true,
      addedLines: null,
      removedLines: null,
      truncated: true,
      patch: `Diff exceeded analysis limits; inspect the stored snapshots.\nBEFORE EXCERPT:\n${oldText.slice(0, 4_000)}\nAFTER EXCERPT:\n${newText.slice(0, 4_000)}`,
    };
  }
  const patch = createTwoFilesPatch('previous', 'current', oldText, newText, '', '', {
    context: 3,
  });
  return {
    hasChanges: true,
    patch: patch.slice(0, 24_000),
    addedLines: changes.filter((part) => part.added).reduce((total, part) => total + part.count, 0),
    removedLines: changes
      .filter((part) => part.removed)
      .reduce((total, part) => total + part.count, 0),
    truncated: patch.length > 24_000,
  };
}
