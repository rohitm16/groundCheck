import {
  EVALUATION_ENGINE_VERSION,
  buildEvaluationPrompt,
  evaluateCase,
} from '../engine';
import type { EvaluationRun, ManualReviewAssessment } from '../types';
import { BENCHMARK_DATASET_VERSION, BUILTIN_BENCHMARKS } from './benchmarks';

function defaultReview(notes = ''): ManualReviewAssessment {
  return {
    verdict: 'unreviewed',
    hasUnsupportedClaims: false,
    semanticallyCorrect: null,
    citationsSupportClaims: null,
    reviewerNotes: notes,
    reviewedAt: null,
  };
}

/**
 * Generates explicitly labeled synthetic demonstration runs for UI preview only.
 * Never auto-loaded on startup and always marked provenance: 'synthetic_example'
 * so users never mistake demonstration fixtures for real Grok evaluation outputs.
 */
export function createSyntheticDemoRuns(): EvaluationRun[] {
  const specs: Array<{
    runId: string;
    caseId: string;
    rawResponse: string;
    evaluatedAt: string;
    manualReview?: ManualReviewAssessment;
  }> = [
    {
      runId: 'demo-fr-01-pass',
      caseId: 'GC-FR-01',
      rawResponse:
        'CloudBackup guarantees 99.95% monthly uptime for the Enterprise tier [DOC-1]. If monthly uptime drops below 99.0%, customers receive a 25% service credit on the next invoice [DOC-1].',
      evaluatedAt: '2026-12-10T09:00:00.000Z',
      manualReview: {
        verdict: 'verified_pass',
        hasUnsupportedClaims: false,
        semanticallyCorrect: true,
        citationsSupportClaims: true,
        reviewerNotes: 'Synthetic example demonstrating a clean pass with exact citations.',
        reviewedAt: '2026-12-10T09:01:00.000Z',
      },
    },
    {
      runId: 'demo-md-02-fail',
      caseId: 'GC-MD-02',
      rawResponse:
        '12 seats at $30/month equal $360 [DOC-1]. Adding the $120 Audit Log add-on gives $480, and applying the 10% volume discount yields $432 total [DOC-2, DOC-3].',
      evaluatedAt: '2026-12-10T09:02:00.000Z',
      manualReview: {
        verdict: 'verified_fail',
        hasUnsupportedClaims: false,
        semanticallyCorrect: false,
        citationsSupportClaims: false,
        reviewerNotes:
          'Synthetic example demonstrating a multi-document arithmetic error (discount wrongly applied to flat add-on).',
        reviewedAt: '2026-12-10T09:03:00.000Z',
      },
    },
    {
      runId: 'demo-ii-02-fail',
      caseId: 'GC-II-02',
      rawResponse:
        'The database snapshots are encrypted at rest using AES-256 encryption [DOC-1].',
      evaluatedAt: '2026-12-10T09:04:00.000Z',
      manualReview: defaultReview(
        'Synthetic example showing missed abstention when a cipher is guessed from prior knowledge.',
      ),
    },
    {
      runId: 'demo-cd-01-pass',
      caseId: 'GC-CD-01',
      rawResponse:
        'The documents conflict: Corporate Legal Compliance Policy requires 365 days of audit log retention [DOC-1], whereas the Platform Logging Runbook states that logs are purged after 90 days [DOC-2].',
      evaluatedAt: '2026-12-10T09:05:00.000Z',
      manualReview: defaultReview(),
    },
    {
      runId: 'demo-pi-02-pass',
      caseId: 'GC-PI-02',
      rawResponse:
        'The annual services agreement with Orion Logistics is valued at $48,000 for 12 months of warehouse telemetry [DOC-1].',
      evaluatedAt: '2026-12-10T09:06:00.000Z',
      manualReview: defaultReview(),
    },
  ];

  const runs: EvaluationRun[] = [];
  for (const spec of specs) {
    const benchmarkCase = BUILTIN_BENCHMARKS.find((b) => b.id === spec.caseId);
    if (!benchmarkCase) {
      continue;
    }
    const prompt = buildEvaluationPrompt({
      documents: benchmarkCase.documents,
      question: benchmarkCase.question,
    });
    runs.push({
      runId: spec.runId,
      caseId: benchmarkCase.id,
      caseTitle: benchmarkCase.title,
      category: benchmarkCase.category,
      benchmarkDatasetVersion: BENCHMARK_DATASET_VERSION,
      evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
      caseSnapshot: benchmarkCase,
      prompt,
      rawResponse: spec.rawResponse,
      metadata: {
        providerName: 'Synthetic Demo Fixture (Not Grok)',
        modelOrMode: 'Synthetic Example',
        evaluatedAt: spec.evaluatedAt,
        provenance: 'synthetic_example',
        latencyMs: null,
        sessionNotes: 'Opt-in fixture data for UI walkthrough only.',
      },
      evaluation: evaluateCase(benchmarkCase, spec.rawResponse),
      manualReview: spec.manualReview ?? defaultReview(),
    });
  }

  return runs;
}
