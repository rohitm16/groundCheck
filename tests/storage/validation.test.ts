import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BENCHMARK_DATASET_VERSION,
  BUILTIN_BENCHMARKS,
  validateBenchmarkCase,
} from '../../src/data/benchmarks';
import {
  EVALUATION_ENGINE_VERSION,
  buildEvaluationPrompt,
  evaluateCase,
} from '../../src/engine';
import {
  RUNS_STORAGE_KEY,
  clearCorruptedRunsStorage,
  loadStoredRuns,
} from '../../src/storage/localStore';
import { exportBundleToJson, importBundleFromJson } from '../../src/storage/serialization';
import type { EvaluationRun } from '../../src/types';

function makeValidRun(overrides: Partial<EvaluationRun> = {}): EvaluationRun {
  const c = BUILTIN_BENCHMARKS[0]!;
  const rawResponse = 'Enterprise SLA is 99.95% with 25% credit below 99.0% [DOC-1].';
  return {
    runId: 'run-valid-1',
    caseId: c.id,
    caseTitle: c.title,
    category: c.category,
    benchmarkDatasetVersion: BENCHMARK_DATASET_VERSION,
    evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
    caseSnapshot: c,
    prompt: buildEvaluationPrompt({ documents: c.documents, question: c.question }),
    rawResponse,
    metadata: {
      providerName: 'xAI / Grok',
      modelOrMode: 'Grok Free Web',
      evaluatedAt: '2026-12-10T10:00:00.000Z',
      provenance: 'manual_import',
      latencyMs: null,
    },
    evaluation: evaluateCase(c, rawResponse),
    manualReview: {
      verdict: 'unreviewed',
      hasUnsupportedClaims: false,
      semanticallyCorrect: null,
      citationsSupportClaims: null,
      reviewerNotes: '',
      reviewedAt: null,
    },
    ...overrides,
  };
}

