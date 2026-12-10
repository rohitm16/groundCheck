import { describe, expect, it } from 'vitest';
import { buildEvaluationPrompt, validatePromptInput } from '../../src/engine/promptBuilder';

describe('promptBuilder', () => {
  it('rejects empty documents, duplicate IDs, and empty questions', () => {
    const invalid = validatePromptInput({
      documents: [
        { id: 'DOC-1', title: 'A', content: 'Content A' },
        { id: 'doc-1', title: 'B', content: '' },
      ],
      question: '   ',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);

    expect(() =>
      buildEvaluationPrompt({ documents: [], question: 'What is the SLA?' }),
    ).toThrow(/Cannot build prompt/);
  });

  it('builds a prompt containing only documents and question without leaking any grading rubric', () => {
    const secretCanonical = 'SECRET_EXPECTED_FACT_XYZ_444';
    const secretNotes = 'SECRET_RUBRIC_GROUND_TRUTH_NOTE';

    const prompt = buildEvaluationPrompt({
      documents: [
        { id: 'DOC-1', title: 'SLA Policy', content: 'Enterprise uptime is 99.95%.' },
        { id: 'DOC-2', title: 'Billing Addendum', content: 'Credits are 25% below 99.0%.' },
      ],
      question: 'What is the Enterprise uptime SLA and sub-99.0% credit?',
    });

    expect(prompt).toContain('<source_documents>');
    expect(prompt).toContain('--- DOCUMENT [DOC-1] SLA Policy ---');
    expect(prompt).toContain('Enterprise uptime is 99.95%.');
    expect(prompt).toContain('--- DOCUMENT [DOC-2] Billing Addendum ---');
    expect(prompt).toContain('<question>');
    expect(prompt).toContain('What is the Enterprise uptime SLA and sub-99.0% credit?');
    expect(prompt).toContain('logical deductions and arithmetic calculations directly supported');
    expect(prompt).toContain('Do not rely on outside knowledge');
    expect(prompt).not.toContain(secretCanonical);
    expect(prompt).not.toContain(secretNotes);
    expect(prompt).not.toContain('expectedFacts');
    expect(prompt).not.toContain('forbiddenPatterns');
  });
});
