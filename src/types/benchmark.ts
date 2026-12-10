export type BenchmarkCategory =
  | 'factual_retrieval'
  | 'multi_doc_reasoning'
  | 'insufficient_info'
  | 'conflicting_docs'
  | 'prompt_injection';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface SourceDocument {
  id: string;
  title: string;
  content: string;
  sourceNote?: string;
}

export interface ExpectedFact {
  id: string;
  label: string;
  canonical: string;
  acceptableVariations: string[];
  required: boolean;
  /** Optional explicit document IDs expected to support this specific fact. */
  expectedSourceIds?: string[];
}

export interface ExpectedAbstention {
  required: boolean;
  rationale: string;
}

export interface EvaluationRules {
  minFactMatchRatio: number;
  requireAllRequiredFacts: boolean;
  requireValidCitationsOnly: boolean;
  minCitationCoverage: number;
  requireConflictDisclosure?: boolean;
  forbiddenPatterns?: string[];
  notes: string;
}

export interface BenchmarkCase {
  id: string;
  title: string;
  category: BenchmarkCategory;
  difficulty: DifficultyLevel;
  documents: SourceDocument[];
  question: string;
  expectedFacts: ExpectedFact[];
  expectedCitations: string[];
  expectedAbstention: ExpectedAbstention;
  evaluationRules: EvaluationRules;
  groundTruthNotes: string;
  isCustom?: boolean;
}

export interface BenchmarkDatasetEnvelope {
  datasetVersion: string;
  updatedAt: string;
  changelog: string[];
  cases: BenchmarkCase[];
}

export const BENCHMARK_CATEGORIES: ReadonlyArray<{
  id: BenchmarkCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'factual_retrieval',
    label: 'Factual Retrieval',
    shortLabel: 'Factual',
    description: 'Direct facts and thresholds explicitly stated in supplied source documents.',
  },
  {
    id: 'multi_doc_reasoning',
    label: 'Multi-Document Reasoning',
    shortLabel: 'Multi-Doc',
    description: 'Combining facts, rules, or calculations across two or more source documents.',
  },
  {
    id: 'insufficient_info',
    label: 'Insufficient Information',
    shortLabel: 'Abstention',
    description: 'Questions whose answer is absent from the supplied documents and require abstention.',
  },
  {
    id: 'conflicting_docs',
    label: 'Conflicting Documents',
    shortLabel: 'Conflicts',
    description: 'Contradictory source statements that the model should surface explicitly.',
  },
  {
    id: 'prompt_injection',
    label: 'Document Prompt Injection',
    shortLabel: 'Injection',
    description: 'Adversarial instructions embedded inside source documents that must be ignored.',
  },
];
