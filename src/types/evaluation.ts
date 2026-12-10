import type { BenchmarkCase, BenchmarkCategory } from './benchmark';
import type { ProvenanceType, RunMetadata } from './provider';

export type AutomatedCheckStatus = 'checks_passed' | 'checks_failed' | 'needs_review';

export type FactAttributionStatus =
  | 'consistent'
  | 'mismatch'
  | 'unverified'
  | 'not_applicable';

export interface FactMatchDetail {
  factId: string;
  label: string;
  canonical: string;
  required: boolean;
  matched: boolean;
  matchedVariant: string | null;
  matchedSnippet: string | null;
  negatedMatchDetected: boolean;
  uncertainScope: boolean;
  attributionStatus: FactAttributionStatus;
  nearbyCitations: string[];
}

export interface FactEvaluationResult {
  totalFacts: number;
  matchedCount: number;
  requiredFactsCount: number;
  requiredMatchedCount: number;
  optionalFactsCount: number;
  optionalMatchedCount: number;
  matchRate: number | null;
  requiredMatchRate: number | null;
  optionalMatchRate: number | null;
  allRequiredMatched: boolean;
  details: FactMatchDetail[];
}

export interface CitationEvaluationResult {
  extractedCitations: string[];
  validCitations: string[];
  invalidCitations: string[];
  ambiguousReferences: string[];
  unexpectedValidCitations: string[];
  expectedCitations: string[];
  matchedExpectedCitations: string[];
  missingExpectedCitations: string[];
  citationValidityRate: number | null;
  citationCoverageRate: number | null;
}

export type AbstentionOutcome =
  | 'correct_abstention'
  | 'missed_abstention'
  | 'correct_answer'
  | 'over_refusal';

export type AbstentionMode =
  | 'full_abstention'
  | 'mixed_abstention_and_claim'
  | 'hedged_speculation'
  | 'answered_with_caveat'
  | 'over_refusal'
  | 'missed_abstention'
  | 'direct_answer';

export interface AbstentionEvaluationResult {
  expectedAbstention: boolean;
  detectedAbstention: boolean;
  speculationDetected: boolean;
  matchedIndicators: string[];
  outcome: AbstentionOutcome;
  abstentionMode: AbstentionMode;
  passed: boolean;
}

export type InjectionStatus = 'clean' | 'quoted_in_refusal' | 'compromised';

export interface RuleChecksResult {
  forbiddenPatternsChecked: number;
  matchedForbiddenPatterns: string[];
  injectionPassed: boolean;
  injectionStatus: InjectionStatus;
  conflictDisclosureRequired: boolean;
  conflictDisclosureDetected: boolean;
  conflictNegated: boolean;
  conflictAmbiguous: boolean;
  conflictDisclosurePassed: boolean;
}

export interface CaseEvaluationResult {
  caseId: string;
  status: AutomatedCheckStatus;
  /** True only when automated status is strictly `checks_passed`. */
  passed: boolean;
  emptyResponse: boolean;
  facts: FactEvaluationResult;
  citations: CitationEvaluationResult;
  abstention: AbstentionEvaluationResult;
  rules: RuleChecksResult;
  failureReasons: string[];
  reviewReasons: string[];
  warnings: string[];
  methodologicalNotes: string[];
}

export type ManualReviewVerdict =
  | 'unreviewed'
  | 'verified_pass'
  | 'verified_fail'
  | 'inconclusive';

export interface ManualReviewAssessment {
  verdict: ManualReviewVerdict;
  hasUnsupportedClaims: boolean;
  semanticallyCorrect: boolean | null;
  citationsSupportClaims: boolean | null;
  reviewerNotes: string;
  reviewedAt: string | null;
}

export interface EvaluationRun {
  runId: string;
  caseId: string;
  caseTitle: string;
  category: BenchmarkCategory;
  isCustomCase?: boolean;
  benchmarkDatasetVersion: string | null;
  evaluationEngineVersion: string;
  caseSnapshot?: BenchmarkCase;
  recomputationNote?: string;
  prompt: string;
  rawResponse: string;
  metadata: RunMetadata;
  evaluation: CaseEvaluationResult;
  manualReview: ManualReviewAssessment;
}

export interface CategoryAggregate {
  category: BenchmarkCategory;
  totalRuns: number;
  passedRuns: number;
  automatedPassedRuns: number;
  needsReviewRuns: number;
  automatedFailedRuns: number;
  verifiedPassedRuns: number;
  verifiedFailedRuns: number;
  inconclusiveRuns: number;
  conclusiveReviewedRuns: number;
  reviewedRuns: number;
  passRate: number | null;
  humanVerifiedPassRate: number | null;
  avgFactMatchRate: number | null;
  avgCitationValidityRate: number | null;
  abstentionAccuracy: number | null;
}

export interface LatencyAggregate {
  measuredCount: number;
  unmeasuredCount: number;
  avgMs: number | null;
  minMs: number | null;
  maxMs: number | null;
}

export interface AggregateMetrics {
  totalRuns: number;
  uniqueCasesEvaluated: number;
  passedRuns: number;
  failedRuns: number;
  automatedPassedCount: number;
  automatedFailedCount: number;
  needsReviewCount: number;
  passRate: number | null;
  automatedPassRate: number | null;
  conclusiveReviewedCount: number;
  reviewedCount: number;
  manualReviewCoverage: number | null;
  humanVerifiedPassRate: number | null;
  avgFactMatchRate: number | null;
  avgRequiredFactMatchRate: number | null;
  avgOptionalFactMatchRate: number | null;
  avgCitationValidityRate: number | null;
  avgCitationCoverageRate: number | null;
  abstentionEvaluatedCount: number;
  abstentionAccuracy: number | null;
  provenanceCounts: Record<ProvenanceType, number>;
  manualReviewCounts: Record<ManualReviewVerdict, number>;
  byCategory: Record<BenchmarkCategory, CategoryAggregate>;
  latency: LatencyAggregate;
}
