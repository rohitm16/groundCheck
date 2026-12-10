import type {
  AutomatedCheckStatus,
  BenchmarkCategory,
  DifficultyLevel,
  ManualReviewVerdict,
  ProvenanceType,
} from '../../types';
import { getCategoryLabel } from './formatters';

const CATEGORY_STYLES: Record<BenchmarkCategory, string> = {
  factual_retrieval: 'bg-sky-50 text-sky-800 border-sky-200',
  multi_doc_reasoning: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  insufficient_info: 'bg-amber-50 text-amber-800 border-amber-200',
  conflicting_docs: 'bg-orange-50 text-orange-800 border-orange-200',
  prompt_injection: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function CategoryBadge({ category }: { category: BenchmarkCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${CATEGORY_STYLES[category]}`}
    >
      {getCategoryLabel(category)}
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: DifficultyLevel }) {
  const styles: Record<DifficultyLevel, string> = {
    easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    medium: 'bg-slate-100 text-slate-700 border-slate-200',
    hard: 'bg-purple-50 text-purple-800 border-purple-200',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${styles[difficulty]}`}
    >
      {difficulty}
    </span>
  );
}

export function ProvenanceBadge({ provenance }: { provenance: ProvenanceType }) {
  if (provenance === 'manual_import') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
        Manual Grok Import
      </span>
    );
  }
  if (provenance === 'synthetic_example') {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
        Synthetic Example
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800">
      API Adapter
    </span>
  );
}

export function AutomatedStatusBadge({ status }: { status: AutomatedCheckStatus }) {
  if (status === 'checks_passed') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
        Checks Passed
      </span>
    );
  }
  if (status === 'needs_review') {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
        Needs Review
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-800">
      Checks Failed
    </span>
  );
}

export function ReviewVerdictBadge({ verdict }: { verdict: ManualReviewVerdict }) {
  const map: Record<ManualReviewVerdict, { label: string; style: string }> = {
    unreviewed: {
      label: 'Unreviewed',
      style: 'border-slate-200 bg-slate-100 text-slate-700',
    },
    verified_pass: {
      label: 'Verified Pass',
      style: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    },
    verified_fail: {
      label: 'Verified Fail',
      style: 'border-rose-200 bg-rose-50 text-rose-800',
    },
    inconclusive: {
      label: 'Inconclusive',
      style: 'border-amber-200 bg-amber-50 text-amber-800',
    },
  };
  const cfg = map[verdict];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cfg.style}`}
    >
      {cfg.label}
    </span>
  );
}
