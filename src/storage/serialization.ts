import { validateBenchmarkCase } from '../data/benchmarks';
import {
  BENCHMARK_CATEGORIES,
  type BenchmarkCase,
  type BenchmarkCategory,
  type EvaluationRun,
  type ProvenanceType,
} from '../types';

export interface GroundCheckExportBundle {
  schemaVersion: 1;
  exportedAt: string;
  application: 'groundcheck';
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

const VALID_CATEGORIES = new Set<BenchmarkCategory>(
  BENCHMARK_CATEGORIES.map((c) => c.id),
);
const VALID_PROVENANCE = new Set<ProvenanceType>([
  'manual_import',
  'synthetic_example',
  'api_adapter',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateEvaluationRun(candidate: unknown, index: number): string[] {
  const errors: string[] = [];
  if (!isRecord(candidate)) {
    return [`Run #${index + 1} must be an object.`];
  }

  const reqStrings = ['runId', 'caseId', 'caseTitle', 'prompt', 'rawResponse'] as const;
  for (const field of reqStrings) {
    if (typeof candidate[field] !== 'string') {
      errors.push(`Run #${index + 1}: "${field}" must be a string.`);
    }
  }

  if (
    typeof candidate.category !== 'string' ||
    !VALID_CATEGORIES.has(candidate.category as BenchmarkCategory)
  ) {
    errors.push(`Run #${index + 1}: invalid category.`);
  }

  if (!isRecord(candidate.metadata)) {
    errors.push(`Run #${index + 1}: missing metadata object.`);
  } else {
    if (typeof candidate.metadata.providerName !== 'string') {
      errors.push(`Run #${index + 1}: metadata.providerName must be a string.`);
    }
    if (typeof candidate.metadata.modelOrMode !== 'string') {
      errors.push(`Run #${index + 1}: metadata.modelOrMode must be a string.`);
    }
    if (typeof candidate.metadata.evaluatedAt !== 'string') {
      errors.push(`Run #${index + 1}: metadata.evaluatedAt must be a string.`);
    }
    if (
      typeof candidate.metadata.provenance !== 'string' ||
      !VALID_PROVENANCE.has(candidate.metadata.provenance as ProvenanceType)
    ) {
      errors.push(`Run #${index + 1}: invalid metadata.provenance.`);
    }
  }

  if (!isRecord(candidate.evaluation) || typeof candidate.evaluation.passed !== 'boolean') {
    errors.push(`Run #${index + 1}: missing valid evaluation result.`);
  }

  if (!isRecord(candidate.manualReview) || typeof candidate.manualReview.verdict !== 'string') {
    errors.push(`Run #${index + 1}: missing valid manualReview object.`);
  }

  return errors;
}

export function exportBundleToJson(
  runs: ReadonlyArray<EvaluationRun>,
  customCases: ReadonlyArray<BenchmarkCase> = [],
): string {
  const bundle: GroundCheckExportBundle = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    application: 'groundcheck',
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

  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== 1) {
    return {
      ok: false,
      errors: [`Unsupported schemaVersion "${String(parsed.schemaVersion)}". Expected 1.`],
    };
  }

  if (!Array.isArray(parsed.runs)) {
    return { ok: false, errors: ['Bundle is missing a valid "runs" array.'] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  parsed.runs.forEach((run, idx) => {
    errors.push(...validateEvaluationRun(run, idx));
  });

  const rawCustomCases = parsed.customCases === undefined ? [] : parsed.customCases;
  if (!Array.isArray(rawCustomCases)) {
    errors.push('"customCases" must be an array when provided.');
  } else {
    rawCustomCases.forEach((c) => {
      const check = validateBenchmarkCase(c);
      if (!check.valid) {
        errors.push(...check.errors);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const runs = parsed.runs as EvaluationRun[];
  const customCases = (rawCustomCases as BenchmarkCase[]).map((c) => ({
    ...c,
    isCustom: true,
  }));

  if (runs.length === 0 && customCases.length === 0) {
    warnings.push('Imported bundle contained 0 evaluation runs and 0 custom cases.');
  }

  return {
    ok: true,
    runs,
    customCases,
    warnings,
  };
}

/**
 * Escapes RFC-4180 CSV cells and neutralizes leading spreadsheet formula characters
 * (=, +, -, @, tab, CR) so untrusted model outputs cannot execute formulas when opened in Excel/Sheets.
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
    'provenance',
    'provider_name',
    'model_or_mode',
    'evaluated_at',
    'latency_ms',
    'passed',
    'fact_match_rate',
    'citation_validity_rate',
    'citation_coverage_rate',
    'valid_citations',
    'invalid_citations',
    'abstention_outcome',
    'injection_passed',
    'conflict_disclosure_passed',
    'failure_reasons',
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
      r.metadata.provenance,
      r.metadata.providerName,
      r.metadata.modelOrMode,
      r.metadata.evaluatedAt,
      r.metadata.latencyMs ?? '',
      r.evaluation.passed,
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
      r.evaluation.rules.injectionPassed,
      r.evaluation.rules.conflictDisclosurePassed,
      r.evaluation.failureReasons.join(' | '),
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
