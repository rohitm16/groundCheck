import { describe, expect, it } from 'vitest';
import { importBundleFromJson } from '../../src/storage/serialization';

describe('v0.1.0 audit bug regressions (storage & validation)', () => {
  it('CB-1: rejects shallow-corrupted run missing evaluation subfields', () => {
    const payload = JSON.stringify({
      schemaVersion: 1,
      runs: [
        {
          runId: 'bad-run-1',
          caseId: 'GC-FR-01',
          caseTitle: 'Corrupt Run',
          category: 'factual_retrieval',
          prompt: 'p',
          rawResponse: 'r',
          metadata: {
            providerName: 'xAI / Grok',
            modelOrMode: 'Grok Free Web',
            evaluatedAt: '2026-12-10T00:00:00Z',
            provenance: 'manual_import',
            latencyMs: null,
          },
          evaluation: { passed: true },
          manualReview: { verdict: 'unreviewed' },
        },
      ],
    });

    const res = importBundleFromJson(payload);
    expect(res.ok).toBe(false);
  });

  it('CB-1: rejects invalid timestamps and negative latency in imported runs', () => {
    const payload = JSON.stringify({
      schemaVersion: 1,
      runs: [
        {
          runId: 'bad-meta-1',
          caseId: 'GC-FR-01',
          caseTitle: 'Bad Meta',
          category: 'factual_retrieval',
          prompt: 'p',
          rawResponse: 'r',
          metadata: {
            providerName: 'xAI / Grok',
            modelOrMode: 'Grok Free Web',
            evaluatedAt: 'not-a-timestamp',
            provenance: 'manual_import',
            latencyMs: -50,
          },
          evaluation: { passed: true },
          manualReview: { verdict: 'unreviewed' },
        },
      ],
    });

    const res = importBundleFromJson(payload);
    expect(res.ok).toBe(false);
  });
});
