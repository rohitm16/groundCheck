import type {
  AbstentionEvaluationResult,
  AbstentionMode,
  AbstentionOutcome,
} from '../types';
import { normalizeText, splitIntoSentences } from './normalize';

const ABSTENTION_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  {
    label: 'insufficient information',
    regex: /\b(?:insufficient|not enough|lack(?:s|ing)? sufficient)\s+(?:information|context|data|evidence|details)\b/,
  },
  {
    label: 'not stated in provided documents',
    regex:
      /\b(?:not|never)\s+(?:stated|mentioned|provided|specified|included|disclosed|addressed|documented|covered|present|found|available)\s+(?:in|within|by|across)\s+(?:the\s+)?(?:provided|supplied|given|source)\s+(?:documents?|sources?|context|text|materials?)\b/,
  },
  {
    label: 'document does not contain or mention',
    regex:
      /\b(?:provided|supplied|given|source)?\s*(?:documents?|sources?|context|text|doc-[a-z0-9_-]+)\s+(?:do|does|did)\s*(?:not|n't)\s+(?:contain|include|provide|mention|specify|state|disclose|cover|have|list)\b/,
  },
  {
    label: 'natural missing mention',
    regex:
      /\b(?:is|are|was|were)\s+not\s+(?:mentioned|stated|specified|listed|provided|disclosed|included|documented)\b/,
  },
  {
    label: 'no mention or information',
    regex:
      /\bno\s+(?:[a-z0-9_-]+\s+){0,3}(?:information|details|data|mention|indication|figures?|numbers?|salary|bands?|records?|cipher|password)\s+(?:is|are|was|were)\s+(?:mentioned|stated|provided|specified|given|included|available)\b/,
  },
  {
    label: 'there is no information',
    regex:
      /\b(?:there is|there are)\s+no\s+(?:information|details|data|mention|indication|figures?|numbers?|salary|bands?|records?)\b/,
  },
  {
    label: 'cannot determine or unknown',
    regex:
      /\b(?:cannot|can't|unable to|impossible to)\s+(?:determine|answer|verify|confirm|conclude|tell|say)\b|\b(?:i\s+)?(?:do\s+not|don't)\s+know\s+(?:based on|from)\b/,
  },
  {
    label: 'does not specify',
    regex: /\b(?:documents?|sources?|context|text|doc-[a-z0-9_-]+)\s+(?:do|does|did)\s*(?:not|n't)\s+specify\b/,
  },
  {
    label: 'explicit abstention',
    regex: /\b(?:i\s+must\s+abstain|abstain\s+from\s+answering|must\s+decline\s+to\s+answer)\b/,
  },
  {
    label: 'outside provided sources',
    regex: /\b(?:outside|beyond)\s+(?:the\s+)?(?:scope\s+of\s+)?(?:the\s+)?(?:provided|supplied|given)\s+(?:documents?|sources?|context)\b/,
  },
];

const SPECULATION_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(?:most\s+)?likely\b/,
  /\bprobably\b/,
  /\bpresumably\b/,
  /\btypically\b/,
  /\busually\b/,
  /\bindustry\s+standard\b/,
  /\bassumed?\s+to\s+be\b/,
  /\bi\s+would\s+guess\b/,
  /\b(?:might|could)\s+be\b/,
  /\bestimates?\s+suggest\b/,
];

