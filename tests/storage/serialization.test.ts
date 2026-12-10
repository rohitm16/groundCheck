import { describe, expect, it } from 'vitest';
import { BENCHMARK_DATASET_VERSION, BUILTIN_BENCHMARKS } from '../../src/data/benchmarks';
import {
  EVALUATION_ENGINE_VERSION,
  buildEvaluationPrompt,
  evaluateCase,
} from '../../src/engine';
import {
  exportBundleToJson,
  exportRunsToCsv,
  formatCsvCell,
  importBundleFromJson,
} from '../../src/storage/serialization';
import type { EvaluationRun } from '../../src/types';

function createSampleRun(): EvaluationRun {
  const c = BUILTIN_BENCHMARKS[0]!;
  const response = '99.95% uptime and 25% credit [DOC-1].';
  return {
    runId: 'run-1',
    caseId: c.id,
    caseTitle: c.title,
    category: c.category,
    benchmarkDatasetVersion: BENCHMARK_DATASET_VERSION,
    evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
    caseSnapshot: c,
    prompt: buildEvaluationPrompt({ documents: c.documents, question: c.question }),
    rawResponse: response,
    metadata: {
      providerName: 'xAI / Grok',
      modelOrMode: 'Grok Free Web',
      evaluatedAt: '2026-12-10T10:15:00.000Z',
      provenance: 'manual_import',
      latencyMs: null,
    },
    evaluation: evaluateCase(c, response),
    manualReview: {
      verdict: 'verified_pass',
      hasUnsupportedClaims: false,
      semanticallyCorrect: true,
      citationsSupportClaims: true,
      reviewerNotes: '=HYPERLINK("http://evil.example")',
      reviewedAt: '2026-12-10T10:16:00.000Z',
    },
  };
}

describe('JSON & CSV serialization', () => {
  it('round-trips evaluation runs and custom cases via JSON', () => {
    const sampleRun = createSampleRun();
    const customCase = { ...BUILTIN_BENCHMARKS[0]!, id: 'CUSTOM-1', isCustom: true };
    const json = exportBundleToJson([sampleRun], [customCase]);
    const imported = importBundleFromJson(json);

    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.runs).toHaveLength(1);
      expect(imported.runs[0]?.runId).toBe('run-1');
      expect(imported.customCases).toHaveLength(1);
      expect(imported.customCases[0]?.isCustom).toBe(true);
    }
  });

  it('rejects empty, malformed, or schema-invalid JSON bundles cleanly', () => {
    expect(importBundleFromJson('').ok).toBe(false);
    expect(importBundleFromJson('{not json').ok).toBe(false);
    expect(importBundleFromJson('[]').ok).toBe(false);

    const missingRuns = importBundleFromJson(JSON.stringify({ schemaVersion: 1 }));
    expect(missingRuns.ok).toBe(false);

    const badRun = importBundleFromJson(
      JSON.stringify({ schemaVersion: 1, runs: [{ runId: 123 }] }),
    );
    expect(badRun.ok).toBe(false);
  });

  it('exports RFC-4180 CSV and neutralizes spreadsheet formula injection', () => {
    expect(formatCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(formatCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(formatCsvCell('hello, "world"')).toBe('"hello, ""world"""');

    const csv = exportRunsToCsv([createSampleRun()]);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('run_id,case_id,case_title');
    expect(lines[1]).toContain('manual_import');
    expect(lines[1]).toContain("'=HYPERLINK");
  });
});
