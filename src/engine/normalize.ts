/**
 * Deterministic text normalization and boundary-safe matching helpers.
 * No external dependencies; portable across browser, Vitest, and future CLI/API tools.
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

/**
 * Strips thousands commas, normalizes spacing around % and $, folds exact trailing
 * ".00" on dollar currency values ($48,000.00 -> $48000), and collapses spaced unary
 * negative signs ("- 25%" -> "-25%", "− 25%" -> "-25%") unless preceded by a numeric/unit
 * range start ("2°c - 8°c", "10% - 25%").
 */
export function normalizeNumericTokens(normalized: string): string {
  if (!normalized) {
    return '';
  }

  return normalized
    .replace(/(?<=\d),(?=\d{3}\b)/g, '')
    .replace(/(?<=\d)\s+%/g, '%')
    .replace(/\$\s+(?=\d)/g, '$')
    .replace(/\u2212\s*(?=\$?\d)/g, '-')
    .replace(/(\S*)([ \t]*)-\s+(?=\$?\d)/g, (full, prevToken: string, ws: string) => {
      if (/\d(?:°[cf]?|%)?$/i.test(prevToken)) {
        return full;
      }
      return `${prevToken}${ws}-`;
    })
    .replace(/(\$\d+)\.00(?![0-9])/g, '$1')
    .replace(/\b(\d+)\.00(?=\s*(?:dollars?|usd)\b)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function foldHyphens(normalized: string): string {
  return normalized.replace(/(?<=[a-z0-9])-(?=[a-z0-9])/g, ' ');
}

export function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function splitIntoSentences(text: string): string[] {
  if (!text) {
    return [];
  }
  return text
    .split(/[?!;\n]+|\.(?!\d)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface TextMatchSpan {
  index: number;
  length: number;
  matchedText: string;
}

/**
 * Finds occurrences of `needle` inside `haystack` with strict alphanumeric, sign,
 * and decimal boundaries:
 * - "25%" does NOT match ".25%", "-25%", "125%", or "25.5%"
 * - "10" does NOT match "100" or "10.5"
 * - "4" does NOT match "4.5"
 * - "cat" does NOT match "catalog"
 * - Sentence-ending punctuation like "$444." or "99.95%." still matches.
 */
export function findBoundedMatches(haystack: string, needle: string): TextMatchSpan[] {
  if (!haystack || !needle) {
    return [];
  }

  const firstChar = needle.charAt(0);
  const lastChar = needle.charAt(needle.length - 1);

  let prefixBoundary = '';
  if (/[0-9]/.test(firstChar)) {
    prefixBoundary = '(?<![a-z0-9.\\-\\u2212$€£¥₹])';
  } else if (/[a-z]/i.test(firstChar)) {
    prefixBoundary = '(?<![a-z0-9])';
  } else if (firstChar === '$') {
    prefixBoundary = '(?<![a-z0-9$\\-\\u2212])';
  }

  let suffixBoundary = '';
  if (/[0-9]/.test(lastChar)) {
    suffixBoundary = '(?![a-z0-9]|\\.[0-9])';
  } else if (/[a-z]/i.test(lastChar)) {
    suffixBoundary = '(?![a-z0-9])';
  }

  const pattern = new RegExp(`${prefixBoundary}${escapeRegex(needle)}${suffixBoundary}`, 'g');
  const isNumericOrCurrencyStart = /[0-9$]/.test(firstChar);
  const matches: TextMatchSpan[] = [];

  for (const match of haystack.matchAll(pattern)) {
    if (typeof match.index === 'number') {
      if (isNumericOrCurrencyStart) {
        const before = haystack.slice(0, match.index);
        const spacedSignMatch = before.match(/(?:\S+\s+)?[-\u2212]\s+$/);
        if (spacedSignMatch) {
          const precedingToken = before.replace(/[-\u2212]\s+$/, '').trimEnd().split(/\s+/).pop() ?? '';
          if (!/\d(?:°[cf]?|%)?$/i.test(precedingToken)) {
            continue;
          }
        }
      }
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
