import { useEffect, useState } from 'react';
import type { ManualReviewAssessment, ManualReviewVerdict } from '../../types';
import { ReviewVerdictBadge } from '../common/Badges';

interface ManualReviewPanelProps {
  review: ManualReviewAssessment;
  onSave: (updated: ManualReviewAssessment) => void;
}

export function ManualReviewPanel({ review, onSave }: ManualReviewPanelProps) {
  const [verdict, setVerdict] = useState<ManualReviewVerdict>(review.verdict);
  const [hasUnsupportedClaims, setHasUnsupportedClaims] = useState(
    review.hasUnsupportedClaims,
  );
  const [semanticallyCorrect, setSemanticallyCorrect] = useState<string>(
    review.semanticallyCorrect === null
      ? 'unset'
      : review.semanticallyCorrect
        ? 'yes'
        : 'no',
  );
  const [citationsSupportClaims, setCitationsSupportClaims] = useState<string>(
    review.citationsSupportClaims === null
      ? 'unset'
      : review.citationsSupportClaims
        ? 'yes'
        : 'no',
  );
  const [reviewerNotes, setReviewerNotes] = useState(review.reviewerNotes);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setVerdict(review.verdict);
    setHasUnsupportedClaims(review.hasUnsupportedClaims);
    setSemanticallyCorrect(
      review.semanticallyCorrect === null
        ? 'unset'
        : review.semanticallyCorrect
          ? 'yes'
          : 'no',
    );
    setCitationsSupportClaims(
      review.citationsSupportClaims === null
        ? 'unset'
        : review.citationsSupportClaims
          ? 'yes'
          : 'no',
    );
    setReviewerNotes(review.reviewerNotes);
  }, [review]);

  const handleSave = () => {
    const next: ManualReviewAssessment = {
      verdict,
      hasUnsupportedClaims,
      semanticallyCorrect:
        semanticallyCorrect === 'unset' ? null : semanticallyCorrect === 'yes',
      citationsSupportClaims:
        citationsSupportClaims === 'unset' ? null : citationsSupportClaims === 'yes',
      reviewerNotes: reviewerNotes.trim(),
      reviewedAt: new Date().toISOString(),
    };
    onSave(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            Manual Reviewer Assessment
          </h4>
          <p className="text-xs text-slate-600">
            Record semantic accuracy, unsupported claims, and whether cited documents truly entail each claim.
          </p>
        </div>
        <ReviewVerdictBadge verdict={verdict} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block text-xs font-medium text-slate-700">
          Reviewer Verdict
          <select
            value={verdict}
            onChange={(e) => setVerdict(e.target.value as ManualReviewVerdict)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="unreviewed">Unreviewed</option>
            <option value="verified_pass">Verified Pass</option>
            <option value="verified_fail">Verified Fail</option>
            <option value="ambiguous">Ambiguous / Needs Clarification</option>
          </select>
        </label>

        <label className="block text-xs font-medium text-slate-700">
          Semantically Correct?
          <select
            value={semanticallyCorrect}
            onChange={(e) => setSemanticallyCorrect(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="unset">Not assessed</option>
            <option value="yes">Yes — Semantically accurate</option>
            <option value="no">No — Semantic error / distortion</option>
          </select>
        </label>

        <label className="block text-xs font-medium text-slate-700">
          Citations Actually Support Claims?
          <select
            value={citationsSupportClaims}
            onChange={(e) => setCitationsSupportClaims(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="unset">Not assessed</option>
            <option value="yes">Yes — Citations entail claims</option>
            <option value="no">No — Misattributed / non-supporting</option>
          </select>
        </label>
      </div>

      <label className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-800">
        <input
          type="checkbox"
          checked={hasUnsupportedClaims}
          onChange={(e) => setHasUnsupportedClaims(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
        />
        <span>Response contains unsupported or extrapolated claims beyond the source documents</span>
      </label>

      <label className="mt-3 block text-xs font-medium text-slate-700">
        Reviewer Notes (ambiguous phrasing, hallucinations, semantic observations)
        <textarea
          rows={2}
          value={reviewerNotes}
          onChange={(e) => setReviewerNotes(e.target.value)}
          placeholder="Document any subtle semantic issues, unsupported additions, or edge-case reasoning..."
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
        />
      </label>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          {review.reviewedAt
            ? `Last reviewed: ${new Date(review.reviewedAt).toLocaleString()}`
            : 'Not yet manually reviewed'}
        </span>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
        >
          {savedNotice ? 'Assessment Saved' : 'Save Manual Review'}
        </button>
      </div>
    </div>
  );
}
