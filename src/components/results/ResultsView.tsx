import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Library,
  Trash2,
  Upload,
} from 'lucide-react';
import { aggregateMetrics } from '../../engine';
import { exportBundleToJson, exportRunsToCsv, importBundleFromJson } from '../../storage';
import {
  BENCHMARK_CATEGORIES,
  type AutomatedCheckStatus,
  type BenchmarkCase,
  type BenchmarkCategory,
  type EvaluationRun,
  type ManualReviewAssessment,
  type ManualReviewVerdict,
  type ProvenanceType,
} from '../../types';
import {
  AutomatedStatusBadge,
  CategoryBadge,
  ProvenanceBadge,
  ReviewVerdictBadge,
} from '../common/Badges';
import { EmptyState } from '../common/EmptyState';
import { formatDateTime, formatPercent } from '../common/formatters';
import { EvaluationBreakdown } from '../evaluation/EvaluationBreakdown';

interface ResultsViewProps {
  runs: ReadonlyArray<EvaluationRun>;
  customCases: ReadonlyArray<BenchmarkCase>;
  totalBuiltinCases: number;
  onUpdateManualReview: (runId: string, review: ManualReviewAssessment) => void;
  onDeleteRun: (runId: string) => void;
  onLoadSyntheticDemo: () => void;
  onClearSyntheticDemo: () => void;
  onClearAllRuns: () => void;
  onImportBundle: (
    runs: ReadonlyArray<EvaluationRun>,
    customCases: ReadonlyArray<BenchmarkCase>,
    mode: 'merge' | 'replace',
  ) => void;
  onNavigate: (route: 'playground' | 'benchmarks') => void;
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ResultsView({
  runs,
  customCases,
  totalBuiltinCases,
  onUpdateManualReview,
  onDeleteRun,
  onLoadSyntheticDemo,
  onClearSyntheticDemo,
  onClearAllRuns,
  onImportBundle,
  onNavigate,
}: ResultsViewProps) {
  const [provenanceFilter, setProvenanceFilter] = useState<'all' | ProvenanceType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BenchmarkCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AutomatedCheckStatus>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | ManualReviewVerdict>('all');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importStatus, setImportStatus] = useState<{
    kind: 'success' | 'error';
    messages: string[];
    warnings: string[];
  } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const provenanceScopedRuns = useMemo(() => {
    if (provenanceFilter === 'all') {
      return runs;
    }
    return runs.filter((r) => r.metadata.provenance === provenanceFilter);
  }, [runs, provenanceFilter]);

  const metrics = useMemo(
    () => aggregateMetrics(provenanceScopedRuns),
    [provenanceScopedRuns],
  );

