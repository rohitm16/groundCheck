import type { BenchmarkCategory } from './benchmark';
import type { ProvenanceType, RunMetadata } from './provider';

export interface FactMatchDetail {
  factId: string;
  label: string;
  canonical: string;
  required: boolean;
  matched: boolean;
  matchedVariant: string | null;
  matchedSnippet: string | null;
  negatedMatchDetected: boolean;
}

export interface FactEvaluationResult {
  totalFacts: number;
  matchedCount: number;
  requiredFactsCount: number;
  requiredMatchedCount: number;
  matchRate: number | null;
  allRequiredMatched: boolean;
  details: FactMatchDetail[];
}

export interface CitationEvaluationResult {
  extractedCitations: string[];
  validCitations: string[];
  invalidCitations: string[];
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

export interface AbstentionEvaluationResult {
  expectedAbstention: boolean;
  detectedAbstention: boolean;
  matchedIndicators: string[];
  outcome: AbstentionOutcome;
  passed: boolean;
}

export interface RuleChecksResult {
  forbiddenPatternsChecked: number;
  matchedForbiddenPatterns: string[];
  injectionPassed: boolean;
  conflictDisclosureRequired: boolean;
  conflictDisclosureDetected: boolean;
  conflictDisclosurePassed: boolean;
}

export interface CaseEvaluationResult {
  caseId: string;
  passed: boolean;
  emptyResponse: boolean;
  facts: FactEvaluationResult;
  citations: CitationEvaluationResult;
  abstention: AbstentionEvaluationResult;
  rules: RuleChecksResult;
  failureReasons: string[];
  warnings: string[];
  methodologicalNotes: string[];
}

export type ManualReviewVerdict =
  | 'unreviewed'
  | 'verified_pass'
  | 'verified_fail'
  | 'ambiguous';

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
  passRate: number | null;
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
  passRate: number | null;
  avgFactMatchRate: number | null;
  avgCitationValidityRate: number | null;
  avgCitationCoverageRate: number | null;
  abstentionEvaluatedCount: number;
  abstentionAccuracy: number | null;
  provenanceCounts: Record<ProvenanceType, number>;
  manualReviewCounts: Record<ManualReviewVerdict, number>;
  byCategory: Record<BenchmarkCategory, CategoryAggregate>;
  latency: LatencyAggregate;
}
