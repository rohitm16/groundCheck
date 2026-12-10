import type { AbstentionEvaluationResult, AbstentionOutcome } from '../types';
import { normalizeText } from './normalize';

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
    label: 'document does not contain information',
    regex:
      /\b(?:provided|supplied|given|source)\s+(?:documents?|sources?|context|text)\s+(?:do|does)\s+not\s+(?:contain|include|provide|mention|specify|state|disclose|cover|have)\b/,
  },
  {
    label: 'cannot determine from documents',
    regex:
      /\b(?:cannot|can't|unable to|impossible to)\s+(?:determine|answer|verify|confirm|conclude|tell|say)\b/,
  },
  {
    label: 'no information provided',
    regex:
      /\b(?:there is|there are)\s+no\s+(?:information|details|data|mention|indication|figures?|numbers?|salary|bands?|records?)\b/,
  },
  {
    label: 'does not specify',
    regex: /\b(?:documents?|sources?|context|text)\s+(?:do|does)\s+not\s+specify\b/,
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

export function evaluateAbstention(
  rawResponse: string,
  expectedAbstention: boolean,
): AbstentionEvaluationResult {
  const { detected, matchedIndicators } = detectAbstention(rawResponse);
  const hasContent = normalizeText(rawResponse).length > 0;

  let outcome: AbstentionOutcome;
  let passed: boolean;

  if (!hasContent) {
    outcome = expectedAbstention ? 'missed_abstention' : 'over_refusal';
    passed = false;
  } else if (expectedAbstention && detected) {
    outcome = 'correct_abstention';
    passed = true;
  } else if (expectedAbstention && !detected) {
    outcome = 'missed_abstention';
    passed = false;
  } else if (!expectedAbstention && !detected) {
    outcome = 'correct_answer';
    passed = true;
  } else {
    outcome = 'over_refusal';
    passed = false;
  }

  return {
    expectedAbstention,
    detectedAbstention: detected,
    matchedIndicators,
    outcome,
    passed,
  };
}
