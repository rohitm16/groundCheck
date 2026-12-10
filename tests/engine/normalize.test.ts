import { describe, expect, it } from 'vitest';
import {
  findBoundedMatches,
  foldHyphens,
  normalizeNumericTokens,
  normalizeText,
} from '../../src/engine/normalize';

describe('normalizeText', () => {
  it('handles empty and whitespace-only strings', () => {
    expect(normalizeText('')).toBe('');
    expect(normalizeText('   \n\t  ')).toBe('');
  });

  it('normalizes smart quotes, dashes, degree spacing, and whitespace', () => {
    const input = '  “Kestrel” Sensor — 2 °C\u00A0to\u00A08 °C; don’t freeze  ';
    expect(normalizeText(input)).toBe('"kestrel" sensor - 2°c to 8°c; don\'t freeze');
  });

  it('normalizes NFKC compatibility characters', () => {
    expect(normalizeText('９９．９５％')).toBe('99.95%');
  });
});

describe('normalizeNumericTokens', () => {
  it('removes thousands separators and normalizes currency/percent spacing', () => {
    expect(normalizeNumericTokens('$ 48,000 and 99.95 %')).toBe('$48000 and 99.95%');
    expect(normalizeNumericTokens('1,200,000 requests')).toBe('1200000 requests');
  });

  it('folds alphanumeric hyphens without affecting negative signs', () => {
    expect(foldHyphens('sev-1 hotfix on x86-64')).toBe('sev 1 hotfix on x86 64');
  });
});

describe('findBoundedMatches', () => {
  it('prevents substring false positives on numbers and words', () => {
    expect(findBoundedMatches('limit is 100 requests', '10')).toHaveLength(0);
    expect(findBoundedMatches('rating is 4.5 stars', '4')).toHaveLength(0);
    expect(findBoundedMatches('rating is 4.5 stars', '5')).toHaveLength(0);
    expect(findBoundedMatches('see the product catalog', 'cat')).toHaveLength(0);
  });

  it('matches exact bounded numbers and sentence-ending punctuation', () => {
    expect(findBoundedMatches('total cost is $444.', '$444')).toHaveLength(1);
    expect(findBoundedMatches('uptime guarantee is 99.95%.', '99.95%')).toHaveLength(1);
    expect(findBoundedMatches('valid for 10 days (10 max).', '10')).toHaveLength(2);
  });
});
