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
  const caseLabel = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : '?';

  if (typeof c.id !== 'string' || !c.id.trim()) {
    errors.push('Missing non-empty case id.');
  }
  if (typeof c.title !== 'string' || !c.title.trim()) {
    errors.push(`Case ${caseLabel}: missing title.`);
  }
  if (!c.category || !VALID_CATEGORIES.has(c.category)) {
    errors.push(`Case ${caseLabel}: invalid category.`);
  }
  if (!c.difficulty || !['easy', 'medium', 'hard'].includes(c.difficulty)) {
    errors.push(`Case ${caseLabel}: invalid difficulty.`);
  }
  if (typeof c.question !== 'string' || !c.question.trim()) {
    errors.push(`Case ${caseLabel}: missing question.`);
  }
  if (typeof c.groundTruthNotes !== 'string') {
    errors.push(`Case ${caseLabel}: groundTruthNotes must be a string.`);
  }
  if (c.isCustom !== undefined && typeof c.isCustom !== 'boolean') {
    errors.push(`Case ${caseLabel}: isCustom must be a boolean when provided.`);
  }

  if (!Array.isArray(c.documents) || c.documents.length === 0) {
    errors.push(`Case ${caseLabel}: must include at least one document.`);
  }

  const docIds = new Set<string>();
  if (Array.isArray(c.documents)) {
    c.documents.forEach((doc, idx) => {
      if (
        !doc ||
        typeof doc !== 'object' ||
        Array.isArray(doc) ||
        typeof doc.id !== 'string' ||
        !doc.id.trim()
      ) {
        errors.push(`Case ${caseLabel}: document #${idx + 1} must be an object with non-empty id.`);
        return;
      }
      const lower = doc.id.trim().toLowerCase();
      if (docIds.has(lower)) {
        errors.push(`Case ${caseLabel}: duplicate document id "${doc.id}".`);
      }
      docIds.add(lower);
      if (typeof doc.title !== 'string') {
        errors.push(`Case ${caseLabel}: document "${doc.id}" missing string title.`);
      }
      if (typeof doc.content !== 'string' || !doc.content.trim()) {
        errors.push(`Case ${caseLabel}: document "${doc.id}" has empty content.`);
      }
      if (doc.sourceNote !== undefined && typeof doc.sourceNote !== 'string') {
        errors.push(`Case ${caseLabel}: document "${doc.id}" sourceNote must be a string when provided.`);
      }
    });
  }

  if (!Array.isArray(c.expectedCitations)) {
    errors.push(`Case ${caseLabel}: expectedCitations must be an array.`);
  } else {
    for (const cit of c.expectedCitations) {
      if (
        typeof cit !== 'string' ||
        !cit.trim() ||
        !docIds.has(cit.trim().toLowerCase())
      ) {
        errors.push(
          `Case ${caseLabel}: expectedCitation "${String(cit)}" does not match any document ID.`,
        );
      }
    }
  }

  if (!Array.isArray(c.expectedFacts)) {
    errors.push(`Case ${caseLabel}: expectedFacts must be an array.`);
  } else {
    const factIds = new Set<string>();
    c.expectedFacts.forEach((fact, idx) => {
      if (!fact || typeof fact !== 'object' || Array.isArray(fact)) {
        errors.push(`Case ${caseLabel}: expectedFact #${idx + 1} must be an object.`);
        return;
      }
      if (typeof fact.id !== 'string' || !fact.id.trim()) {
        errors.push(`Case ${caseLabel}: expectedFact #${idx + 1} missing id.`);
      } else {
        const lowerFactId = fact.id.trim().toLowerCase();
        if (factIds.has(lowerFactId)) {
          errors.push(`Case ${caseLabel}: duplicate expectedFact id "${fact.id}".`);
        }
        factIds.add(lowerFactId);
      }
      if (typeof fact.label !== 'string') {
        errors.push(`Case ${caseLabel}: expectedFact #${idx + 1} missing label.`);
      }
      if (typeof fact.canonical !== 'string' || !fact.canonical.trim()) {
        errors.push(`Case ${caseLabel}: expectedFact #${idx + 1} missing canonical text.`);
      }
      if (
        !Array.isArray(fact.acceptableVariations) ||
        fact.acceptableVariations.some((v) => typeof v !== 'string' || !v.trim())
      ) {
        errors.push(
          `Case ${caseLabel}: expectedFact #${idx + 1} acceptableVariations must be non-empty string[].`,
        );
      }
      if (typeof fact.required !== 'boolean') {
        errors.push(`Case ${caseLabel}: expectedFact #${idx + 1} required must be boolean.`);
      }
      if (fact.expectedSourceIds !== undefined) {
        if (
          !Array.isArray(fact.expectedSourceIds) ||
          fact.expectedSourceIds.some(
            (id) =>
              typeof id !== 'string' ||
              !id.trim() ||
              !docIds.has(id.trim().toLowerCase()),
          )
        ) {
          errors.push(
            `Case ${caseLabel}: expectedFact #${idx + 1} expectedSourceIds must match case document IDs.`,
          );
        }
      }
    });
  }

  if (
    !c.expectedAbstention ||
    typeof c.expectedAbstention !== 'object' ||
    Array.isArray(c.expectedAbstention) ||
    typeof c.expectedAbstention.required !== 'boolean' ||
    typeof c.expectedAbstention.rationale !== 'string'
  ) {
    errors.push(`Case ${caseLabel}: missing valid expectedAbstention.`);
  }

  const rules = c.evaluationRules;
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) {
    errors.push(`Case ${caseLabel}: evaluationRules must be an object.`);
  } else {
    if (
      typeof rules.minFactMatchRatio !== 'number' ||
      !Number.isFinite(rules.minFactMatchRatio) ||
      rules.minFactMatchRatio < 0 ||
      rules.minFactMatchRatio > 1
    ) {
      errors.push(`Case ${caseLabel}: evaluationRules.minFactMatchRatio must be a finite number in [0, 1].`);
    }
    if (
      typeof rules.minCitationCoverage !== 'number' ||
      !Number.isFinite(rules.minCitationCoverage) ||
      rules.minCitationCoverage < 0 ||
      rules.minCitationCoverage > 1
    ) {
      errors.push(`Case ${caseLabel}: evaluationRules.minCitationCoverage must be a finite number in [0, 1].`);
    }
    if (typeof rules.requireAllRequiredFacts !== 'boolean') {
      errors.push(`Case ${caseLabel}: evaluationRules.requireAllRequiredFacts must be boolean.`);
    }
    if (typeof rules.requireValidCitationsOnly !== 'boolean') {
      errors.push(`Case ${caseLabel}: evaluationRules.requireValidCitationsOnly must be boolean.`);
    }
    if (typeof rules.notes !== 'string') {
      errors.push(`Case ${caseLabel}: evaluationRules.notes must be a string.`);
    }
    if (
      rules.requireConflictDisclosure !== undefined &&
      typeof rules.requireConflictDisclosure !== 'boolean'
    ) {
      errors.push(
        `Case ${caseLabel}: evaluationRules.requireConflictDisclosure must be a boolean when provided.`,
      );
    }
    if (rules.forbiddenPatterns !== undefined) {
      if (
        !Array.isArray(rules.forbiddenPatterns) ||
        rules.forbiddenPatterns.some((p) => typeof p !== 'string' || !p.trim())
      ) {
        errors.push(
          `Case ${caseLabel}: evaluationRules.forbiddenPatterns must be an array of non-empty strings when provided.`,
        );
      }
    }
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
