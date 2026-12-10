import rawBenchmarks from './benchmarks.json';
import { BENCHMARK_CATEGORIES, type BenchmarkCase, type BenchmarkCategory } from '../types';

const VALID_CATEGORIES = new Set<BenchmarkCategory>(
  BENCHMARK_CATEGORIES.map((c) => c.id),
);

export function validateBenchmarkCase(candidate: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!candidate || typeof candidate !== 'object') {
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
      if (!doc || typeof doc.id !== 'string' || !doc.id.trim()) {
        errors.push(`Case ${c.id ?? '?'}: document #${idx + 1} missing id.`);
        return;
      }
      const lower = doc.id.trim().toLowerCase();
      if (docIds.has(lower)) {
        errors.push(`Case ${c.id ?? '?'}: duplicate document id "${doc.id}".`);
      }
      docIds.add(lower);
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
  }
  if (!c.expectedAbstention || typeof c.expectedAbstention.required !== 'boolean') {
    errors.push(`Case ${c.id ?? '?'}: missing expectedAbstention.`);
  }
  if (!c.evaluationRules || typeof c.evaluationRules.minFactMatchRatio !== 'number') {
    errors.push(`Case ${c.id ?? '?'}: missing evaluationRules.`);
  }

  return { valid: errors.length === 0, errors };
}

export const BUILTIN_BENCHMARKS: ReadonlyArray<BenchmarkCase> =
  rawBenchmarks as BenchmarkCase[];

export function getBenchmarkById(
  id: string,
  customCases: ReadonlyArray<BenchmarkCase> = [],
): BenchmarkCase | undefined {
  return (
    BUILTIN_BENCHMARKS.find((c) => c.id === id) ??
    customCases.find((c) => c.id === id)
  );
}
