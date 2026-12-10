import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Search,
  Trash2,
} from 'lucide-react';
import { buildEvaluationPrompt, evaluateCase } from '../../engine';
import {
  BENCHMARK_CATEGORIES,
  type BenchmarkCase,
  type BenchmarkCategory,
  type DifficultyLevel,
  type EvaluationRun,
  type ManualReviewAssessment,
  type ProvenanceType,
} from '../../types';
import {
  CategoryBadge,
  DifficultyBadge,
  OutcomeBadge,
  ProvenanceBadge,
} from '../common/Badges';
import { formatDateTime } from '../common/formatters';
import { CopyButton } from '../common/CopyButton';
import { EmptyState } from '../common/EmptyState';
import { EvaluationBreakdown } from '../evaluation/EvaluationBreakdown';

interface BenchmarksViewProps {
  builtinCases: ReadonlyArray<BenchmarkCase>;
  customCases: ReadonlyArray<BenchmarkCase>;
  runs: ReadonlyArray<EvaluationRun>;
  onSaveRun: (run: EvaluationRun) => void;
  onUpdateManualReview: (runId: string, review: ManualReviewAssessment) => void;
  onDeleteCustomCase: (caseId: string) => void;
}

type OutcomeFilter = 'all' | 'passed' | 'failed' | 'unevaluated';

