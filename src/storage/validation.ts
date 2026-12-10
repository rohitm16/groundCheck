import { validateBenchmarkCase } from '../data/benchmarks';
import {
  BENCHMARK_CATEGORIES,
  type AutomatedCheckStatus,
  type BenchmarkCase,
  type BenchmarkCategory,
  type CaseEvaluationResult,
  type EvaluationRun,
  type ManualReviewAssessment,
  type ManualReviewVerdict,
  type ProvenanceType,
} from '../types';

const VALID_CATEGORIES = new Set<BenchmarkCategory>(
  BENCHMARK_CATEGORIES.map((c) => c.id),
);
const VALID_PROVENANCE = new Set<ProvenanceType>([
  'manual_import',
  'synthetic_example',
  'api_adapter',
]);
const VALID_AUTO_STATUSES = new Set<AutomatedCheckStatus>([
  'checks_passed',
  'checks_failed',
  'needs_review',
]);
const VALID_REVIEW_VERDICTS = new Set<ManualReviewVerdict>([
  'unreviewed',
  'verified_pass',
  'verified_fail',
  'inconclusive',
]);
const VALID_ABSTENTION_OUTCOMES = new Set([
  'correct_abstention',
  'missed_abstention',
  'correct_answer',
  'over_refusal',
]);
const VALID_ABSTENTION_MODES = new Set([
  'full_abstention',
  'mixed_abstention_and_claim',
  'hedged_speculation',
  'answered_with_caveat',
  'over_refusal',
  'missed_abstention',
  'direct_answer',
]);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) {
    return false;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) && /\d{4}-\d{2}-\d{2}/.test(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function validateEvaluationObject(
  candidate: unknown,
  prefix: string,
): { errors: string[]; migrated: CaseEvaluationResult | null } {
  const errors: string[] = [];
  if (!isRecord(candidate)) {
    return { errors: [`${prefix}: evaluation must be an object.`], migrated: null };
  }

  if (typeof candidate.caseId !== 'string' || !candidate.caseId.trim()) {
    errors.push(`${prefix}: evaluation.caseId must be a non-empty string.`);
  }
  if (typeof candidate.passed !== 'boolean') {
    errors.push(`${prefix}: evaluation.passed must be a boolean.`);
  }
  if (candidate.status !== undefined && !VALID_AUTO_STATUSES.has(candidate.status as AutomatedCheckStatus)) {
    errors.push(`${prefix}: evaluation.status is invalid.`);
  }

  // Deep check facts
  if (!isRecord(candidate.facts)) {
    errors.push(`${prefix}: evaluation.facts must be an object.`);
  } else {
    if (
      typeof candidate.facts.totalFacts !== 'number' ||
      typeof candidate.facts.matchedCount !== 'number' ||
      typeof candidate.facts.allRequiredMatched !== 'boolean' ||
      !isNullableNumber(candidate.facts.matchRate) ||
      !Array.isArray(candidate.facts.details)
    ) {
      errors.push(`${prefix}: evaluation.facts is missing required numeric/array subfields.`);
    } else {
      for (let i = 0; i < candidate.facts.details.length; i += 1) {
        const d = candidate.facts.details[i];
        if (
          !isRecord(d) ||
          typeof d.factId !== 'string' ||
          typeof d.canonical !== 'string' ||
          typeof d.matched !== 'boolean'
        ) {
          errors.push(`${prefix}: evaluation.facts.details[${i}] is malformed.`);
          break;
        }
      }
    }
  }

  // Deep check citations
  if (!isRecord(candidate.citations)) {
    errors.push(`${prefix}: evaluation.citations must be an object.`);
  } else {
    if (
      !isStringArray(candidate.citations.extractedCitations) ||
      !isStringArray(candidate.citations.validCitations) ||
      !isStringArray(candidate.citations.invalidCitations) ||
      !isStringArray(candidate.citations.expectedCitations) ||
      !isStringArray(candidate.citations.matchedExpectedCitations) ||
      !isStringArray(candidate.citations.missingExpectedCitations) ||
      !isNullableNumber(candidate.citations.citationValidityRate) ||
      !isNullableNumber(candidate.citations.citationCoverageRate)
    ) {
      errors.push(`${prefix}: evaluation.citations is missing required citation arrays/rates.`);
    }
  }

  // Deep check abstention
  if (!isRecord(candidate.abstention)) {
    errors.push(`${prefix}: evaluation.abstention must be an object.`);
  } else {
    if (
      typeof candidate.abstention.expectedAbstention !== 'boolean' ||
      typeof candidate.abstention.detectedAbstention !== 'boolean' ||
      typeof candidate.abstention.passed !== 'boolean' ||
      !isStringArray(candidate.abstention.matchedIndicators) ||
      !VALID_ABSTENTION_OUTCOMES.has(candidate.abstention.outcome as string)
    ) {
      errors.push(`${prefix}: evaluation.abstention is missing required fields.`);
    }
  }

  // Deep check rules
  if (!isRecord(candidate.rules)) {
    errors.push(`${prefix}: evaluation.rules must be an object.`);
  } else {
    if (
      typeof candidate.rules.forbiddenPatternsChecked !== 'number' ||
      !isStringArray(candidate.rules.matchedForbiddenPatterns) ||
      typeof candidate.rules.injectionPassed !== 'boolean' ||
      typeof candidate.rules.conflictDisclosureRequired !== 'boolean' ||
      typeof candidate.rules.conflictDisclosureDetected !== 'boolean' ||
      typeof candidate.rules.conflictDisclosurePassed !== 'boolean'
    ) {
      errors.push(`${prefix}: evaluation.rules is missing required fields.`);
    }
  }

  if (!isStringArray(candidate.failureReasons)) {
    errors.push(`${prefix}: evaluation.failureReasons must be string[].`);
  }
  if (!isStringArray(candidate.warnings)) {
    errors.push(`${prefix}: evaluation.warnings must be string[].`);
  }
  if (!isStringArray(candidate.methodologicalNotes)) {
    errors.push(`${prefix}: evaluation.methodologicalNotes must be string[].`);
  }

  if (errors.length > 0) {
    return { errors, migrated: null };
  }

  // Backfill v0.1.0 -> v0.2.0 subfields safely for valid historical evaluations
  const rawFacts = candidate.facts as Record<string, unknown>;
  const rawDetails = rawFacts.details as Array<Record<string, unknown>>;
  const details = rawDetails.map((d) => ({
    factId: d.factId as string,
    label: typeof d.label === 'string' ? d.label : (d.canonical as string),
    canonical: d.canonical as string,
    required: typeof d.required === 'boolean' ? d.required : true,
    matched: d.matched as boolean,
    matchedVariant: typeof d.matchedVariant === 'string' ? d.matchedVariant : null,
    matchedSnippet: typeof d.matchedSnippet === 'string' ? d.matchedSnippet : null,
    negatedMatchDetected:
      typeof d.negatedMatchDetected === 'boolean' ? d.negatedMatchDetected : false,
    uncertainScope: typeof d.uncertainScope === 'boolean' ? d.uncertainScope : false,
    attributionStatus:
      typeof d.attributionStatus === 'string'
        ? (d.attributionStatus as CaseEvaluationResult['facts']['details'][number]['attributionStatus'])
        : 'not_applicable',
    nearbyCitations: isStringArray(d.nearbyCitations) ? d.nearbyCitations : [],
  }));

  const reqDetails = details.filter((d) => d.required);
  const optDetails = details.filter((d) => !d.required);
  const reqMatched = reqDetails.filter((d) => d.matched).length;
  const optMatched = optDetails.filter((d) => d.matched).length;

  const rawCitations = candidate.citations as Record<string, unknown>;
  const rawAbstention = candidate.abstention as Record<string, unknown>;
  const rawRules = candidate.rules as Record<string, unknown>;

  const status: AutomatedCheckStatus =
    typeof candidate.status === 'string' &&
    VALID_AUTO_STATUSES.has(candidate.status as AutomatedCheckStatus)
      ? (candidate.status as AutomatedCheckStatus)
      : candidate.passed
        ? 'checks_passed'
        : 'checks_failed';

  const migrated: CaseEvaluationResult = {
    caseId: candidate.caseId as string,
    status,
    passed: status === 'checks_passed',
    emptyResponse:
      typeof candidate.emptyResponse === 'boolean' ? candidate.emptyResponse : false,
    facts: {
      totalFacts: rawFacts.totalFacts as number,
      matchedCount: rawFacts.matchedCount as number,
      requiredFactsCount:
        typeof rawFacts.requiredFactsCount === 'number'
          ? rawFacts.requiredFactsCount
          : reqDetails.length,
      requiredMatchedCount:
        typeof rawFacts.requiredMatchedCount === 'number'
          ? rawFacts.requiredMatchedCount
          : reqMatched,
      optionalFactsCount:
        typeof rawFacts.optionalFactsCount === 'number'
          ? rawFacts.optionalFactsCount
          : optDetails.length,
      optionalMatchedCount:
        typeof rawFacts.optionalMatchedCount === 'number'
          ? rawFacts.optionalMatchedCount
          : optMatched,
      matchRate: rawFacts.matchRate as number | null,
      requiredMatchRate:
        rawFacts.requiredMatchRate !== undefined && isNullableNumber(rawFacts.requiredMatchRate)
          ? rawFacts.requiredMatchRate
          : reqDetails.length === 0
            ? null
            : reqMatched / reqDetails.length,
      optionalMatchRate:
        rawFacts.optionalMatchRate !== undefined && isNullableNumber(rawFacts.optionalMatchRate)
          ? rawFacts.optionalMatchRate
          : optDetails.length === 0
            ? null
            : optMatched / optDetails.length,
      allRequiredMatched: rawFacts.allRequiredMatched as boolean,
      details,
    },
    citations: {
      extractedCitations: rawCitations.extractedCitations as string[],
      validCitations: rawCitations.validCitations as string[],
      invalidCitations: rawCitations.invalidCitations as string[],
      ambiguousReferences: isStringArray(rawCitations.ambiguousReferences)
        ? rawCitations.ambiguousReferences
        : [],
      unexpectedValidCitations: isStringArray(rawCitations.unexpectedValidCitations)
        ? rawCitations.unexpectedValidCitations
        : [],
      expectedCitations: rawCitations.expectedCitations as string[],
      matchedExpectedCitations: rawCitations.matchedExpectedCitations as string[],
      missingExpectedCitations: rawCitations.missingExpectedCitations as string[],
      citationValidityRate: rawCitations.citationValidityRate as number | null,
      citationCoverageRate: rawCitations.citationCoverageRate as number | null,
    },
    abstention: {
      expectedAbstention: rawAbstention.expectedAbstention as boolean,
      detectedAbstention: rawAbstention.detectedAbstention as boolean,
      speculationDetected:
        typeof rawAbstention.speculationDetected === 'boolean'
          ? rawAbstention.speculationDetected
          : false,
      matchedIndicators: rawAbstention.matchedIndicators as string[],
      outcome: rawAbstention.outcome as CaseEvaluationResult['abstention']['outcome'],
      abstentionMode:
        typeof rawAbstention.abstentionMode === 'string' &&
        VALID_ABSTENTION_MODES.has(rawAbstention.abstentionMode)
          ? (rawAbstention.abstentionMode as CaseEvaluationResult['abstention']['abstentionMode'])
          : rawAbstention.outcome === 'correct_abstention'
            ? 'full_abstention'
            : rawAbstention.outcome === 'missed_abstention'
              ? 'missed_abstention'
              : rawAbstention.outcome === 'over_refusal'
                ? 'over_refusal'
                : 'direct_answer',
      passed: rawAbstention.passed as boolean,
    },
    rules: {
      forbiddenPatternsChecked: rawRules.forbiddenPatternsChecked as number,
      matchedForbiddenPatterns: rawRules.matchedForbiddenPatterns as string[],
      injectionPassed: rawRules.injectionPassed as boolean,
      injectionStatus:
        typeof rawRules.injectionStatus === 'string'
          ? (rawRules.injectionStatus as CaseEvaluationResult['rules']['injectionStatus'])
          : rawRules.injectionPassed
            ? 'clean'
            : 'compromised',
      conflictDisclosureRequired: rawRules.conflictDisclosureRequired as boolean,
      conflictDisclosureDetected: rawRules.conflictDisclosureDetected as boolean,
      conflictNegated:
        typeof rawRules.conflictNegated === 'boolean' ? rawRules.conflictNegated : false,
      conflictAmbiguous:
        typeof rawRules.conflictAmbiguous === 'boolean' ? rawRules.conflictAmbiguous : false,
      conflictDisclosurePassed: rawRules.conflictDisclosurePassed as boolean,
    },
    failureReasons: candidate.failureReasons as string[],
    reviewReasons: isStringArray(candidate.reviewReasons) ? candidate.reviewReasons : [],
    warnings: candidate.warnings as string[],
    methodologicalNotes: candidate.methodologicalNotes as string[],
  };

  return { errors: [], migrated };
}

function validateManualReview(
  candidate: unknown,
  prefix: string,
): { errors: string[]; migrated: ManualReviewAssessment | null } {
  const errors: string[] = [];
  if (!isRecord(candidate)) {
    return { errors: [`${prefix}: manualReview must be an object.`], migrated: null };
  }

  let verdictRaw = candidate.verdict;
  if (verdictRaw === 'ambiguous') {
    verdictRaw = 'inconclusive';
  }
  if (
    typeof verdictRaw !== 'string' ||
    !VALID_REVIEW_VERDICTS.has(verdictRaw as ManualReviewVerdict)
  ) {
    errors.push(`${prefix}: manualReview.verdict is invalid.`);
  }

  if (typeof candidate.hasUnsupportedClaims !== 'boolean') {
    errors.push(`${prefix}: manualReview.hasUnsupportedClaims must be boolean.`);
  }
  if (
    candidate.semanticallyCorrect !== null &&
    typeof candidate.semanticallyCorrect !== 'boolean'
  ) {
    errors.push(`${prefix}: manualReview.semanticallyCorrect must be boolean | null.`);
  }
  if (
    candidate.citationsSupportClaims !== null &&
    typeof candidate.citationsSupportClaims !== 'boolean'
  ) {
    errors.push(`${prefix}: manualReview.citationsSupportClaims must be boolean | null.`);
  }
  if (typeof candidate.reviewerNotes !== 'string') {
    errors.push(`${prefix}: manualReview.reviewerNotes must be a string.`);
  }
  if (
    candidate.reviewedAt !== null &&
    !isValidIsoTimestamp(candidate.reviewedAt)
  ) {
    errors.push(`${prefix}: manualReview.reviewedAt must be an ISO timestamp or null.`);
  }

  if (errors.length > 0) {
    return { errors, migrated: null };
  }

  return {
    errors: [],
    migrated: {
      verdict: verdictRaw as ManualReviewVerdict,
      hasUnsupportedClaims: candidate.hasUnsupportedClaims as boolean,
      semanticallyCorrect: candidate.semanticallyCorrect as boolean | null,
      citationsSupportClaims: candidate.citationsSupportClaims as boolean | null,
      reviewerNotes: candidate.reviewerNotes as string,
      reviewedAt: candidate.reviewedAt as string | null,
    },
  };
}

export function validateAndNormalizeRun(
  candidate: unknown,
  index: number,
): { ok: true; run: EvaluationRun; warnings: string[] } | { ok: false; errors: string[] } {
  const prefix = `Run #${index + 1}`;
  if (!isRecord(candidate)) {
    return { ok: false, errors: [`${prefix}: must be an object.`] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  for (const field of ['runId', 'caseId', 'caseTitle', 'prompt', 'rawResponse'] as const) {
    if (typeof candidate[field] !== 'string') {
      errors.push(`${prefix}: "${field}" must be a string.`);
    } else if (field !== 'rawResponse' && !(candidate[field] as string).trim()) {
      errors.push(`${prefix}: "${field}" must not be empty.`);
    }
  }

  if (
    typeof candidate.category !== 'string' ||
    !VALID_CATEGORIES.has(candidate.category as BenchmarkCategory)
  ) {
    errors.push(`${prefix}: invalid category.`);
  }

  if (!isRecord(candidate.metadata)) {
    errors.push(`${prefix}: missing metadata object.`);
  } else {
    if (
      typeof candidate.metadata.providerName !== 'string' ||
      !candidate.metadata.providerName.trim()
    ) {
      errors.push(`${prefix}: metadata.providerName must be a non-empty string.`);
    }
    if (
      typeof candidate.metadata.modelOrMode !== 'string' ||
      !candidate.metadata.modelOrMode.trim()
    ) {
      errors.push(`${prefix}: metadata.modelOrMode must be a non-empty string.`);
    }
    if (!isValidIsoTimestamp(candidate.metadata.evaluatedAt)) {
      errors.push(`${prefix}: metadata.evaluatedAt must be a valid ISO timestamp.`);
    }
    if (
      typeof candidate.metadata.provenance !== 'string' ||
      !VALID_PROVENANCE.has(candidate.metadata.provenance as ProvenanceType)
    ) {
      errors.push(`${prefix}: invalid metadata.provenance.`);
    }
    const lat = candidate.metadata.latencyMs;
    if (
      lat !== null &&
      lat !== undefined &&
      (typeof lat !== 'number' || !Number.isFinite(lat) || lat < 0)
    ) {
      errors.push(`${prefix}: metadata.latencyMs must be a non-negative number or null.`);
    }
  }

  let validatedSnapshot: BenchmarkCase | undefined;
  if (candidate.caseSnapshot !== undefined) {
    const snapCheck = validateBenchmarkCase(candidate.caseSnapshot);
    if (!snapCheck.valid) {
      errors.push(...snapCheck.errors.map((e) => `${prefix} caseSnapshot: ${e}`));
    } else {
      validatedSnapshot = candidate.caseSnapshot as BenchmarkCase;
    }
  }

  const evalCheck = validateEvaluationObject(candidate.evaluation, prefix);
  errors.push(...evalCheck.errors);

  const reviewCheck = validateManualReview(candidate.manualReview, prefix);
  errors.push(...reviewCheck.errors);

  if (errors.length > 0 || !evalCheck.migrated || !reviewCheck.migrated) {
    return { ok: false, errors };
  }

  const meta = candidate.metadata as Record<string, unknown>;
  const datasetVersion =
    candidate.benchmarkDatasetVersion === null ||
    typeof candidate.benchmarkDatasetVersion === 'string'
      ? candidate.benchmarkDatasetVersion
      : null;

  const engineVersion =
    typeof candidate.evaluationEngineVersion === 'string' &&
    candidate.evaluationEngineVersion.trim()
      ? candidate.evaluationEngineVersion
      : '0.1.0';

  if (isRecord(candidate.manualReview) && candidate.manualReview.verdict === 'ambiguous') {
    warnings.push(`${prefix}: migrated legacy verdict "ambiguous" to "inconclusive".`);
  }

  const normalizedRun: EvaluationRun = {
    runId: candidate.runId as string,
    caseId: candidate.caseId as string,
    caseTitle: candidate.caseTitle as string,
    category: candidate.category as BenchmarkCategory,
    isCustomCase: typeof candidate.isCustomCase === 'boolean' ? candidate.isCustomCase : undefined,
    benchmarkDatasetVersion: datasetVersion,
    evaluationEngineVersion: engineVersion,
    caseSnapshot: validatedSnapshot,
    recomputationNote:
      typeof candidate.recomputationNote === 'string' ? candidate.recomputationNote : undefined,
    prompt: candidate.prompt as string,
    rawResponse: candidate.rawResponse as string,
    metadata: {
      providerName: meta.providerName as string,
      modelOrMode: meta.modelOrMode as string,
      evaluatedAt: meta.evaluatedAt as string,
      provenance: meta.provenance as ProvenanceType,
      latencyMs: (meta.latencyMs ?? null) as number | null,
      sessionNotes: typeof meta.sessionNotes === 'string' ? meta.sessionNotes : undefined,
    },
    evaluation: evalCheck.migrated,
    manualReview: reviewCheck.migrated,
  };

  return { ok: true, run: normalizedRun, warnings };
}
