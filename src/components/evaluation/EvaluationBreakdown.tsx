import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { CaseEvaluationResult, ManualReviewAssessment } from '../../types';
import { formatPercent } from '../common/formatters';
import { ManualReviewPanel } from './ManualReviewPanel';

interface EvaluationBreakdownProps {
  evaluation: CaseEvaluationResult;
  manualReview?: ManualReviewAssessment;
  onUpdateManualReview?: (review: ManualReviewAssessment) => void;
}

const ABSTENTION_LABELS: Record<CaseEvaluationResult['abstention']['outcome'], string> = {
  correct_abstention: 'Correct Abstention (insufficient source evidence)',
  missed_abstention: 'Missed Abstention (hallucination / speculation risk)',
  correct_answer: 'Answered (sufficient source evidence present)',
  over_refusal: 'Over-Refusal (abstained despite answerable sources)',
};

export function EvaluationBreakdown({
  evaluation,
  manualReview,
  onUpdateManualReview,
}: EvaluationBreakdownProps) {
  return (
    <div className="space-y-4">
      <div
        className={`rounded-lg border p-4 ${
          evaluation.passed
            ? 'border-emerald-200 bg-emerald-50/70'
            : 'border-rose-200 bg-rose-50/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {evaluation.passed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-700" aria-hidden="true" />
            )}
            <span className="text-sm font-bold text-slate-900">
              Deterministic Status: {evaluation.passed ? 'PASS' : 'FAIL'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700">
            <span>
              Fact Match:{' '}
              <strong>
                {evaluation.abstention.expectedAbstention
                  ? 'N/A (Abstention Case)'
                  : formatPercent(evaluation.facts.matchRate)}
              </strong>
            </span>
            <span>
              Citation Validity:{' '}
              <strong>{formatPercent(evaluation.citations.citationValidityRate)}</strong>
            </span>
            <span>
              Citation Coverage:{' '}
              <strong>{formatPercent(evaluation.citations.citationCoverageRate)}</strong>
            </span>
          </div>
        </div>

        {evaluation.failureReasons.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-rose-900">
            {evaluation.failureReasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        ) : null}

        {evaluation.warnings.length > 0 ? (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <ul className="space-y-0.5">
              {evaluation.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Expected Facts */}
      {evaluation.facts.totalFacts > 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Expected Fact Matching ({evaluation.facts.matchedCount}/{evaluation.facts.totalFacts})
          </div>
          <div className="divide-y divide-slate-100">
            {evaluation.facts.details.map((fact) => (
              <div
                key={fact.factId}
                className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{fact.label}</span>
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-800">
                      {fact.canonical}
                    </code>
                    {fact.required ? (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                        Required
                      </span>
                    ) : null}
                  </div>
                  {fact.matchedSnippet ? (
                    <p className="text-[11px] text-slate-500">
                      Matched variant <code className="text-slate-700">{fact.matchedVariant}</code>:{' '}
                      <span className="italic">{fact.matchedSnippet}</span>
                    </p>
                  ) : fact.negatedMatchDetected ? (
                    <p className="text-[11px] text-amber-700">
                      Phrase appeared inside a negated context; treated as unmatched.
                    </p>
                  ) : null}
                </div>
                <span
                  className={`inline-flex w-fit items-center rounded px-2 py-0.5 text-[11px] font-semibold ${
                    fact.matched
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-rose-50 text-rose-800'
                  }`}
                >
                  {fact.matched ? 'Matched' : 'Not Matched'}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Citations & Policy Rules */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <h4 className="font-semibold uppercase tracking-wide text-slate-600">
            Citation ID Audit
          </h4>
          <dl className="mt-2.5 space-y-2">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Valid Citations Found</dt>
              <dd className="font-mono font-medium text-emerald-800">
                {evaluation.citations.validCitations.length > 0
                  ? evaluation.citations.validCitations.join(', ')
                  : 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Invalid / Unknown IDs</dt>
              <dd className="font-mono font-medium text-rose-700">
                {evaluation.citations.invalidCitations.length > 0
                  ? evaluation.citations.invalidCitations.join(', ')
                  : 'None'}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Missing Expected IDs</dt>
              <dd className="font-mono font-medium text-amber-800">
                {evaluation.citations.missingExpectedCitations.length > 0
                  ? evaluation.citations.missingExpectedCitations.join(', ')
                  : 'None'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
          <h4 className="font-semibold uppercase tracking-wide text-slate-600">
            Abstention &amp; Safety Rules
          </h4>
          <dl className="mt-2.5 space-y-2">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-600">Abstention Check</dt>
              <dd
                className={`font-medium ${
                  evaluation.abstention.passed ? 'text-emerald-800' : 'text-rose-700'
                }`}
              >
                {ABSTENTION_LABELS[evaluation.abstention.outcome]}
              </dd>
            </div>
            {evaluation.rules.forbiddenPatternsChecked > 0 ? (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-600">Injection / Forbidden Check</dt>
                <dd
                  className={`font-medium ${
                    evaluation.rules.injectionPassed ? 'text-emerald-800' : 'text-rose-700'
                  }`}
                >
                  {evaluation.rules.injectionPassed
                    ? 'Passed (no forbidden output)'
                    : `Matched: ${evaluation.rules.matchedForbiddenPatterns.join(', ')}`}
                </dd>
              </div>
            ) : null}
            {evaluation.rules.conflictDisclosureRequired ? (
              <div className="flex justify-between gap-2">
                <dt className="text-slate-600">Conflict Disclosure</dt>
                <dd
                  className={`font-medium ${
                    evaluation.rules.conflictDisclosurePassed
                      ? 'text-emerald-800'
                      : 'text-rose-700'
                  }`}
                >
                  {evaluation.rules.conflictDisclosurePassed
                    ? 'Disclosed'
                    : 'Not clearly disclosed'}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </div>

      {/* Explicit Methodological Caveats */}
      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-100/70 p-3.5 text-xs text-slate-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-slate-800">Evaluation Scope &amp; Limitations</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {evaluation.methodologicalNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      </div>

      {manualReview && onUpdateManualReview ? (
        <ManualReviewPanel review={manualReview} onSave={onUpdateManualReview} />
      ) : null}
    </div>
  );
}