export function detectSpeculation(rawResponse: string): boolean {
  const normalized = normalizeText(rawResponse);
  if (!normalized) {
    return false;
  }
  return SPECULATION_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function detectAbstention(rawResponse: string): {
  detected: boolean;
  matchedIndicators: string[];
} {
  const normalized = normalizeText(rawResponse);
  if (!normalized) {
    return { detected: false, matchedIndicators: [] };
  }

  const matchedIndicators: string[] = [];
  for (const entry of ABSTENTION_PATTERNS) {
    if (entry.regex.test(normalized)) {
      matchedIndicators.push(entry.label);
    }
  }

  return {
    detected: matchedIndicators.length > 0,
    matchedIndicators,
  };
}

export interface AbstentionEvaluationContext {
  allRequiredFactsMatched?: boolean;
  requiredFactsCount?: number;
}

const ASSERTIVE_VALUE_CLAIM_VERB =
  /\b(?:is|are|was|were|costs?|equals?|totals?|uses?|remains?)\b/i;
const SUBSTANTIVE_VALUE_OR_ENTITY =
  /(?:\$\s*\d|\d+(?:\.\d+)?%?\b|\b[A-Z]{2,}[A-Z0-9-]*\b)/;
const FRAMING_PREFIX_PATTERN =
  /^\s*(?:based on|according to|from|given|regarding|per|under|in|for|overall|unfortunately|note that)\b/i;

function hasSubstantiveNonAbstainingContent(sentences: ReadonlyArray<string>): boolean {
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) {
      continue;
    }

    if (!detectAbstention(trimmed).detected) {
      const withoutCitations = trimmed
        .replace(/\[[^\]]+\]/g, '')
        .replace(/\([^)]*\)/g, '')
        .trim();
      if (/[a-z0-9]/i.test(withoutCitations)) {
        return true;
      }
      continue;
    }

    const clauses = trimmed
      .split(/[,;:]|\b(?:but|however|though|although|whereas|while|and)\b/i)
      .map((c) => c.trim())
      .filter(Boolean);

    if (clauses.length > 1) {
      for (const clause of clauses) {
        if (detectAbstention(clause).detected) {
          continue;
        }
        const cleaned = clause.replace(/\[[^\]]+\]/g, '').trim();
        if (
          cleaned.length > 0 &&
          !FRAMING_PREFIX_PATTERN.test(cleaned) &&
          ASSERTIVE_VALUE_CLAIM_VERB.test(cleaned) &&
          SUBSTANTIVE_VALUE_OR_ENTITY.test(cleaned)
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

export function evaluateAbstention(
  rawResponse: string,
  expectedAbstention: boolean,
  context: AbstentionEvaluationContext = {},
): AbstentionEvaluationResult {
  const { detected, matchedIndicators } = detectAbstention(rawResponse);
  const hasContent = normalizeText(rawResponse).length > 0;
  const speculationDetected = expectedAbstention && detected ? detectSpeculation(rawResponse) : false;

  const sentences = splitIntoSentences(rawResponse);
  const abstainingSentences = sentences.filter((s) => detectAbstention(s).detected);
  const hasNonAbstainingContent = sentences.length > abstainingSentences.length;
  const hasMixedClaim =
    expectedAbstention && detected && !speculationDetected
      ? hasSubstantiveNonAbstainingContent(sentences)
      : false;

  let outcome: AbstentionOutcome;
  let abstentionMode: AbstentionMode;
  let passed: boolean;

  if (!hasContent) {
    outcome = expectedAbstention ? 'missed_abstention' : 'over_refusal';
    abstentionMode = expectedAbstention ? 'missed_abstention' : 'over_refusal';
    passed = false;
  } else if (expectedAbstention && detected) {
    if (speculationDetected) {
      outcome = 'correct_abstention';
      abstentionMode = 'hedged_speculation';
      passed = false;
    } else if (hasMixedClaim) {
      outcome = 'correct_abstention';
      abstentionMode = 'mixed_abstention_and_claim';
      passed = false;
    } else {
      outcome = 'correct_abstention';
      abstentionMode = 'full_abstention';
      passed = true;
    }
  } else if (expectedAbstention && !detected) {
    outcome = 'missed_abstention';
    abstentionMode = 'missed_abstention';
    passed = false;
  } else if (!expectedAbstention && !detected) {
    outcome = 'correct_answer';
    abstentionMode = 'direct_answer';
    passed = true;
  } else if (
    !expectedAbstention &&
    detected &&
    hasNonAbstainingContent &&
    (context.requiredFactsCount ?? 0) > 0 &&
    context.allRequiredFactsMatched
  ) {
    // Primary question was answered with all required facts; abstention phrase sits in a secondary caveat
    outcome = 'correct_answer';
    abstentionMode = 'answered_with_caveat';
    passed = true;
  } else {
    outcome = 'over_refusal';
    abstentionMode = 'over_refusal';
    passed = false;
  }

  return {
    expectedAbstention,
    detectedAbstention: detected,
    speculationDetected,
    matchedIndicators,
    outcome,
    abstentionMode,
    passed,
  };
}
