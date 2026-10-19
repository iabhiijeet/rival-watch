export function diffLines(patch: string, side: 'before' | 'after') {
  return patch
    .split('\n')
    .filter(
      (line) =>
        !/^(---|\+\+\+|@@|Index:|===)/.test(line) &&
        !(side === 'before' ? line.startsWith('+') : line.startsWith('-')),
    )
    .map((line) => ({
      text: line.replace(/^[ +-]/, ''),
      changed: side === 'before' ? line.startsWith('-') : line.startsWith('+'),
    }));
}
