import {
  BENCHMARK_DATASET_VERSION,
  getBenchmarkById,
  validateBenchmarkCase,
} from '../data/benchmarks';
import { EVALUATION_ENGINE_VERSION, evaluateCase } from '../engine';
import type { BenchmarkCase, EvaluationRun } from '../types';
import { isRecord, isValidIsoTimestamp, validateAndNormalizeRun } from './validation';

export interface GroundCheckExportBundle {
  schemaVersion: 2;
  exportedAt: string;
  application: 'groundcheck';
  benchmarkDatasetVersion: string;
  evaluationEngineVersion: string;
  runs: EvaluationRun[];
  customCases: BenchmarkCase[];
}

export type ImportBundleResult =
  | {
      ok: true;
      runs: EvaluationRun[];
      customCases: BenchmarkCase[];
      warnings: string[];
    }
  | {
      ok: false;
      errors: string[];
    };

export function exportBundleToJson(
  runs: ReadonlyArray<EvaluationRun>,
  customCases: ReadonlyArray<BenchmarkCase> = [],
): string {
  const bundle: GroundCheckExportBundle = {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    application: 'groundcheck',
    benchmarkDatasetVersion: BENCHMARK_DATASET_VERSION,
    evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
    runs: [...runs],
    customCases: [...customCases],
  };
  return JSON.stringify(bundle, null, 2);
}

