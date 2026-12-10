import { describe, expect, it } from 'vitest';
import { evaluateExpectedFacts } from '../../src/engine/facts';
import type { ExpectedFact } from '../../src/types';

const sampleFacts: ExpectedFact[] = [
  {
    id: 'f1',
    label: 'Uptime SLA',
    canonical: '99.95%',
    acceptableVariations: ['99.95 percent'],
    required: true,
  },
  {
    id: 'f2',
    label: 'Credit tier',
    canonical: '25%',
    acceptableVariations: ['25 percent'],
    required: false,
  },
];

describe('evaluateExpectedFacts', () => {
  it('matches canonical facts and acceptable variations', () => {
    const res = evaluateExpectedFacts(
      'The enterprise tier guarantees 99.95 percent uptime and issues a 25% credit below 99.0% [DOC-1].',
      sampleFacts,
    );
    expect(res.matchedCount).toBe(2);
    expect(res.allRequiredMatched).toBe(true);
    expect(res.matchRate).toBe(1);
    expect(res.details[0]?.matchedVariant).toBe('99.95 percent');
  });

  it('handles empty response without throwing or matching', () => {
    const res = evaluateExpectedFacts('', sampleFacts);
    expect(res.matchedCount).toBe(0);
    expect(res.allRequiredMatched).toBe(false);
    expect(res.matchRate).toBe(0);
  });

  it('returns null matchRate when expectedFacts is empty', () => {
    const res = evaluateExpectedFacts('Some answer', []);
    expect(res.totalFacts).toBe(0);
    expect(res.matchRate).toBeNull();
    expect(res.allRequiredMatched).toBe(true);
  });

  it('prevents numeric substring false positives (e.g., 10 vs 100, 25 vs 250)', () => {
    const facts: ExpectedFact[] = [
      {
        id: 'f-num',
        label: 'Timeout',
        canonical: '10 minutes',
        acceptableVariations: ['10 min'],
        required: true,
      },
    ];
    const res = evaluateExpectedFacts('Jobs time out after 100 minutes [DOC-1].', facts);
    expect(res.matchedCount).toBe(0);
    expect(res.allRequiredMatched).toBe(false);
  });

  it('catches explicit negation false positives while permitting legitimate negative facts', () => {
    const resNegated = evaluateExpectedFacts(
      'The SLA does not guarantee 99.95% uptime; it offers a 25% credit [DOC-1].',
      sampleFacts,
    );
    expect(resNegated.details[0]?.matched).toBe(false);
    expect(resNegated.details[0]?.negatedMatchDetected).toBe(true);
    expect(resNegated.details[1]?.matched).toBe(true);

    const negativePolicyFact: ExpectedFact[] = [
      {
        id: 'f-refund',
        label: 'Post-window policy',
        canonical: 'no prorated refunds',
        acceptableVariations: ['does not offer prorated refunds'],
        required: true,
      },
    ];
    const resLegitNegative = evaluateExpectedFacts(
      'After 14 days, Northwind provides no prorated refunds [DOC-1].',
      negativePolicyFact,
    );
    expect(resLegitNegative.allRequiredMatched).toBe(true);
    expect(resLegitNegative.details[0]?.matched).toBe(true);
  });
});