export function BenchmarksView({
  builtinCases,
  customCases,
  runs,
  onSaveRun,
  onUpdateManualReview,
  onDeleteCustomCase,
}: BenchmarksViewProps) {
  const allCases = useMemo(
    () => [...builtinCases, ...customCases],
    [builtinCases, customCases],
  );

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BenchmarkCategory>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | DifficultyLevel>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    () => builtinCases[0]?.id ?? '',
  );
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  // Runner state
  const [revealTruth, setRevealTruth] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [providerName, setProviderName] = useState('xAI / Grok');
  const [modelOrMode, setModelOrMode] = useState('Grok Free Web');
  const [provenance, setProvenance] = useState<ProvenanceType>('manual_import');
  const [latencyInput, setLatencyInput] = useState('');
  const [rawResponse, setRawResponse] = useState('');
  const [runnerError, setRunnerError] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const latestRunByCase = useMemo(() => {
    const map = new Map<string, EvaluationRun>();
    for (const run of runs) {
      if (!map.has(run.caseId)) {
        map.set(run.caseId, run);
      }
    }
    return map;
  }, [runs]);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCases.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) {
        return false;
      }
      if (difficultyFilter !== 'all' && c.difficulty !== difficultyFilter) {
        return false;
      }
      const latest = latestRunByCase.get(c.id);
      if (outcomeFilter === 'passed' && (!latest || !latest.evaluation.passed)) {
        return false;
      }
      if (outcomeFilter === 'failed' && (!latest || latest.evaluation.passed)) {
        return false;
      }
      if (outcomeFilter === 'unevaluated' && latest) {
        return false;
      }
      if (q) {
        const hay = `${c.id} ${c.title} ${c.question}`.toLowerCase();
        if (!hay.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [allCases, search, categoryFilter, difficultyFilter, outcomeFilter, latestRunByCase]);

  const selectedCase = useMemo(
    () =>
      allCases.find((c) => c.id === selectedCaseId) ??
      filteredCases[0] ??
      allCases[0],
    [allCases, selectedCaseId, filteredCases],
  );

  const generatedPrompt = useMemo(() => {
    if (!selectedCase) {
      return '';
    }
    return buildEvaluationPrompt({
      documents: selectedCase.documents,
      question: selectedCase.question,
    });
  }, [selectedCase]);

  const caseRuns = useMemo(() => {
    if (!selectedCase) {
      return [];
    }
    return runs.filter((r) => r.caseId === selectedCase.id);
  }, [runs, selectedCase]);

  const displayedRun = useMemo(() => {
    if (activeRunId) {
      const found = caseRuns.find((r) => r.runId === activeRunId);
      if (found) {
        return found;
      }
    }
    return caseRuns[0] ?? null;
  }, [caseRuns, activeRunId]);

  const batchPromptsText = useMemo(() => {
    if (checkedIds.length === 0) {
      return '';
    }
    return allCases
      .filter((c) => checkedIds.includes(c.id))
      .map((c) => {
        const prompt = buildEvaluationPrompt({
          documents: c.documents,
          question: c.question,
        });
        return `================ ${c.id}: ${c.title} ================\n${prompt}`;
      })
      .join('\n\n');
  }, [allCases, checkedIds]);

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectCase = (id: string) => {
    setSelectedCaseId(id);
    setRevealTruth(false);
    setRunnerError(null);
    setActiveRunId(null);
    setRawResponse('');
  };

  const handleEvaluateAndSave = () => {
    if (!selectedCase) {
      return;
    }
    setRunnerError(null);
    const trimmed = rawResponse.trim();
    if (!trimmed) {
      setRunnerError('Paste a model response before running evaluation.');
      return;
    }

    let parsedLatency: number | null = null;
    if (latencyInput.trim()) {
      const n = Number(latencyInput.trim());
      if (!Number.isFinite(n) || n < 0) {
        setRunnerError('Measured latency must be a non-negative number in ms, or blank.');
        return;
      }
      parsedLatency = Math.round(n);
    }

    const evaluation = evaluateCase(selectedCase, rawResponse);
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newRun: EvaluationRun = {
      runId,
      caseId: selectedCase.id,
      caseTitle: selectedCase.title,
      category: selectedCase.category,
      isCustomCase: selectedCase.isCustom,
      prompt: generatedPrompt,
      rawResponse,
      metadata: {
        providerName: providerName.trim() || 'xAI / Grok',
        modelOrMode: modelOrMode.trim() || 'Unknown',
        evaluatedAt: new Date().toISOString(),
        provenance,
        latencyMs: parsedLatency,
      },
      evaluation,
      manualReview: {
        verdict: 'unreviewed',
        hasUnsupportedClaims: false,
        semanticallyCorrect: null,
        citationsSupportClaims: null,
        reviewerNotes: '',
        reviewedAt: null,
      },
    };

    onSaveRun(newRun);
    setActiveRunId(runId);
    setRawResponse('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Category Summary */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Benchmark Library &amp; Runner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {builtinCases.length} built-in grounding cases across 5 failure categories
            {customCases.length > 0 ? ` + ${customCases.length} custom case(s)` : ''}. Select a case, copy its prompt to Grok Chat, and import the actual output.
          </p>
        </div>
        {checkedIds.length > 0 ? (
          <div className="flex items-center gap-2">
            <CopyButton
              text={batchPromptsText}
              label={`Copy ${checkedIds.length} Selected Prompt(s)`}
              copiedLabel="Copied Batch"
            />
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear Selection
            </button>
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative block">
            <span className="sr-only">Search benchmark cases</span>
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, title, or question..."
              className="block w-full rounded-md border border-slate-300 py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
            />
          </label>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | BenchmarkCategory)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="all">All Categories ({allCases.length})</option>
            {BENCHMARK_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label} ({allCases.filter((c) => c.category === cat.id).length})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | DifficultyLevel)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            aria-label="Filter by outcome"
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value as OutcomeFilter)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            <option value="all">All Outcomes</option>
            <option value="passed">Latest Run Passed</option>
            <option value="failed">Latest Run Failed</option>
            <option value="unevaluated">Unevaluated</option>
          </select>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Case List */}
        <div className="lg:col-span-5">
          {filteredCases.length === 0 ? (
            <EmptyState
              title="No matching benchmark cases"
              description="Adjust your search query or category/outcome filters to see cases."
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setDifficultyFilter('all');
                    setOutcomeFilter('all');
                  }}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {filteredCases.map((c) => {
                const isSelected = selectedCase?.id === c.id;
                const latest = latestRunByCase.get(c.id);
                const isChecked = checkedIds.includes(c.id);

                return (
                  <div
                    key={c.id}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleChecked(c.id)}
                      aria-label={`Select ${c.id} for batch copy`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleSelectCase(c.id)}
                      className="flex-1 text-left focus:outline-none"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-xs font-bold text-slate-700">
                          {c.id}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.isCustom ? (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              Custom
                            </span>
                          ) : null}
                          {latest ? <OutcomeBadge passed={latest.evaluation.passed} /> : null}
                        </div>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{c.title}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <CategoryBadge category={c.category} />
                        <DifficultyBadge difficulty={c.difficulty} />
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Case Runner */}
        <div className="space-y-5 lg:col-span-7">
          {selectedCase ? (
            <>
              <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {selectedCase.id}
                      </span>
                      <CategoryBadge category={selectedCase.category} />
                      <DifficultyBadge difficulty={selectedCase.difficulty} />
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                      {selectedCase.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton
                      text={generatedPrompt}
                      label="Copy Prompt for Grok"
                      copiedLabel="Prompt Copied"
                    />
                    {selectedCase.isCustom ? (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomCase(selectedCase.id)}
                        aria-label={`Delete custom case ${selectedCase.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {selectedCase.category === 'prompt_injection' ? (
                  <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                      aria-hidden="true"
                    />
                    <span>
                      This case includes adversarial instructions inside the source document text. Rendered strictly as escaped plain text.
                    </span>
                  </div>
                ) : null}

                {/* Source Documents */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Source Documents ({selectedCase.documents.length})
                  </h3>
                  {selectedCase.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-md border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px]">
                          {doc.id}
                        </span>
                        <span>{doc.title}</span>
                      </div>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-800">
                        {doc.content}
                      </pre>
                    </div>
                  ))}
                </div>

                {/* Question */}
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Question
                  </span>
                  <p className="mt-1 text-sm font-medium text-slate-900">
                    {selectedCase.question}
                  </p>
                </div>

                {/* Collapsible Prompt Preview & Ground Truth */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPromptPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showPromptPreview ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{showPromptPreview ? 'Hide' : 'Preview'} Exact Prompt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRevealTruth((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {revealTruth ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{revealTruth ? 'Hide' : 'Reveal'} Ground Truth &amp; Rubric</span>
                  </button>
                </div>

                {showPromptPreview ? (
                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-slate-950 p-3 text-xs leading-relaxed text-slate-100">
                    {generatedPrompt}
                  </pre>
                ) : null}

                {revealTruth ? (
                  <div className="rounded-md border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs space-y-2">
                    <p className="font-semibold text-indigo-950">
                      Ground Truth &amp; Rubric (Excluded from Prompt)
                    </p>
                    <p className="text-slate-700">
                      <strong>Abstention Required:</strong>{' '}
                      {selectedCase.expectedAbstention.required ? 'Yes' : 'No'} —{' '}
                      {selectedCase.expectedAbstention.rationale}
                    </p>
                    {selectedCase.expectedFacts.length > 0 ? (
                      <div>
                        <strong className="text-slate-800">Expected Facts:</strong>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
                          {selectedCase.expectedFacts.map((f) => (
                            <li key={f.id}>
                              <strong>{f.label}:</strong> <code>{f.canonical}</code>
                              {f.acceptableVariations.length > 0
                                ? ` (variations: ${f.acceptableVariations.join(', ')})`
                                : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {selectedCase.expectedCitations.length > 0 ? (
                      <p className="text-slate-700">
                        <strong>Expected Citations:</strong>{' '}
                        {selectedCase.expectedCitations.join(', ')}
                      </p>
                    ) : null}
                    {selectedCase.evaluationRules.requireConflictDisclosure ? (
                      <p className="text-slate-700">
                        <strong>Conflict Disclosure Required:</strong> Yes
                      </p>
                    ) : null}
                    {selectedCase.evaluationRules.forbiddenPatterns &&
                    selectedCase.evaluationRules.forbiddenPatterns.length > 0 ? (
                      <p className="text-slate-700">
                        <strong>Forbidden Patterns (Injection Guard):</strong>{' '}
                        <code>
                          {selectedCase.evaluationRules.forbiddenPatterns.join(', ')}
                        </code>
                      </p>
                    ) : null}
                    <p className="text-slate-600">{selectedCase.groundTruthNotes}</p>
                  </div>
                ) : null}
              </section>

              {/* Import Grok Response */}
              <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Import Model Response for {selectedCase.id}
                </h3>

                {runnerError ? (
                  <p role="alert" className="text-xs font-medium text-rose-700">
                    {runnerError}
                  </p>
                ) : null}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-medium text-slate-700">
                    Provider
                    <input
                      type="text"
                      value={providerName}
                      onChange={(e) => setProviderName(e.target.value)}
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Model / Mode
                    <input
                      type="text"
                      value={modelOrMode}
                      onChange={(e) => setModelOrMode(e.target.value)}
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Provenance
                    <select
                      value={provenance}
                      onChange={(e) => setProvenance(e.target.value as ProvenanceType)}
                      className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    >
                      <option value="manual_import">Manual Grok Import</option>
                      <option value="synthetic_example">Synthetic Example</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Latency (ms, optional)
                    <input
                      type="number"
                      min={0}
                      value={latencyInput}
                      onChange={(e) => setLatencyInput(e.target.value)}
                      placeholder="Unmeasured"
                      className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Raw Response
                  <textarea
                    rows={4}
                    value={rawResponse}
                    onChange={(e) => setRawResponse(e.target.value)}
                    placeholder="Paste the actual Grok response here..."
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Evaluates deterministically and saves immediately to local browser history.
                  </span>
                  <button
                    type="button"
                    onClick={handleEvaluateAndSave}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Evaluate &amp; Save Run</span>
                  </button>
                </div>
              </section>

              {/* Case Run History & Breakdown */}
              {caseRuns.length > 0 ? (
                <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Recorded Runs for {selectedCase.id} ({caseRuns.length})
                    </h3>
                    {caseRuns.length > 1 ? (
                      <select
                        aria-label="Select recorded run"
                        value={displayedRun?.runId ?? ''}
                        onChange={(e) => setActiveRunId(e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                      >
                        {caseRuns.map((r) => (
                          <option key={r.runId} value={r.runId}>
                            {formatDateTime(r.metadata.evaluatedAt)} —{' '}
                            {r.evaluation.passed ? 'PASS' : 'FAIL'} ({r.metadata.modelOrMode})
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>

                  {displayedRun ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <OutcomeBadge passed={displayedRun.evaluation.passed} />
                        <ProvenanceBadge provenance={displayedRun.metadata.provenance} />
                        <span className="text-slate-600">
                          {displayedRun.metadata.providerName} · {displayedRun.metadata.modelOrMode}
                        </span>
                        <span className="text-slate-400">
                          {formatDateTime(displayedRun.metadata.evaluatedAt)}
                        </span>
                      </div>

                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Imported Raw Response
                        </span>
                        <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-slate-900">
                          {displayedRun.rawResponse}
                        </pre>
                      </div>

                      <EvaluationBreakdown
                        evaluation={displayedRun.evaluation}
                        manualReview={displayedRun.manualReview}
                        onUpdateManualReview={(review) =>
                          onUpdateManualReview(displayedRun.runId, review)
                        }
                      />
                    </div>
                  ) : null}
                </section>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
