import type { CitationEvaluationResult } from '../types';

/**
 * Matches structured document-ID tokens (e.g. DOC-999, POLICY-99, EXHIBIT-3, SRC-4)
 * and short uppercase-number IDs (e.g. A-9, SEC-12) so hallucinated citations are flagged.
 */
const STRUCTURED_DOC_ID_PATTERN =
  /^(?:(?:DOC|DOCUMENT|SRC|SOURCE|REF|POLICY|EXHIBIT|SPEC|MEMO|NOTE|GUIDE|ANNEX|APPENDIX|APP|FILE|REPORT)[-_]?[A-Z0-9]+(?:[-_][A-Z0-9]+)*|[A-Z]{2,12}[-_]\d+[A-Z0-9_-]*)$/i;

const NUMERIC_BRACKET_CITATION_PATTERN = /^\d{1,3}$/;

const AMBIGUOUS_BRACKET_REF_PATTERN =
  /^(?:section|sec\.?|appendix|app\.?|table|fig\.?|figure|chapter|ch\.?|page|p\.?|source|doc|document|ref|reference)\s+[a-z0-9.-]+$/i;

const LEADING_CITATION_PREP = /^(?:(?:see|per|from)\s+|(?:source|doc|document|ref)\s*:\s*)/i;

function cleanCitationToken(token: string): string {
  return token
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(LEADING_CITATION_PREP, '')
    .trim();
}

function splitCitationGroup(inner: string): string[] {
  return inner
    .split(/\s*(?:[,;]+|\b(?:and|&)\b)\s*/i)
    .map((part) => cleanCitationToken(part))
    .filter(Boolean);
}

export interface CitationExtractionDetails {
  extractedCitations: string[];
  ambiguousReferences: string[];
}

export function extractCitationDetails(
  rawResponse: string,
  validDocumentIds: ReadonlyArray<string>,
): CitationExtractionDetails {
  if (!rawResponse.trim()) {
    return { extractedCitations: [], ambiguousReferences: [] };
  }

  const validByLower = new Map<string, string>();
  for (const id of validDocumentIds) {
    const trimmed = id.trim();
    if (trimmed) {
      validByLower.set(trimmed.toLowerCase(), trimmed);
    }
  }

  const seenLower = new Set<string>();
  const extractedCitations: string[] = [];
  const seenAmbiguous = new Set<string>();
  const ambiguousReferences: string[] = [];

  const recordToken = (rawToken: string, allowNumericInvalid: boolean) => {
    const cleaned = cleanCitationToken(rawToken);
    if (!cleaned) {
      return;
    }

    const lower = cleaned.toLowerCase();
    const canonicalValid = validByLower.get(lower);

    if (canonicalValid) {
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        extractedCitations.push(canonicalValid);
      }
      return;
    }

    if (
      STRUCTURED_DOC_ID_PATTERN.test(cleaned) ||
      (allowNumericInvalid && NUMERIC_BRACKET_CITATION_PATTERN.test(cleaned))
    ) {
      const normalizedInvalid = cleaned.toUpperCase();
      const invalidLower = normalizedInvalid.toLowerCase();
      if (!seenLower.has(invalidLower)) {
        seenLower.add(invalidLower);
        extractedCitations.push(normalizedInvalid);
      }
      return;
    }

    if (allowNumericInvalid && AMBIGUOUS_BRACKET_REF_PATTERN.test(cleaned)) {
      if (!seenAmbiguous.has(lower)) {
        seenAmbiguous.add(lower);
        ambiguousReferences.push(cleaned);
      }
    }
  };

  // Scan bracketed citations: [DOC-1], [DOC-1, DOC-2], [DOC-1 and DOC-2], [POLICY-99], [1]
  for (const match of rawResponse.matchAll(/\[([^\]]{1,120})\]/g)) {
    const inner = match[1];
    if (!inner) {
      continue;
    }
    for (const part of splitCitationGroup(inner)) {
      recordToken(part, true);
    }
  }

  // Scan parenthetical citations: (DOC-1), (see DOC-1), (DOC-1 and DOC-2)
  // Ordinary prose parentheses such as (see annual summary) or (1) are ignored.
  for (const match of rawResponse.matchAll(/\(([^)]{1,120})\)/g)) {
    const inner = match[1];
    if (!inner) {
      continue;
    }
    const parts = splitCitationGroup(inner);
    if (parts.length === 0) {
      continue;
    }
    const allLookLikeCitations = parts.every(
      (part) => validByLower.has(part.toLowerCase()) || STRUCTURED_DOC_ID_PATTERN.test(part),
    );
    if (allLookLikeCitations) {
      for (const part of parts) {
        recordToken(part, false);
      }
    }
  }

  return { extractedCitations, ambiguousReferences };
}

export function extractCitations(
  rawResponse: string,
  validDocumentIds: ReadonlyArray<string>,
): string[] {
  return extractCitationDetails(rawResponse, validDocumentIds).extractedCitations;
}

/**
 * Evaluates citation ID existence, unknown citation detection, and coverage against
 * expected citation IDs. Valid citation IDs confirm only ID existence, not semantic entailment.
 */
export function evaluateCitations(
  rawResponse: string,
  validDocumentIds: ReadonlyArray<string>,
  expectedCitations: ReadonlyArray<string>,
): CitationEvaluationResult {
  const { extractedCitations, ambiguousReferences } = extractCitationDetails(
    rawResponse,
    validDocumentIds,
  );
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
  const expectedLowerSet = new Set(dedupedExpected.map((e) => e.toLowerCase()));

  for (const exp of dedupedExpected) {
    if (validExtractedLower.has(exp.toLowerCase())) {
      matchedExpectedCitations.push(exp);
    } else {
      missingExpectedCitations.push(exp);
    }
  }

  const unexpectedValidCitations =
    dedupedExpected.length > 0
      ? validCitations.filter((c) => !expectedLowerSet.has(c.toLowerCase()))
      : [];

  const citationValidityRate =
    extractedCitations.length === 0 ? null : validCitations.length / extractedCitations.length;

  const citationCoverageRate =
    dedupedExpected.length === 0 ? null : matchedExpectedCitations.length / dedupedExpected.length;

  return {
    extractedCitations,
    validCitations,
    invalidCitations,
    ambiguousReferences,
    unexpectedValidCitations,
    expectedCitations: dedupedExpected,
    matchedExpectedCitations,
    missingExpectedCitations,
    citationValidityRate,
    citationCoverageRate,
  };
}