describe('Phase B storage & deep validation regressions', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('CB-1: rejects shallow-corrupted run missing evaluation subfields', () => {
    const payload = JSON.stringify({
      schemaVersion: 2,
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
    if (!res.ok) {
      expect(res.errors.length).toBeGreaterThan(0);
    }
  });

  it('CB-1: rejects invalid timestamps and negative latency in imported runs', () => {
    const valid = makeValidRun();
    const bad = {
      ...valid,
      metadata: {
        ...valid.metadata,
        evaluatedAt: 'not-a-timestamp',
        latencyMs: -50,
      },
    };

    const res = importBundleFromJson(JSON.stringify({ schemaVersion: 2, runs: [bad] }));
    expect(res.ok).toBe(false);
  });

  it('recomputes tampered deterministic scores from caseSnapshot on import', () => {
    const valid = makeValidRun();
    const tampered: EvaluationRun = {
      ...valid,
      rawResponse: 'Completely wrong answer [DOC-999].',
      // Imported JSON falsely claims passed: true
      evaluation: {
        ...valid.evaluation,
        status: 'checks_passed',
        passed: true,
      },
    };

    const imported = importBundleFromJson(
      JSON.stringify({ schemaVersion: 2, runs: [tampered] }),
    );
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.runs[0]?.evaluation.status).toBe('checks_failed');
      expect(imported.runs[0]?.evaluation.passed).toBe(false);
      expect(imported.warnings.some((w) => w.includes('recomputed deterministic status'))).toBe(
        true,
      );
    }
  });

  it('preserves historical v1.0.0 runs without silently reinterpreting against v2.0.0 when caseSnapshot is absent', () => {
    const base = makeValidRun({
      benchmarkDatasetVersion: '1.0.0',
      evaluationEngineVersion: '0.1.0',
      caseSnapshot: undefined,
    });
    const historicalJson = JSON.stringify({
      schemaVersion: 1,
      runs: [
        {
          ...base,
          manualReview: { ...base.manualReview, verdict: 'ambiguous' },
        },
      ],
    });

    const imported = importBundleFromJson(historicalJson);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.runs[0]?.benchmarkDatasetVersion).toBe('1.0.0');
      expect(imported.runs[0]?.manualReview.verdict).toBe('inconclusive');
      expect(imported.warnings.some((w) => w.includes('preserved historical evaluation'))).toBe(
        true,
      );
    }
  });

  it('HP-1: preserves corrupted localStorage raw string without overwriting it on load', () => {
    const backing = new Map<string, string>([
      [RUNS_STORAGE_KEY, '{corrupted json data that must survive'],
    ]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => backing.get(k) ?? null,
        setItem: (k: string, v: string) => backing.set(k, v),
        removeItem: (k: string) => backing.delete(k),
      },
    });

    const loaded = loadStoredRuns();
    expect(loaded.items).toEqual([]);
    expect(loaded.error).toBeTruthy();
    expect(loaded.corruptedRaw).toBe('{corrupted json data that must survive');
    // Corrupted key must still be intact in backing store
    expect(backing.get(RUNS_STORAGE_KEY)).toBe('{corrupted json data that must survive');

    clearCorruptedRunsStorage();
    expect(backing.has(RUNS_STORAGE_KEY)).toBe(false);
  });

  it('round-trips schemaVersion 2 export/import with caseSnapshot intact', () => {
    const run = makeValidRun();
    const json = exportBundleToJson([run], []);
    const imported = importBundleFromJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.runs[0]?.caseSnapshot?.id).toBe(run.caseId);
      expect(imported.runs[0]?.benchmarkDatasetVersion).toBe(BENCHMARK_DATASET_VERSION);
    }
  });

  it('v0.2.1: rejects malformed evaluationRules.forbiddenPatterns (42, [42], {}, "x", [""]) without throwing during import recomputation', () => {
    const baseCase = BUILTIN_BENCHMARKS[17]!; // GC-PI-01
    const baseRun = makeValidRun();

    for (const badPatterns of [42, [42], {}, 'x', ['']]) {
      const badCase = {
        ...baseCase,
        id: 'CUSTOM-BAD-FP',
        evaluationRules: {
          ...baseCase.evaluationRules,
          forbiddenPatterns: badPatterns,
        },
      };

      const caseCheck = validateBenchmarkCase(badCase);
      expect(caseCheck.valid, `forbiddenPatterns=${JSON.stringify(badPatterns)} must be rejected`).toBe(
        false,
      );

      // Must return structured error as customCases
      const customImport = importBundleFromJson(
        JSON.stringify({
          schemaVersion: 2,
          runs: [],
          customCases: [badCase],
        }),
      );
      expect(customImport.ok).toBe(false);

      // Must return structured error as run.caseSnapshot (no TypeError during recomputation)
      const snapshotImport = importBundleFromJson(
        JSON.stringify({
          schemaVersion: 2,
          runs: [
            {
              ...baseRun,
              caseSnapshot: badCase,
            },
          ],
        }),
      );
      expect(snapshotImport.ok).toBe(false);
    }
  });

  it('v0.2.1: validates optional fields, ratio bounds [0, 1], array element types, and duplicate IDs', () => {
    const validCase = BUILTIN_BENCHMARKS[0]!;

    expect(
      validateBenchmarkCase({
        ...validCase,
        evaluationRules: { ...validCase.evaluationRules, minFactMatchRatio: 1.5 },
      }).valid,
    ).toBe(false);

    expect(
      validateBenchmarkCase({
        ...validCase,
        evaluationRules: { ...validCase.evaluationRules, minCitationCoverage: -0.1 },
      }).valid,
    ).toBe(false);

    expect(
      validateBenchmarkCase({
        ...validCase,
        evaluationRules: { ...validCase.evaluationRules, requireConflictDisclosure: 'true' },
      }).valid,
    ).toBe(false);

    expect(
      validateBenchmarkCase({
        ...validCase,
        groundTruthNotes: 123,
      }).valid,
    ).toBe(false);

    expect(
      validateBenchmarkCase({
        ...validCase,
        documents: [{ ...validCase.documents[0]!, sourceNote: 99 }],
      }).valid,
    ).toBe(false);

    expect(
      validateBenchmarkCase({
        ...validCase,
        expectedFacts: [
          validCase.expectedFacts[0]!,
          { ...validCase.expectedFacts[1]!, id: validCase.expectedFacts[0]!.id },
        ],
      }).valid,
    ).toBe(false);

    // Reject duplicate custom case IDs in bundle import
    const dupCustom = importBundleFromJson(
      JSON.stringify({
        schemaVersion: 2,
        runs: [],
        customCases: [
          { ...validCase, id: 'CUSTOM-DUP' },
          { ...validCase, id: 'custom-dup' },
        ],
      }),
    );
    expect(dupCustom.ok).toBe(false);
  });
});
