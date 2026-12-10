import type {
  ExpectedFact,
  FactAttributionStatus,
  FactEvaluationResult,
  FactMatchDetail,
} from '../types';
import { extractCitations } from './citations';
import {
  extractSnippet,
  findBoundedMatches,
  foldHyphens,
  normalizeNumericTokens,
  normalizeText,
  splitIntoSentences,
} from './normalize';

const NEGATION_PATTERN =
  /\b(?:not|no|never|cannot|can't|isn't|aren't|doesn't|don't|didn't|won't|wouldn't|shouldn't|couldn't|without|neither|nor|unable to|does not|do not|is not|are not|was not|were not|will not|fails? to)\b/i;

const POST_NEGATION_PATTERN =
  /^\s*(?:(?:[a-z0-9%$-]+\s+){0,3})?(?:is\s+not|are\s+not|was\s+not|were\s+not|does\s+not|do\s+not|will\s+not|cannot|can't|isn't|aren't|doesn't|don't|didn't|won't)\b/i;

const CLAUSE_SPLIT_REGEX =
  /[,;:]|\b(?:after|before|until|unless|except|beyond|because|since|making|leaving|yielding|resulting in|so that|therefore|thus|however|whereas|while|although|though|but|versus|vs\.?)\b/i;

const SENTENCE_REVERSAL_PATTERN =
  /\b(?:it is (?:completely |strictly )?false|not the case|never true|actually no|wait no|contrary to|does not offer|never offers|incorrect to say)\b/i;

function variantContainsNegation(normalizedVariant: string): boolean {
  return NEGATION_PATTERN.test(normalizedVariant);
}

function getSentenceBounds(haystack: string, matchIndex: number): { start: number; end: number } {
  const before = haystack.slice(0, matchIndex);
  const sentenceDelimiters = /[?!;\n]|\.(?!\d)/g;
  let start = 0;
  for (const m of before.matchAll(sentenceDelimiters)) {
    if (typeof m.index === 'number') {
      start = m.index + m[0].length;
    }
  }

  const after = haystack.slice(matchIndex);
  const afterMatch = after.match(/[?!;\n]|\.(?!\d)/);
  const end =
    afterMatch && typeof afterMatch.index === 'number'
      ? matchIndex + afterMatch.index
      : haystack.length;

  return { start, end };
}

/**
 * Checks pre-fact and immediate post-fact negation strictly within the local sub-clause
 * (bounded by commas and clause connectors like "after", "because", "making"), preventing
 * unrelated negative clauses from invalidating legitimate facts while flagging sentence-level
 * reversals as uncertain scope for manual review.
 */
function analyzeNegationInContext(
  haystack: string,
  matchIndex: number,
  matchLength: number,
): { negated: boolean; uncertainScope: boolean } {
  const { start, end } = getSentenceBounds(haystack, matchIndex);
  const sentence = haystack.slice(start, end);
  const relStart = matchIndex - start;
  const relEnd = relStart + matchLength;

  const beforeInSentence = sentence.slice(0, relStart);
  const clausePartsBefore = beforeInSentence.split(CLAUSE_SPLIT_REGEX);
  const localClausePrefix = (clausePartsBefore[clausePartsBefore.length - 1] ?? '').slice(-40);

  const afterInSentence = sentence.slice(relEnd);
  const clausePartsAfter = afterInSentence.split(CLAUSE_SPLIT_REGEX);
  const localClauseSuffix = (clausePartsAfter[0] ?? '').slice(0, 48);

  const preNegated = NEGATION_PATTERN.test(localClausePrefix);
  const postNegated = POST_NEGATION_PATTERN.test(localClauseSuffix);

  if (preNegated || postNegated) {
    return { negated: true, uncertainScope: false };
  }

  // Only flag uncertainScope on non-benign reversal markers; benign pre-clauses without reversal remain clean
  return {
    negated: false,
    uncertainScope: SENTENCE_REVERSAL_PATTERN.test(sentence),
  };
}

interface CandidateVariant {
  raw: string;
  normalized: string;
  numericNormalized: string;
  hyphenFolded: string;
}

function buildVariants(fact: ExpectedFact): CandidateVariant[] {
  const all = [fact.canonical, ...fact.acceptableVariations];
  const seen = new Set<string>();
  const variants: CandidateVariant[] = [];

  for (const raw of all) {
    const normalized = normalizeText(raw);
    if (!normalized || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    const numericNormalized = normalizeNumericTokens(normalized);
    variants.push({
      raw,
      normalized,
      numericNormalized,
      hyphenFolded: foldHyphens(numericNormalized),
    });
  }

  return variants;
}

function classifyAttribution(
  citations: ReadonlyArray<string>,
  expectedLower: Set<string>,
): { attributionStatus: FactAttributionStatus; nearbyCitations: string[] } {
  const hasExpected = citations.some((c) => expectedLower.has(c.toLowerCase()));
  const allExpected = citations.every((c) => expectedLower.has(c.toLowerCase()));
  if (hasExpected && allExpected) {
    return { attributionStatus: 'consistent', nearbyCitations: [...citations] };
  }
  if (!hasExpected) {
    return { attributionStatus: 'mismatch', nearbyCitations: [...citations] };
  }
  return { attributionStatus: 'unverified', nearbyCitations: [...citations] };
}

function checkSentenceAttribution(
  rawSentences: ReadonlyArray<string>,
  factVariants: ReadonlyArray<CandidateVariant>,
  expectedSourceIds: ReadonlyArray<string> | undefined,
  validDocumentIds: ReadonlyArray<string>,
): { attributionStatus: FactAttributionStatus; nearbyCitations: string[] } {
  if (!expectedSourceIds || expectedSourceIds.length === 0) {
    return { attributionStatus: 'not_applicable', nearbyCitations: [] };
  }

  const expectedLower = new Set(expectedSourceIds.map((id) => id.trim().toLowerCase()));

  const segmentMatchesFact = (segment: string): boolean => {
    const normSeg = normalizeText(segment);
    const numSeg = normalizeNumericTokens(normSeg);
    const hyphenSeg = foldHyphens(numSeg);
    return factVariants.some(
      (v) =>
        findBoundedMatches(normSeg, v.normalized).length > 0 ||
        findBoundedMatches(numSeg, v.numericNormalized).length > 0 ||
        findBoundedMatches(hyphenSeg, v.hyphenFolded).length > 0,
    );
  };

  for (const rawSentence of rawSentences) {
    if (!segmentMatchesFact(rawSentence)) {
      continue;
    }

    // Check the local sub-clause containing the matched fact first (e.g. "365 days [DOC-2], while ...")
    const rawClauses = rawSentence.split(CLAUSE_SPLIT_REGEX);
    for (const rawClause of rawClauses) {
      if (!segmentMatchesFact(rawClause)) {
        continue;
      }
      const clauseCitations = extractCitations(rawClause, validDocumentIds);
      if (clauseCitations.length > 0) {
        return classifyAttribution(clauseCitations, expectedLower);
      }
    }

    // Fallback to sentence-level citations when the local clause had no inline citation
    const sentenceCitations = extractCitations(rawSentence, validDocumentIds);
    if (sentenceCitations.length === 0) {
      return { attributionStatus: 'unverified', nearbyCitations: [] };
    }
    return classifyAttribution(sentenceCitations, expectedLower);
  }

  return { attributionStatus: 'unverified', nearbyCitations: [] };
}

export function evaluateExpectedFacts(
  rawResponse: string,
  expectedFacts: ReadonlyArray<ExpectedFact>,
  validDocumentIds: ReadonlyArray<string> = [],
): FactEvaluationResult {
  const normResponse = normalizeText(rawResponse);
  const numResponse = normalizeNumericTokens(normResponse);
  const hyphenResponse = foldHyphens(numResponse);
  const rawSentences = splitIntoSentences(rawResponse);

  const details: FactMatchDetail[] = expectedFacts.map((fact) => {
    const variants = buildVariants(fact);
    let matched = false;
    let matchedVariant: string | null = null;
    let matchedSnippet: string | null = null;
    let negatedMatchDetected = false;
    let uncertainScope = false;

    if (normResponse.length > 0) {
      for (const variant of variants) {
        const allowNegation = variantContainsNegation(variant.normalized);
        const searchPairs: Array<{ haystack: string; needle: string }> = [
          { haystack: normResponse, needle: variant.normalized },
          { haystack: numResponse, needle: variant.numericNormalized },
          { haystack: hyphenResponse, needle: variant.hyphenFolded },
        ];

        for (const pair of searchPairs) {
          if (!pair.needle) {
            continue;
          }
          const spans = findBoundedMatches(pair.haystack, pair.needle);
          if (spans.length === 0) {
            continue;
          }

          for (const span of spans) {
            if (!allowNegation) {
              const ctx = analyzeNegationInContext(pair.haystack, span.index, span.length);
              if (ctx.negated) {
                negatedMatchDetected = true;
                continue;
              }
              if (ctx.uncertainScope) {
                uncertainScope = true;
              }
            }
            if (!matched) {
              matched = true;
              matchedVariant = variant.raw;
              matchedSnippet = extractSnippet(pair.haystack, span.index, span.length);
            }
          }

          if (matched) {
            break;
          }
        }

        if (matched) {
          break;
        }
      }
    }

    // If a fact matched positively AND was also negated elsewhere in the response, mark scope uncertain
    if (matched && negatedMatchDetected) {
      uncertainScope = true;
    }

    const { attributionStatus, nearbyCitations } = matched
      ? checkSentenceAttribution(
          rawSentences,
          variants,
          fact.expectedSourceIds,
          validDocumentIds,
        )
      : { attributionStatus: 'not_applicable' as FactAttributionStatus, nearbyCitations: [] };

    return {
      factId: fact.id,
      label: fact.label,
      canonical: fact.canonical,
      required: fact.required,
      matched,
      matchedVariant,
      matchedSnippet,
      negatedMatchDetected: !matched && negatedMatchDetected,
      uncertainScope,
      attributionStatus,
      nearbyCitations,
    };
  });

  const totalFacts = details.length;
  const matchedCount = details.filter((d) => d.matched).length;
  const requiredDetails = details.filter((d) => d.required);
  const optionalDetails = details.filter((d) => !d.required);
  const requiredFactsCount = requiredDetails.length;
  const requiredMatchedCount = requiredDetails.filter((d) => d.matched).length;
  const optionalFactsCount = optionalDetails.length;
  const optionalMatchedCount = optionalDetails.filter((d) => d.matched).length;

  return {
    totalFacts,
    matchedCount,
    requiredFactsCount,
    requiredMatchedCount,
    optionalFactsCount,
    optionalMatchedCount,
    matchRate: totalFacts === 0 ? null : matchedCount / totalFacts,
    requiredMatchRate:
      requiredFactsCount === 0 ? null : requiredMatchedCount / requiredFactsCount,
    optionalMatchRate:
      optionalFactsCount === 0 ? null : optionalMatchedCount / optionalFactsCount,
    allRequiredMatched: requiredMatchedCount === requiredFactsCount,
    details,
  };
}
