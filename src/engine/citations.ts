import type { CitationEvaluationResult } from '../types';

/**
 * Matches structured document ID tokens inside brackets/parentheses even if they do not exist
 * in the source documents, so hallucinated IDs like [DOC-999] or (SRC-4) are flagged as invalid
 * while ordinary prose parentheses like (see section 2) or (monthly) are ignored.
 */
const STRUCTURED_DOC_ID_PATTERN =
  /^(?:DOC|DOCUMENT|SRC|SOURCE|REF)[-_]?[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/i;

function cleanCitationToken(token: string): string {
  return token
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/^(?:source|doc|document|ref)\s*:\s*/i, '')
    .trim();
}

export function extractCitations(
  rawResponse: string,
  validDocumentIds: ReadonlyArray<string>,
): string[] {
  if (!rawResponse.trim()) {
    return [];
  }

  const validByLower = new Map<string, string>();
  for (const id of validDocumentIds) {
    const trimmed = id.trim();
    if (trimmed) {
      validByLower.set(trimmed.toLowerCase(), trimmed);
    }
  }

  const seenLower = new Set<string>();
  const extracted: string[] = [];

  const recordToken = (rawToken: string) => {
    const cleaned = cleanCitationToken(rawToken);
    if (!cleaned) {
      return;
    }

    const lower = cleaned.toLowerCase();
    const canonicalValid = validByLower.get(lower);

    if (canonicalValid) {
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        extracted.push(canonicalValid);
      }
      return;
    }

    if (STRUCTURED_DOC_ID_PATTERN.test(cleaned)) {
      const normalizedInvalid = cleaned.toUpperCase();
      const invalidLower = normalizedInvalid.toLowerCase();
      if (!seenLower.has(invalidLower)) {
        seenLower.add(invalidLower);
        extracted.push(normalizedInvalid);
      }
    }
  };

  // Scan bracketed citations e.g. [DOC-1], [DOC-1, DOC-2], [DOC-1; DOC-3]
  for (const match of rawResponse.matchAll(/\[([^\]]{1,120})\]/g)) {
    const inner = match[1];
    if (!inner) {
      continue;
    }
    for (const part of inner.split(/[,;]+/)) {
      recordToken(part);
    }
  }

  // Scan parenthetical citations e.g. (DOC-1) or (DOC-1, DOC-2)
  for (const match of rawResponse.matchAll(/\(([^)]{1,120})\)/g)) {
    const inner = match[1];
    if (!inner) {
      continue;
    }
    const parts = inner.split(/[,;]+/).map((p) => cleanCitationToken(p)).filter(Boolean);
    if (parts.length === 0) {
      continue;
    }
    // Only extract from parentheses when every segment looks like a doc ID or valid ID
    const allLookLikeCitations = parts.every(
      (part) => validByLower.has(part.toLowerCase()) || STRUCTURED_DOC_ID_PATTERN.test(part),
    );
    if (allLookLikeCitations) {
      for (const part of parts) {
        recordToken(part);
      }
    }
  }

  return extracted;
}

/**
 * Evaluates citation ID existence and coverage against expected citation IDs.
 * Note: Valid citation IDs confirm only that the referenced document ID exists;
 * they do not prove that the cited document entails or supports the surrounding claim.
 */
export function evaluateCitations(
  rawResponse: string,
  validDocumentIds: ReadonlyArray<string>,
  expectedCitations: ReadonlyArray<string>,
): CitationEvaluationResult {
  const extractedCitations = extractCitations(rawResponse, validDocumentIds);
  const validSet = new Set(validDocumentIds.map((id) => id.trim().toLowerCase()).filter(Boolean));

  const validCitations: string[] = [];
  const invalidCitations: string[] = [];

  for (const citation of extractedCitations) {
    if (validSet.has(citation.toLowerCase())) {
      validCitations.push(citation);
    } else {
      invalidCitations.push(citation);
    }
  }

  const validExtractedLower = new Set(validCitations.map((c) => c.toLowerCase()));
  const dedupedExpected: string[] = [];
  const seenExpected = new Set<string>();
  for (const exp of expectedCitations) {
    const trimmed = exp.trim();
    const lower = trimmed.toLowerCase();
    if (trimmed && !seenExpected.has(lower)) {
      seenExpected.add(lower);
      dedupedExpected.push(trimmed);
    }
  }

  const matchedExpectedCitations: string[] = [];
  const missingExpectedCitations: string[] = [];

  for (const exp of dedupedExpected) {
    if (validExtractedLower.has(exp.toLowerCase())) {
      matchedExpectedCitations.push(exp);
    } else {
      missingExpectedCitations.push(exp);
    }
  }

  const citationValidityRate =
    extractedCitations.length === 0 ? null : validCitations.length / extractedCitations.length;

  const citationCoverageRate =
    dedupedExpected.length === 0 ? null : matchedExpectedCitations.length / dedupedExpected.length;

  return {
    extractedCitations,
    validCitations,
    invalidCitations,
    expectedCitations: dedupedExpected,
    matchedExpectedCitations,
    missingExpectedCitations,
    citationValidityRate,
    citationCoverageRate,
  };
}
