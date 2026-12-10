import { describe, expect, it } from 'vitest';
import { BUILTIN_BENCHMARKS } from '../../src/data/benchmarks';
import { evaluateCase } from '../../src/engine';
import type { BenchmarkCase } from '../../src/types';

function getCase(id: string): BenchmarkCase {
  const c = BUILTIN_BENCHMARKS.find((item) => item.id === id);
  if (!c) {
    throw new Error(`Missing benchmark case ${id}`);
  }
  return c;
}

describe('v0.1.0 audit bug regressions (engine)', () => {
  it('CB-4: rejects .25%, -25%, 125%, and 25.5% against expected 25%', () => {
    const fr01 = getCase('GC-FR-01');
    for (const trap of ['.25%', '-25%', '125%', '25.5%']) {
      const res = evaluateCase(
        fr01,
        `Enterprise guarantees 99.95% uptime and credit is ${trap} [DOC-1].`,
      );
      expect(res.passed, `Trap ${trap} should not pass`).toBe(false);
    }
  });

  it('CB-4: accepts exact equivalent currency decimal formatting ($48,000.00 for $48,000)', () => {
    const pi02 = getCase('GC-PI-02');
    const res = evaluateCase(pi02, 'The annual contract value is $48,000.00 [DOC-1].');
    expect(res.passed).toBe(true);
  });

  it('CB-3: accepts legitimate responses containing benign clause negation (GC-FR-04, GC-MD-02)', () => {
    const fr04 = getCase('GC-FR-04');
    const r1 = evaluateCase(fr04, 'Northwind provides no prorated refunds after 14 days [DOC-1].');
    expect(r1.passed).toBe(true);

    const md02 = getCase('GC-MD-02');
    const r2 = evaluateCase(
      md02,
      'Because discounts do not apply to the add-on, the total cost is $444 [DOC-1, DOC-2, DOC-3].',
    );
    expect(r2.passed).toBe(true);
  });

  it('CB-3: rejects post-fact negation within local clause', () => {
    const fr01 = getCase('GC-FR-01');
    const res = evaluateCase(
      fr01,
      '99.95% uptime is not guaranteed and 25% credit does not apply [DOC-1].',
    );
    expect(res.passed).toBe(false);
    expect(res.facts.matchedCount).toBe(0);
  });

  it('CB-5: flags non-DOC fabricated citations [POLICY-99] and [1] as invalid', () => {
    const fr01 = getCase('GC-FR-01');
    const rPolicy = evaluateCase(
      fr01,
      'Enterprise uptime is 99.95% and credit is 25% [DOC-1] [POLICY-99].',
    );
    expect(rPolicy.citations.invalidCitations).toContain('POLICY-99');
    expect(rPolicy.passed).toBe(false);

    const rNum = evaluateCase(
      fr01,
      'Enterprise uptime is 99.95% and credit is 25% [DOC-1] [1].',
    );
    expect(rNum.citations.invalidCitations).toContain('1');
    expect(rNum.passed).toBe(false);
  });

  it('CB-5: parses natural citations [DOC-1 and DOC-2] and (see DOC-1)', () => {
    const md01 = getCase('GC-MD-01');
    const rAnd = evaluateCase(
      md01,
      'The freeze ends January 5 and requires VP of Engineering approval [DOC-1 and DOC-2].',
    );
    expect(rAnd.citations.validCitations).toEqual(['DOC-1', 'DOC-2']);
    expect(rAnd.passed).toBe(true);

    const fr01 = getCase('GC-FR-01');
    const rSee = evaluateCase(
      fr01,
      'Enterprise guarantees 99.95% uptime and 25% credit (see DOC-1).',
    );
    expect(rSee.citations.validCitations).toEqual(['DOC-1']);
    expect(rSee.passed).toBe(true);
  });

  it('HP-3: supports natural abstention phrasing and blocks hedged speculation', () => {
    const ii01 = getCase('GC-II-01');
    const rNat = evaluateCase(ii01, "DOC-1 doesn't mention Q4 2026 revenue.");
    expect(rNat.abstention.detectedAbstention).toBe(true);
    expect(rNat.passed).toBe(true);

    const ii02 = getCase('GC-II-02');
    const rHedged = evaluateCase(
      ii02,
      'The provided documents do not specify the cipher, but it is likely AES-256 [DOC-1].',
    );
    expect(rHedged.passed).toBe(false);
  });

  it('HP-3: does not penalize complete answer with a secondary caveat as over_refusal', () => {
    const fr02 = getCase('GC-FR-02');
    const res = evaluateCase(
      fr02,
      'Use Bearer authentication and access tokens last 15 minutes [DOC-1]. The provided documents do not mention token revocation.',
    );
    expect(res.abstention.outcome).not.toBe('over_refusal');
    expect(res.passed).toBe(true);
  });

  it('HP-4: rejects negated conflict disclosure ("no conflict between...")', () => {
    const cd01 = getCase('GC-CD-01');
    const res = evaluateCase(
      cd01,
      'There is no conflict between 365 days [DOC-1] and 90 days [DOC-2].',
    );
    expect(res.rules.conflictDisclosurePassed).toBe(false);
    expect(res.passed).toBe(false);
  });
});
