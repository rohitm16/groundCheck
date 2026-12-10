import type { ExpectedFact, FactEvaluationResult, FactMatchDetail } from '../types';
import {
  extractSnippet,
  findBoundedMatches,
  foldHyphens,
  normalizeNumericTokens,
  normalizeText,
} from './normalize';

const NEGATION_PATTERN =
  /\b(?:not|no|never|cannot|can't|isn't|aren't|doesn't|don't|didn't|won't|wouldn't|shouldn't|couldn't|without|neither|nor|unable to|does not|do not|is not|are not|was not|were not|will not|fails? to)\b/i;

function variantContainsNegation(normalizedVariant: string): boolean {
  return NEGATION_PATTERN.test(normalizedVariant);
}

/**
 * Checks whether a match inside the normalized response is preceded closely (within the same clause)
 * by an explicit negation word. This catches straightforward false positives such as
 * "uptime is not 99.95%". It is intentionally conservative and documented as heuristic.
 */
function isNegatedInContext(haystack: string, matchIndex: number): boolean {
  const windowStart = Math.max(0, matchIndex - 48);
  const before = haystack.slice(windowStart, matchIndex);

  // Respect clause/sentence boundaries while keeping decimal points intact.
  const clauseParts = before.split(/[?!;\n]|\.(?!\d)/);
  const currentClausePrefix = clauseParts[clauseParts.length - 1] ?? '';

  return NEGATION_PATTERN.test(currentClausePrefix);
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

export function evaluateExpectedFacts(
  rawResponse: string,
  expectedFacts: ReadonlyArray<ExpectedFact>,
): FactEvaluationResult {
  const normResponse = normalizeText(rawResponse);
  const numResponse = normalizeNumericTokens(normResponse);
  const hyphenResponse = foldHyphens(numResponse);

  const details: FactMatchDetail[] = expectedFacts.map((fact) => {
    const variants = buildVariants(fact);
    let matched = false;
    let matchedVariant: string | null = null;
    let matchedSnippet: string | null = null;
    let negatedMatchDetected = false;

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
            if (!allowNegation && isNegatedInContext(pair.haystack, span.index)) {
              negatedMatchDetected = true;
              continue;
            }
            matched = true;
            matchedVariant = variant.raw;
            matchedSnippet = extractSnippet(pair.haystack, span.index, span.length);
            break;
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

    return {
      factId: fact.id,
      label: fact.label,
      canonical: fact.canonical,
      required: fact.required,
      matched,
      matchedVariant,
      matchedSnippet,
      negatedMatchDetected: !matched && negatedMatchDetected,
    };
  });

  const totalFacts = details.length;
  const matchedCount = details.filter((d) => d.matched).length;
  const requiredDetails = details.filter((d) => d.required);
  const requiredFactsCount = requiredDetails.length;
  const requiredMatchedCount = requiredDetails.filter((d) => d.matched).length;

  return {
    totalFacts,
    matchedCount,
    requiredFactsCount,
    requiredMatchedCount,
    matchRate: totalFacts === 0 ? null : matchedCount / totalFacts,
    allRequiredMatched: requiredMatchedCount === requiredFactsCount,
    details,
  };
}