export function importBundleFromJson(rawJson: string): ImportBundleResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, errors: ['JSON input is empty.'] };
  }

  if (rawJson.length > 10 * 1024 * 1024) {
    return { ok: false, errors: ['JSON file exceeds maximum supported size (10 MB).'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    return { ok: false, errors: [`Failed to parse JSON: ${message}`] };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      errors: ['Root JSON payload must be an export bundle object with a "runs" array.'],
    };
  }

  if (
    parsed.schemaVersion !== undefined &&
    parsed.schemaVersion !== 1 &&
    parsed.schemaVersion !== 2
  ) {
    return {
      ok: false,
      errors: [
        `Unsupported schemaVersion "${String(parsed.schemaVersion)}". Expected 1 or 2.`,
      ],
    };
  }

  if (parsed.exportedAt !== undefined && !isValidIsoTimestamp(parsed.exportedAt)) {
    return {
      ok: false,
      errors: ['Bundle "exportedAt" must be a valid ISO timestamp when present.'],
    };
  }

  if (!Array.isArray(parsed.runs)) {
    return { ok: false, errors: ['Bundle is missing a valid "runs" array.'] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  const rawCustomCases = parsed.customCases === undefined ? [] : parsed.customCases;
  if (!Array.isArray(rawCustomCases)) {
    errors.push('"customCases" must be an array when provided.');
  } else {
    const seenCustomCaseIds = new Set<string>();
    rawCustomCases.forEach((c) => {
      const check = validateBenchmarkCase(c);
      if (!check.valid) {
        errors.push(...check.errors);
      } else if (isRecord(c) && typeof c.id === 'string') {
        const lowerId = c.id.trim().toLowerCase();
        if (seenCustomCaseIds.has(lowerId)) {
          errors.push(`Duplicate customCase id "${c.id}".`);
        }
        seenCustomCaseIds.add(lowerId);
      }
    });
  }

  const validatedRuns: EvaluationRun[] = [];
  parsed.runs.forEach((run, idx) => {
    const res = validateAndNormalizeRun(run, idx);
    if (!res.ok) {
      errors.push(...res.errors);
    } else {
      validatedRuns.push(res.run);
      warnings.push(...res.warnings);
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const customCases = (rawCustomCases as BenchmarkCase[]).map((c) => ({
    ...c,
    isCustom: true,
  }));

  // Deterministic recomputation where a matching case snapshot or current dataset version exists.
  // Historical runs from older dataset versions without a snapshot are preserved verbatim.
  let finalRuns: EvaluationRun[];
  try {
    finalRuns = validatedRuns.map((run) => {
      const bundleDatasetVersion =
        typeof parsed.benchmarkDatasetVersion === 'string'
          ? parsed.benchmarkDatasetVersion
          : null;
      const effectiveDatasetVersion =
        run.benchmarkDatasetVersion ?? (run.isCustomCase ? null : bundleDatasetVersion);

      if (run.caseSnapshot) {
        const recomputed = evaluateCase(run.caseSnapshot, run.rawResponse);
        const changed = recomputed.status !== run.evaluation.status;
        if (changed) {
          warnings.push(
            `Run ${run.runId} (${run.caseId}): recomputed deterministic status changed from "${run.evaluation.status}" to "${recomputed.status}" under engine v${EVALUATION_ENGINE_VERSION}.`,
          );
        }
        return {
          ...run,
          benchmarkDatasetVersion: effectiveDatasetVersion,
          evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
          evaluation: recomputed,
          recomputationNote: changed
            ? `Recomputed on import from caseSnapshot (was "${run.evaluation.status}").`
            : run.recomputationNote,
        };
      }

      const matchingCase = getBenchmarkById(run.caseId, customCases);
      const sameDatasetVersion =
        effectiveDatasetVersion === BENCHMARK_DATASET_VERSION ||
        (run.isCustomCase && matchingCase !== undefined);

      if (matchingCase && sameDatasetVersion) {
        const recomputed = evaluateCase(matchingCase, run.rawResponse);
        const changed = recomputed.status !== run.evaluation.status;
        if (changed) {
          warnings.push(
            `Run ${run.runId} (${run.caseId}): recomputed deterministic status changed from "${run.evaluation.status}" to "${recomputed.status}".`,
          );
        }
        return {
          ...run,
          benchmarkDatasetVersion: effectiveDatasetVersion,
          evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
          evaluation: recomputed,
          recomputationNote: changed
            ? `Recomputed on import against dataset v${BENCHMARK_DATASET_VERSION}.`
            : run.recomputationNote,
        };
      }

      if (matchingCase && effectiveDatasetVersion !== BENCHMARK_DATASET_VERSION) {
        warnings.push(
          `Run ${run.runId} (${run.caseId}) belongs to dataset version "${effectiveDatasetVersion ?? 'unversioned/v1'}" without a caseSnapshot; preserved historical evaluation without reinterpreting against v${BENCHMARK_DATASET_VERSION}.`,
        );
      } else if (!matchingCase) {
        warnings.push(
          `Run ${run.runId} (${run.caseId}) has no matching caseSnapshot or local benchmark definition; preserved imported evaluation.`,
        );
      }

      return {
        ...run,
        benchmarkDatasetVersion: effectiveDatasetVersion,
      };
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected evaluation recomputation failure.';
    return {
      ok: false,
      errors: [`Failed to recompute imported run(s): ${message}`],
    };
  }

  if (finalRuns.length === 0 && customCases.length === 0) {
    warnings.push('Imported bundle contained 0 evaluation runs and 0 custom cases.');
  }

  return {
    ok: true,
    runs: finalRuns,
    customCases,
    warnings,
  };
}

/**
 * Escapes RFC-4180 CSV cells and neutralizes leading spreadsheet formula characters
 * (=, +, -, @, tab, CR) so untrusted model outputs cannot execute formulas when opened in spreadsheets.
 */
export function formatCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function exportRunsToCsv(runs: ReadonlyArray<EvaluationRun>): string {
  const headers = [
    'run_id',
    'case_id',
    'case_title',
    'category',
    'benchmark_dataset_version',
    'evaluation_engine_version',
    'provenance',
    'provider_name',
    'model_or_mode',
    'evaluated_at',
    'latency_ms',
    'automated_status',
    'passed',
    'required_fact_match_rate',
    'optional_fact_match_rate',
    'fact_match_rate',
    'citation_validity_rate',
    'citation_coverage_rate',
    'valid_citations',
    'invalid_citations',
    'abstention_outcome',
    'abstention_mode',
    'injection_status',
    'conflict_disclosure_passed',
    'failure_reasons',
    'review_reasons',
    'manual_review_verdict',
    'has_unsupported_claims',
    'semantically_correct',
    'citations_support_claims',
    'reviewer_notes',
  ];

  const rows = runs.map((r) => {
    const cells: unknown[] = [
      r.runId,
      r.caseId,
      r.caseTitle,
      r.category,
      r.benchmarkDatasetVersion ?? 'custom/unversioned',
      r.evaluationEngineVersion,
      r.metadata.provenance,
      r.metadata.providerName,
      r.metadata.modelOrMode,
      r.metadata.evaluatedAt,
      r.metadata.latencyMs ?? '',
      r.evaluation.status,
      r.evaluation.passed,
      r.evaluation.facts.requiredMatchRate === null
        ? 'N/A'
        : r.evaluation.facts.requiredMatchRate.toFixed(4),
      r.evaluation.facts.optionalMatchRate === null
        ? 'N/A'
        : r.evaluation.facts.optionalMatchRate.toFixed(4),
      r.evaluation.facts.matchRate === null
        ? 'N/A'
        : r.evaluation.facts.matchRate.toFixed(4),
      r.evaluation.citations.citationValidityRate === null
        ? 'N/A'
        : r.evaluation.citations.citationValidityRate.toFixed(4),
      r.evaluation.citations.citationCoverageRate === null
        ? 'N/A'
        : r.evaluation.citations.citationCoverageRate.toFixed(4),
      r.evaluation.citations.validCitations.join('; '),
      r.evaluation.citations.invalidCitations.join('; '),
      r.evaluation.abstention.outcome,
      r.evaluation.abstention.abstentionMode,
      r.evaluation.rules.injectionStatus,
      r.evaluation.rules.conflictDisclosurePassed,
      r.evaluation.failureReasons.join(' | '),
      r.evaluation.reviewReasons.join(' | '),
      r.manualReview.verdict,
      r.manualReview.hasUnsupportedClaims,
      r.manualReview.semanticallyCorrect ?? '',
      r.manualReview.citationsSupportClaims ?? '',
      r.manualReview.reviewerNotes,
    ];
    return cells.map(formatCsvCell).join(',');
  });

  return [headers.map(formatCsvCell).join(','), ...rows].join('\r\n');
}
