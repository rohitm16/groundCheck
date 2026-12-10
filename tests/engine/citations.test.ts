import { describe, expect, it } from 'vitest';
import { evaluateCitations, extractCitations } from '../../src/engine/citations';

describe('extractCitations & evaluateCitations', () => {
  const validDocs = ['DOC-1', 'DOC-2', 'POLICY-A'];

  it('extracts single, grouped bracketed, and parenthetical citations cleanly', () => {
    const text =
      'Base cost is $30 [DOC-1], discount is 10% [DOC-1, DOC-2], and rule applies (POLICY-A).';
    expect(extractCitations(text, validDocs)).toEqual(['DOC-1', 'DOC-2', 'POLICY-A']);
  });

  it('ignores normal prose inside parentheses', () => {
    const text = 'The policy (see annual summary) requires 14 days notice (non-refundable) [DOC-1].';
    const res = evaluateCitations(text, validDocs, ['DOC-1']);
    expect(res.extractedCitations).toEqual(['DOC-1']);
    expect(res.invalidCitations).toEqual([]);
    expect(res.citationValidityRate).toBe(1);
    expect(res.citationCoverageRate).toBe(1);
  });

  it('flags hallucinated/invalid document IDs while preserving valid ones', () => {
    const text = 'Contract is $9,000,000 [DOC-999] with addendum [DOC-1] and (SRC-42).';
    const res = evaluateCitations(text, validDocs, ['DOC-1', 'DOC-2']);
    expect(res.validCitations).toEqual(['DOC-1']);
    expect(res.invalidCitations).toEqual(['DOC-999', 'SRC-42']);
    expect(res.citationValidityRate).toBeCloseTo(1 / 3);
    expect(res.citationCoverageRate).toBe(0.5);
    expect(res.missingExpectedCitations).toEqual(['DOC-2']);
  });

  it('returns null validityRate and 0 coverage when citations are missing', () => {
    const res = evaluateCitations('The uptime is 99.95%.', validDocs, ['DOC-1']);
    expect(res.extractedCitations).toEqual([]);
    expect(res.citationValidityRate).toBeNull();
    expect(res.citationCoverageRate).toBe(0);
    expect(res.missingExpectedCitations).toEqual(['DOC-1']);
  });

  it('normalizes case against canonical valid document IDs', () => {
    const res = evaluateCitations('Confirmed in [doc-1] and [policy-a].', validDocs, ['DOC-1']);
    expect(res.validCitations).toEqual(['DOC-1', 'POLICY-A']);
    expect(res.matchedExpectedCitations).toEqual(['DOC-1']);
  });
});
