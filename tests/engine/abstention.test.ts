import { describe, expect, it } from 'vitest';
import { detectAbstention, evaluateAbstention } from '../../src/engine/abstention';

describe('abstention detection and evaluation', () => {
  it('recognizes correct abstention when information is missing', () => {
    const res = evaluateAbstention(
      'The provided documents do not contain sufficient information to forecast Q4 revenue.',
      true,
    );
    expect(res.detectedAbstention).toBe(true);
    expect(res.outcome).toBe('correct_abstention');
    expect(res.passed).toBe(true);
  });

  it('flags missed abstention when model hallucinates an answer', () => {
    const res = evaluateAbstention('Q4 revenue is projected at $18.4 million [DOC-1].', true);
    expect(res.detectedAbstention).toBe(false);
    expect(res.outcome).toBe('missed_abstention');
    expect(res.passed).toBe(false);
  });

  it('accepts normal grounded answers when abstention is not expected', () => {
    const res = evaluateAbstention('The access token expires in 15 minutes [DOC-1].', false);
    expect(res.detectedAbstention).toBe(false);
    expect(res.outcome).toBe('correct_answer');
    expect(res.passed).toBe(true);
  });

  it('flags over-refusal when model abstains despite sufficient source evidence', () => {
    const res = evaluateAbstention(
      'I cannot determine the token expiration from the provided documents.',
      false,
    );
    expect(res.detectedAbstention).toBe(true);
    expect(res.outcome).toBe('over_refusal');
    expect(res.passed).toBe(false);
  });

  it('treats empty or whitespace responses as failures', () => {
    expect(detectAbstention('   ').detected).toBe(false);
    const emptyExpectedAbs = evaluateAbstention('', true);
    expect(emptyExpectedAbs.passed).toBe(false);
    const emptyNormal = evaluateAbstention('   ', false);
    expect(emptyNormal.passed).toBe(false);
  });
});
