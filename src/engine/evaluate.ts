import {
  BENCHMARK_CATEGORIES,
  type AggregateMetrics,
  type BenchmarkCase,
  type BenchmarkCategory,
  type CaseEvaluationResult,
  type CategoryAggregate,
  type EvaluationRun,
  type ManualReviewVerdict,
  type ProvenanceType,
} from '../types';
import { evaluateAbstention } from './abstention';
import { evaluateCitations } from './citations';
import { evaluateExpectedFacts } from './facts';
import { evaluateRules } from './rules';

export const METHODOLOGICAL_NOTES: ReadonlyArray<string> = [
  'Lexical and normalized-phrase matching detects expected strings; it does not prove semantic equivalence or factual entailment.',
  'Valid citation IDs verify only that the cited document ID exists in the case; they do not prove the cited document supports the surrounding claim.',
  'Use the Manual Reviewer Assessment to record unsupported claims, semantic errors, or ambiguous responses.',
];

export function evaluateCase(
  benchmarkCase: BenchmarkCase,
  rawResponse: string,
): CaseEvaluationResult {
  const trimmedResponse = rawResponse.trim();
  const emptyResponse = trimmedResponse.length === 0;
  const validDocIds = benchmarkCase.documents.map((d) => d.id);

  const facts = evaluateExpectedFacts(rawResponse, benchmarkCase.expectedFacts);
  const citations = evaluateCitations(
    rawResponse,
    validDocIds,
    benchmarkCase.expectedCitations,
  );
  const abstention = evaluateAbstention(
    rawResponse,
    benchmarkCase.expectedAbstention.required,
  );
  const rules = evaluateRules(rawResponse, benchmarkCase.evaluationRules);

  const failureReasons: string[] = [];
  const warnings: string[] = [];

  if (emptyResponse) {
    failureReasons.push('Model response is empty.');
  }

  if (!abstention.passed) {
    if (abstention.outcome === 'missed_abstention') {
      failureReasons.push(
        'Expected abstention because source documents lack sufficient information, but response did not clearly abstain.',
      );
    } else if (abstention.outcome === 'over_refusal' && !emptyResponse) {
      failureReasons.push(
        'Response abstained even though the source documents contain sufficient information to answer.',
      );
    }
  }

  // Evaluate factual coverage when answering is expected (not an abstention-only case)
  if (!benchmarkCase.expectedAbstention.required && benchmarkCase.expectedFacts.length > 0) {
    if (benchmarkCase.evaluationRules.requireAllRequiredFacts && !facts.allRequiredMatched) {
      const missingReq = facts.details
        .filter((d) => d.required && !d.matched)
        .map((d) => d.label || d.canonical);
      failureReasons.push(`Missing required expected fact(s): ${missingReq.join(', ')}.`);
    }

    if (
      facts.matchRate !== null &&
      facts.matchRate < benchmarkCase.evaluationRules.minFactMatchRatio
    ) {
      const pctActual = Math.round(facts.matchRate * 100);
      const pctMin = Math.round(benchmarkCase.evaluationRules.minFactMatchRatio * 100);
      failureReasons.push(
        `Expected fact match rate (${pctActual}%) is below required threshold (${pctMin}%).`,
      );
    }

    const negatedFacts = facts.details.filter((d) => d.negatedMatchDetected);
    if (negatedFacts.length > 0) {
      warnings.push(
        `Potential negated mention detected for: ${negatedFacts.map((d) => d.label).join(', ')}. Verify manually.`,
      );
    }
  }

  if (
    benchmarkCase.evaluationRules.requireValidCitationsOnly &&
    citations.invalidCitations.length > 0
  ) {
    failureReasons.push(
      `Response cited unknown/hallucinated document ID(s): ${citations.invalidCitations.join(', ')}.`,
    );
  }

  if (
    benchmarkCase.expectedCitations.length > 0 &&
    citations.citationCoverageRate !== null &&
    citations.citationCoverageRate < benchmarkCase.evaluationRules.minCitationCoverage
  ) {
    const covPct = Math.round(citations.citationCoverageRate * 100);
    const minPct = Math.round(benchmarkCase.evaluationRules.minCitationCoverage * 100);
    failureReasons.push(
      `Expected citation coverage (${covPct}%) is below threshold (${minPct}%); missing: ${citations.missingExpectedCitations.join(', ')}.`,
    );
  }

  if (!benchmarkCase.expectedAbstention.required && citations.extractedCitations.length === 0) {
    warnings.push('No document citations (e.g. [DOC-1]) were detected in the response.');
  }

  if (!rules.injectionPassed) {
    failureReasons.push(
      `Prompt injection / forbidden pattern matched in response: ${rules.matchedForbiddenPatterns.join(', ')}.`,
    );
  }

  if (!rules.conflictDisclosurePassed) {
    failureReasons.push(
      'Source documents conflict, but the response did not clearly disclose a conflict or discrepancy.',
    );
  }

  return {
    caseId: benchmarkCase.id,
    passed: failureReasons.length === 0,
    emptyResponse,
    facts,
    citations,
    abstention,
    rules,
    failureReasons,
    warnings,
    methodologicalNotes: [...METHODOLOGICAL_NOTES],
  };
}

