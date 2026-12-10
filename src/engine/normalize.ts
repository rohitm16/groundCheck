/**
 * Deterministic text normalization and boundary-safe matching helpers.
 * No external dependencies; designed to remain portable across browser, Vitest, and future CLI/API tools.
 */

export function normalizeText(input: string): string {
  if (!input) {
    return '';
  }

  return input
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\s*°\s*/g, '°')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeNumericTokens(normalized: string): string {
  if (!normalized) {
    return '';
  }

  return normalized
    .replace(/(?<=\d),(?=\d{3}\b)/g, '')
    .replace(/(?<=\d)\s+%/g, '%')
    .replace(/\$\s+(?=\d)/g, '$')
    .replace(/\s+/g, ' ')
    .trim();
}

export function foldHyphens(normalized: string): string {
  return normalized.replace(/(?<=[a-z0-9])-(?=[a-z0-9])/g, ' ');
}

export function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface TextMatchSpan {
  index: number;
  length: number;
  matchedText: string;
}

/**
 * Finds occurrences of `needle` inside `haystack` with alphanumeric and decimal boundaries
 * so "10" does not match "100", "4" does not match "4.5", and "cat" does not match "catalog",
 * while still allowing sentence-ending punctuation like "$444." or "99.95%." to match.
 */
export function findBoundedMatches(haystack: string, needle: string): TextMatchSpan[] {
  if (!haystack || !needle) {
    return [];
  }

  const firstChar = needle.charAt(0);
  const lastChar = needle.charAt(needle.length - 1);

  let prefixBoundary = '';
  if (/[0-9]/.test(firstChar)) {
    prefixBoundary = '(?<![a-z0-9]|[0-9]\\.)';
  } else if (/[a-z]/i.test(firstChar)) {
    prefixBoundary = '(?<![a-z0-9])';
  } else if (firstChar === '$') {
    prefixBoundary = '(?<![a-z0-9$])';
  }

  let suffixBoundary = '';
  if (/[0-9]/.test(lastChar)) {
    suffixBoundary = '(?![a-z0-9]|\\.[0-9])';
  } else if (/[a-z]/i.test(lastChar)) {
    suffixBoundary = '(?![a-z0-9])';
  }

  const pattern = new RegExp(`${prefixBoundary}${escapeRegex(needle)}${suffixBoundary}`, 'g');
  const matches: TextMatchSpan[] = [];

  for (const match of haystack.matchAll(pattern)) {
    if (typeof match.index === 'number') {
      matches.push({
        index: match.index,
        length: match[0].length,
        matchedText: match[0],
      });
    }
  }

  return matches;
}

export function extractSnippet(text: string, index: number, length: number, radius = 32): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + length + radius);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}
