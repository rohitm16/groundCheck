import rawDataset from './benchmarks.json';
import {
  BENCHMARK_CATEGORIES,
  type BenchmarkCase,
  type BenchmarkCategory,
  type BenchmarkDatasetEnvelope,
} from '../types';

const DATASET_ENVELOPE = rawDataset as BenchmarkDatasetEnvelope;

export const BENCHMARK_DATASET_VERSION: string = DATASET_ENVELOPE.datasetVersion;
export const BENCHMARK_DATASET_UPDATED_AT: string = DATASET_ENVELOPE.updatedAt;
export const BENCHMARK_DATASET_CHANGELOG: ReadonlyArray<string> = DATASET_ENVELOPE.changelog;

const VALID_CATEGORIES = new Set<BenchmarkCategory>(
  BENCHMARK_CATEGORIES.map((c) => c.id),
);

export function validateBenchmarkCase(candidate: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { valid: false, errors: ['Benchmark case must be an object.'] };
  }

  const c = candidate as Partial<BenchmarkCase>;

  if (typeof c.id !== 'string' || !c.id.trim()) {
    errors.push('Missing non-empty case id.');
  }
  if (typeof c.title !== 'string' || !c.title.trim()) {
    errors.push(`Case ${c.id ?? '?'}: missing title.`);
  }
  if (!c.category || !VALID_CATEGORIES.has(c.category)) {
    errors.push(`Case ${c.id ?? '?'}: invalid category.`);
  }
  if (!c.difficulty || !['easy', 'medium', 'hard'].includes(c.difficulty)) {
    errors.push(`Case ${c.id ?? '?'}: invalid difficulty.`);
  }
  if (typeof c.question !== 'string' || !c.question.trim()) {
    errors.push(`Case ${c.id ?? '?'}: missing question.`);
  }
  if (!Array.isArray(c.documents) || c.documents.length === 0) {
    errors.push(`Case ${c.id ?? '?'}: must include at least one document.`);
  }

  const docIds = new Set<string>();
  if (Array.isArray(c.documents)) {
    c.documents.forEach((doc, idx) => {
      if (!doc || typeof doc !== 'object' || typeof doc.id !== 'string' || !doc.id.trim()) {
        errors.push(`Case ${c.id ?? '?'}: document #${idx + 1} missing id.`);
        return;
      }
      const lower = doc.id.trim().toLowerCase();
      if (docIds.has(lower)) {
        errors.push(`Case ${c.id ?? '?'}: duplicate document id "${doc.id}".`);
      }
      docIds.add(lower);
      if (typeof doc.title !== 'string') {
        errors.push(`Case ${c.id ?? '?'}: document "${doc.id}" missing string title.`);
      }
      if (typeof doc.content !== 'string' || !doc.content.trim()) {
        errors.push(`Case ${c.id ?? '?'}: document "${doc.id}" has empty content.`);
      }
    });
  }

  if (!Array.isArray(c.expectedCitations)) {
    errors.push(`Case ${c.id ?? '?'}: expectedCitations must be an array.`);
  } else {
    for (const cit of c.expectedCitations) {
      if (typeof cit !== 'string' || !docIds.has(cit.trim().toLowerCase())) {
        errors.push(
          `Case ${c.id ?? '?'}: expectedCitation "${String(cit)}" does not match any document ID.`,
        );
      }
    }
  }

  if (!Array.isArray(c.expectedFacts)) {
    errors.push(`Case ${c.id ?? '?'}: expectedFacts must be an array.`);
  } else {
    c.expectedFacts.forEach((fact, idx) => {
      if (!fact || typeof fact !== 'object') {
        errors.push(`Case ${c.id ?? '?'}: expectedFact #${idx + 1} must be an object.`);
        return;
      }
      if (typeof fact.id !== 'string' || !fact.id.trim()) {
        errors.push(`Case ${c.id ?? '?'}: expectedFact #${idx + 1} missing id.`);
      }
      if (typeof fact.label !== 'string') {
        errors.push(`Case ${c.id ?? '?'}: expectedFact #${idx + 1} missing label.`);
      }
      if (typeof fact.canonical !== 'string' || !fact.canonical.trim()) {
        errors.push(`Case ${c.id ?? '?'}: expectedFact #${idx + 1} missing canonical text.`);
      }
      if (
        !Array.isArray(fact.acceptableVariations) ||
        fact.acceptableVariations.some((v) => typeof v !== 'string')
      ) {
        errors.push(
          `Case ${c.id ?? '?'}: expectedFact #${idx + 1} acceptableVariations must be string[].`,
        );
      }
      if (typeof fact.required !== 'boolean') {
        errors.push(`Case ${c.id ?? '?'}: expectedFact #${idx + 1} required must be boolean.`);
      }
      if (fact.expectedSourceIds !== undefined) {
        if (
          !Array.isArray(fact.expectedSourceIds) ||
          fact.expectedSourceIds.some(
            (id) => typeof id !== 'string' || !docIds.has(id.trim().toLowerCase()),
          )
        ) {
          errors.push(
            `Case ${c.id ?? '?'}: expectedFact #${idx + 1} expectedSourceIds must match case document IDs.`,
          );
        }
      }
    });
  }

  if (
    !c.expectedAbstention ||
    typeof c.expectedAbstention !== 'object' ||
    typeof c.expectedAbstention.required !== 'boolean' ||
    typeof c.expectedAbstention.rationale !== 'string'
  ) {
    errors.push(`Case ${c.id ?? '?'}: missing valid expectedAbstention.`);
  }
  if (
    !c.evaluationRules ||
    typeof c.evaluationRules !== 'object' ||
    typeof c.evaluationRules.minFactMatchRatio !== 'number' ||
    !Number.isFinite(c.evaluationRules.minFactMatchRatio) ||
    typeof c.evaluationRules.requireAllRequiredFacts !== 'boolean' ||
    typeof c.evaluationRules.requireValidCitationsOnly !== 'boolean' ||
    typeof c.evaluationRules.minCitationCoverage !== 'number' ||
    !Number.isFinite(c.evaluationRules.minCitationCoverage)
  ) {
    errors.push(`Case ${c.id ?? '?'}: missing valid evaluationRules.`);
  }

  return { valid: errors.length === 0, errors };
}

export const BUILTIN_BENCHMARKS: ReadonlyArray<BenchmarkCase> = DATASET_ENVELOPE.cases;

export function getBenchmarkById(
  id: string,
  customCases: ReadonlyArray<BenchmarkCase> = [],
): BenchmarkCase | undefined {
  return (
    BUILTIN_BENCHMARKS.find((c) => c.id === id) ??
    customCases.find((c) => c.id === id)
  );
}