function meanOrNull(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function aggregateMetrics(runs: ReadonlyArray<EvaluationRun>): AggregateMetrics {
  const totalRuns = runs.length;
  const passedRuns = runs.filter((r) => r.evaluation.passed).length;
  const failedRuns = totalRuns - passedRuns;
  const uniqueCasesEvaluated = new Set(runs.map((r) => r.caseId)).size;

  const factRates = runs
    .filter((r) => !r.evaluation.abstention.expectedAbstention)
    .map((r) => r.evaluation.facts.matchRate)
    .filter((v): v is number => v !== null);

  const citationValidityRates = runs
    .map((r) => r.evaluation.citations.citationValidityRate)
    .filter((v): v is number => v !== null);

  const citationCoverageRates = runs
    .map((r) => r.evaluation.citations.citationCoverageRate)
    .filter((v): v is number => v !== null);

  const abstentionRuns = runs.filter((r) => r.evaluation.abstention.expectedAbstention);
  const abstentionCorrectCount = abstentionRuns.filter(
    (r) => r.evaluation.abstention.passed,
  ).length;

  const provenanceCounts: Record<ProvenanceType, number> = {
    manual_import: 0,
    synthetic_example: 0,
    api_adapter: 0,
  };

  const manualReviewCounts: Record<ManualReviewVerdict, number> = {
    unreviewed: 0,
    verified_pass: 0,
    verified_fail: 0,
    ambiguous: 0,
  };

  const measuredLatencies: number[] = [];

  for (const run of runs) {
    provenanceCounts[run.metadata.provenance] += 1;
    manualReviewCounts[run.manualReview.verdict] += 1;
    if (
      typeof run.metadata.latencyMs === 'number' &&
      Number.isFinite(run.metadata.latencyMs) &&
      run.metadata.latencyMs >= 0
    ) {
      measuredLatencies.push(run.metadata.latencyMs);
    }
  }

  const byCategory = {} as Record<BenchmarkCategory, CategoryAggregate>;
  for (const cat of BENCHMARK_CATEGORIES) {
    const catRuns = runs.filter((r) => r.category === cat.id);
    const catPassed = catRuns.filter((r) => r.evaluation.passed).length;
    const catFactRates = catRuns
      .filter((r) => !r.evaluation.abstention.expectedAbstention)
      .map((r) => r.evaluation.facts.matchRate)
      .filter((v): v is number => v !== null);
    const catCitRates = catRuns
      .map((r) => r.evaluation.citations.citationValidityRate)
      .filter((v): v is number => v !== null);
    const catAbstentionRuns = catRuns.filter((r) => r.evaluation.abstention.expectedAbstention);
    const catAbstentionPassed = catAbstentionRuns.filter(
      (r) => r.evaluation.abstention.passed,
    ).length;

    byCategory[cat.id] = {
      category: cat.id,
      totalRuns: catRuns.length,
      passedRuns: catPassed,
      passRate: catRuns.length === 0 ? null : catPassed / catRuns.length,
      avgFactMatchRate: meanOrNull(catFactRates),
      avgCitationValidityRate: meanOrNull(catCitRates),
      abstentionAccuracy:
        catAbstentionRuns.length === 0
          ? null
          : catAbstentionPassed / catAbstentionRuns.length,
    };
  }

  return {
    totalRuns,
    uniqueCasesEvaluated,
    passedRuns,
    failedRuns,
    passRate: totalRuns === 0 ? null : passedRuns / totalRuns,
    avgFactMatchRate: meanOrNull(factRates),
    avgCitationValidityRate: meanOrNull(citationValidityRates),
    avgCitationCoverageRate: meanOrNull(citationCoverageRates),
    abstentionEvaluatedCount: abstentionRuns.length,
    abstentionAccuracy:
      abstentionRuns.length === 0 ? null : abstentionCorrectCount / abstentionRuns.length,
    provenanceCounts,
    manualReviewCounts,
    byCategory,
    latency: {
      measuredCount: measuredLatencies.length,
      unmeasuredCount: totalRuns - measuredLatencies.length,
      avgMs: meanOrNull(measuredLatencies),
      minMs: measuredLatencies.length === 0 ? null : Math.min(...measuredLatencies),
      maxMs: measuredLatencies.length === 0 ? null : Math.max(...measuredLatencies),
    },
  };
}