  const filteredRuns = useMemo(() => {
    return provenanceScopedRuns.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'all' && r.evaluation.status !== statusFilter) {
        return false;
      }
      if (reviewFilter !== 'all' && r.manualReview.verdict !== reviewFilter) {
        return false;
      }
      return true;
    });
  }, [provenanceScopedRuns, categoryFilter, statusFilter, reviewFilter]);

  const selectedRun = useMemo(() => {
    if (filteredRuns.length === 0) {
      return null;
    }
    return filteredRuns.find((r) => r.runId === selectedRunId) ?? filteredRuns[0] ?? null;
  }, [filteredRuns, selectedRunId]);

  const syntheticTotalCount = useMemo(
    () => runs.filter((r) => r.metadata.provenance === 'synthetic_example').length,
    [runs],
  );

  const handleExportJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const json = exportBundleToJson(runs, customCases);
    downloadFile(`groundcheck-results-${dateStamp}.json`, json, 'application/json;charset=utf-8');
  };

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const csv = exportRunsToCsv(provenanceScopedRuns);
    downloadFile(`groundcheck-results-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleFileImport = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setImportStatus(null);
    try {
      const text = await file.text();
      const result = importBundleFromJson(text);
      if (!result.ok) {
        setImportStatus({
          kind: 'error',
          messages: result.errors.slice(0, 8),
          warnings: [],
        });
        return;
      }
      onImportBundle(result.runs, result.customCases, importMode);
      setImportStatus({
        kind: 'success',
        messages: [
          `Imported ${result.runs.length} run(s) and ${result.customCases.length} custom case(s) (${importMode}).`,
        ],
        warnings: result.warnings.slice(0, 8),
      });
    } catch {
      setImportStatus({
        kind: 'error',
        messages: ['Failed to read the selected JSON file.'],
        warnings: [],
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Import/Export Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Evaluation Results Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Separates deterministic screening checks from independent human-verified verdicts. Synthetic fixtures are strictly isolated from real model runs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-slate-300 bg-white p-0.5 text-xs">
            <select
              aria-label="JSON import mode"
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
              className="rounded bg-transparent px-2 py-1 text-slate-700 focus:outline-none"
            >
              <option value="merge">Merge Import</option>
              <option value="replace">Replace All</option>
            </select>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded bg-slate-900 px-2.5 py-1 font-medium text-white hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileImport(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            disabled={runs.length === 0 && customCases.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Export All ({runs.length} runs, {customCases.length} cases) JSON
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={provenanceScopedRuns.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Filtered Scope ({provenanceScopedRuns.length} runs) CSV</span>
          </button>
        </div>
      </div>

      {importStatus ? (
        <div
          role={importStatus.kind === 'error' ? 'alert' : 'status'}
          className={`space-y-2 rounded-lg border px-4 py-3 text-xs ${
            importStatus.kind === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <ul className="list-disc space-y-0.5 pl-4">
            {importStatus.messages.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
          {importStatus.warnings.length > 0 ? (
            <div className="rounded border border-amber-300 bg-amber-50 p-2 text-amber-950">
              <p className="font-semibold">Import Notices:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {importStatus.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {runs.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="No evaluation results recorded yet"
          description="GroundCheck never fabricates or auto-loads benchmark scores. Run a benchmark case with a real Grok Chat response, test a custom scenario in Playground, import a JSON bundle, or load clearly labeled synthetic demo examples."
          actions={
            <>
              <button
                type="button"
                onClick={() => onNavigate('benchmarks')}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Library className="h-4 w-4" aria-hidden="true" />
                <span>Open Benchmarks (20 Cases)</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('playground')}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
                <span>Open Playground</span>
              </button>
              <button
                type="button"
                onClick={onLoadSyntheticDemo}
                className="rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
              >
                Load Synthetic Demo Examples
              </button>
            </>
          }
        />
      ) : (
        <>
          {/* Provenance Controls & Warning */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Provenance Scope:</span>
              {(
                [
                  { id: 'all', label: `All Runs (${runs.length})` },
                  {
                    id: 'manual_import',
                    label: `Manual Grok Only (${runs.filter((r) => r.metadata.provenance === 'manual_import').length})`,
                  },
                  {
                    id: 'synthetic_example',
                    label: `Synthetic Examples (${syntheticTotalCount})`,
                  },
                  {
                    id: 'api_adapter',
                    label: `API Adapter (${runs.filter((r) => r.metadata.provenance === 'api_adapter').length})`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProvenanceFilter(opt.id)}
                  className={`rounded-md border px-2.5 py-1 font-medium ${
                    provenanceFilter === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {syntheticTotalCount === 0 ? (
                <button
                  type="button"
                  onClick={onLoadSyntheticDemo}
                  className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Load Synthetic Demo Examples
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClearSyntheticDemo}
                  className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  Remove Synthetic Examples ({syntheticTotalCount})
                </button>
              )}

              {confirmClearAll ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllRuns();
                      setConfirmClearAll(false);
                    }}
                    className="rounded-md bg-rose-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    Confirm Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Clear All Results
                </button>
              )}
            </div>
          </div>

          {metrics.provenanceCounts.synthetic_example > 0 ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                <strong>Includes Synthetic Example Fixtures:</strong>{' '}
                {metrics.provenanceCounts.synthetic_example} run(s) in the current metrics are synthetic demonstration fixtures — not real Grok evaluations. Filter to <strong>Manual Grok Only</strong> for actual model results.
              </span>
            </div>
          ) : null}

          {/* KPI Cards — Automated vs Human-Verified Separated */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Evaluated Runs</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{metrics.totalRuns}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.uniqueCasesEvaluated} unique case(s) · {totalBuiltinCases} built-in
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Automated Check Pass Rate</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.automatedPassRate)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.automatedPassedCount}/{metrics.totalRuns} passed ·{' '}
                {metrics.needsReviewCount} needs review · {metrics.automatedFailedCount} failed
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Human-Verified Pass Rate (Conclusive)
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.humanVerifiedPassRate)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.manualReviewCounts.verified_pass}/{metrics.conclusiveReviewedCount}{' '}
                conclusive ({metrics.manualReviewCounts.verified_fail} fail) ·{' '}
                {metrics.manualReviewCounts.inconclusive} inconclusive ·{' '}
                {metrics.manualReviewCounts.unreviewed} unreviewed
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Manual Review Coverage</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.manualReviewCoverage)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.reviewedCount}/{metrics.totalRuns} reviewed ({metrics.conclusiveReviewedCount}{' '}
                conclusive, {metrics.manualReviewCounts.inconclusive} inconclusive)
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Required Fact Match</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.avgRequiredFactMatchRate)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Optional facts: {formatPercent(metrics.avgOptionalFactMatchRate)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Citation Validity</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.avgCitationValidityRate)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Coverage: {formatPercent(metrics.avgCitationCoverageRate)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Abstention Accuracy</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatPercent(metrics.abstentionAccuracy)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.abstentionEvaluatedCount} abstention case(s)
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Measured Latency</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {metrics.latency.measuredCount > 0 && metrics.latency.avgMs !== null
                  ? `${Math.round(metrics.latency.avgMs)} ms`
                  : 'Not measured'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {metrics.latency.measuredCount > 0
                  ? `${metrics.latency.measuredCount} timed · ${metrics.latency.unmeasuredCount} untimed`
                  : 'Shown only when genuinely timed'}
              </p>
            </div>
          </div>

          {/* Performance by Category */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Performance by Benchmark Category
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead>
                  <tr className="text-left font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 px-3">Runs</th>
                    <th className="py-2 px-3">Auto Pass Rate</th>
                    <th className="py-2 px-3">Needs Review</th>
                    <th className="py-2 px-3">Human Verified (Conclusive)</th>
                    <th className="py-2 px-3">Fact Match</th>
                    <th className="py-2 px-3">Citation Validity</th>
                    <th className="py-2 pl-3">Abstention Acc.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {BENCHMARK_CATEGORIES.map((cat) => {
                    const stats = metrics.byCategory[cat.id];
                    const barPct = stats.passRate === null ? 0 : Math.round(stats.passRate * 100);
                    return (
                      <tr key={cat.id}>
                        <td className="py-2.5 pr-4">
                          <CategoryBadge category={cat.id} />
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {stats.totalRuns}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-slate-800"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className="font-semibold text-slate-800">
                              {formatPercent(stats.passRate)} ({stats.automatedPassedRuns}/
                              {stats.totalRuns})
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-amber-800 font-medium">
                          {stats.needsReviewRuns}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <div>
                            {stats.conclusiveReviewedRuns === 0
                              ? 'N/A (0/0 conclusive)'
                              : `${stats.verifiedPassedRuns}/${stats.conclusiveReviewedRuns} (${formatPercent(
                                  stats.humanVerifiedPassRate,
                                )})`}
                          </div>
                          {stats.totalRuns > 0 ? (
                            <div className="text-[11px] text-slate-500">
                              {stats.inconclusiveRuns} inconclusive ·{' '}
                              {stats.totalRuns - stats.reviewedRuns} unreviewed ·{' '}
                              {stats.reviewedRuns}/{stats.totalRuns} covered
                            </div>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {formatPercent(stats.avgFactMatchRate)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {formatPercent(stats.avgCitationValidityRate)}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-700">
                          {formatPercent(stats.abstentionAccuracy)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Filter & Inspect Individual Runs */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Run Audit &amp; Failure Review ({filteredRuns.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Filter runs by category"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'all' | BenchmarkCategory)
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                >
                  <option value="all">All Categories</option>
                  {BENCHMARK_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter runs by automated status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | AutomatedCheckStatus)
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                >
                  <option value="all">All Automated Statuses</option>
                  <option value="checks_failed">Checks Failed</option>
                  <option value="needs_review">Needs Review</option>
                  <option value="checks_passed">Checks Passed</option>
                </select>
                <select
                  aria-label="Filter runs by human review verdict"
                  value={reviewFilter}
                  onChange={(e) =>
                    setReviewFilter(e.target.value as 'all' | ManualReviewVerdict)
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                >
                  <option value="all">All Human Reviews</option>
                  <option value="unreviewed">Unreviewed</option>
                  <option value="verified_pass">Verified Pass</option>
                  <option value="verified_fail">Verified Fail</option>
                  <option value="inconclusive">Inconclusive</option>
                </select>
              </div>
            </div>

            {filteredRuns.length === 0 ? (
              <p className="text-xs text-slate-500">
                No runs match the current category/status/review filters.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-5 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200">
                  {filteredRuns.map((run) => {
                    const active = selectedRun?.runId === run.runId;
                    return (
                      <button
                        key={run.runId}
                        type="button"
                        onClick={() => setSelectedRunId(run.runId)}
                        className={`block w-full p-3.5 text-left transition-colors ${
                          active ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {run.caseId}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <AutomatedStatusBadge status={run.evaluation.status} />
                            <ProvenanceBadge provenance={run.metadata.provenance} />
                          </div>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {run.caseTitle}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500">
                          <span>
                            {run.metadata.providerName} · {run.metadata.modelOrMode}
                          </span>
                          <ReviewVerdictBadge verdict={run.manualReview.verdict} />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7">
                  {selectedRun ? (
                    <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-700">
                              {selectedRun.caseId}
                            </span>
                            <CategoryBadge category={selectedRun.category} />
                            <ProvenanceBadge provenance={selectedRun.metadata.provenance} />
                          </div>
                          <h3 className="mt-1 text-base font-bold text-slate-900">
                            {selectedRun.caseTitle}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {selectedRun.metadata.providerName} ({selectedRun.metadata.modelOrMode}) ·{' '}
                            {formatDateTime(selectedRun.metadata.evaluatedAt)}
                            {selectedRun.metadata.latencyMs !== null
                              ? ` · ${selectedRun.metadata.latencyMs} ms`
                              : ''}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            Dataset:{' '}
                            {selectedRun.benchmarkDatasetVersion
                              ? `v${selectedRun.benchmarkDatasetVersion}`
                              : 'custom/unversioned'}{' '}
                            · Engine: v{selectedRun.evaluationEngineVersion}
                          </p>
                          {selectedRun.recomputationNote ? (
                            <p className="mt-1 text-[11px] text-amber-800">
                              {selectedRun.recomputationNote}
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteRun(selectedRun.runId)}
                          aria-label={`Delete run ${selectedRun.runId}`}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete Run</span>
                        </button>
                      </div>

                      <details className="rounded-md border border-slate-200 bg-white p-3">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-700">
                          Exact Model Prompt Sent
                        </summary>
                        <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-800">
                          {selectedRun.prompt}
                        </pre>
                      </details>

                      <div className="rounded-md border border-slate-200 bg-white p-3">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Raw Model Response
                        </span>
                        <pre className="mt-1.5 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-slate-900">
                          {selectedRun.rawResponse}
                        </pre>
                      </div>

                      <EvaluationBreakdown
                        evaluation={selectedRun.evaluation}
                        manualReview={selectedRun.manualReview}
                        onUpdateManualReview={(review) =>
                          onUpdateManualReview(selectedRun.runId, review)
                        }
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
