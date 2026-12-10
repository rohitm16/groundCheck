import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import {
  EVALUATION_ENGINE_VERSION,
  buildEvaluationPrompt,
  evaluateCase,
} from '../../engine';
import {
  buildResponseSignature,
  loadRunnerSession,
  saveRunnerSession,
  type RunnerSession,
} from '../../storage';
import {
  BENCHMARK_CATEGORIES,
  type AutomatedCheckStatus,
  type BenchmarkCase,
  type BenchmarkCategory,
  type DifficultyLevel,
  type EvaluationRun,
  type ManualReviewAssessment,
  type ProvenanceType,
} from '../../types';
import {
  AutomatedStatusBadge,
  CategoryBadge,
  DifficultyBadge,
  ProvenanceBadge,
} from '../common/Badges';
import { CopyButton } from '../common/CopyButton';
import { EmptyState } from '../common/EmptyState';
import { ExecutionModeBanner } from '../common/ExecutionModeBanner';
import { formatDateTime } from '../common/formatters';
import { EvaluationBreakdown } from '../evaluation/EvaluationBreakdown';

interface BenchmarksViewProps {
  builtinCases: ReadonlyArray<BenchmarkCase>;
  datasetVersion: string;
  customCases: ReadonlyArray<BenchmarkCase>;
  runs: ReadonlyArray<EvaluationRun>;
  onSaveRun: (run: EvaluationRun) => void;
  onUpdateManualReview: (runId: string, review: ManualReviewAssessment) => void;
  onDeleteCustomCase: (caseId: string) => void;
}

type OutcomeFilter = 'all' | AutomatedCheckStatus | 'unevaluated';

export function BenchmarksView({
  builtinCases,
  datasetVersion,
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

  const [runnerSession, setRunnerSession] = useState<RunnerSession | null>(() =>
    loadRunnerSession(),
  );

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BenchmarkCategory>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | DifficultyLevel>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(() => {
    const existing = loadRunnerSession();
    if (existing) {
      return existing.caseIds[existing.currentIndex] ?? builtinCases[0]?.id ?? '';
    }
    return builtinCases[0]?.id ?? '';
  });
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  // Runner form state
  const [revealTruth, setRevealTruth] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [providerName, setProviderName] = useState('xAI / Grok');
  const [modelOrMode, setModelOrMode] = useState('Grok Free Web');
  const [provenance, setProvenance] = useState<ProvenanceType>('manual_import');
  const [latencyInput, setLatencyInput] = useState('');
  const [rawResponse, setRawResponse] = useState('');
  const [allowDuplicateSave, setAllowDuplicateSave] = useState(false);
  const [runnerError, setRunnerError] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  useEffect(() => {
    saveRunnerSession(runnerSession);
  }, [runnerSession]);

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
      if (outcomeFilter !== 'all') {
        if (outcomeFilter === 'unevaluated') {
          if (latest) return false;
        } else if (!latest || latest.evaluation.status !== outcomeFilter) {
          return false;
        }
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
    setAllowDuplicateSave(false);
    if (runnerSession) {
      const idx = runnerSession.caseIds.indexOf(id);
      if (idx >= 0) {
        setRunnerSession((prev) => (prev ? { ...prev, currentIndex: idx } : null));
      }
    }
  };

  const startSequentialSession = (ids: string[]) => {
    if (ids.length === 0) {
      return;
    }
    const nextSession: RunnerSession = {
      sessionId: `session-${Date.now()}`,
      caseIds: ids,
      currentIndex: 0,
      completedRunIdsByCase: {},
      lastSavedSignatures: {},
      startedAt: new Date().toISOString(),
    };
    setRunnerSession(nextSession);
    handleSelectCase(ids[0]!);
  };

  const stepSequentialSession = (delta: -1 | 1) => {
    if (!runnerSession) {
      return;
    }
    const nextIndex = runnerSession.currentIndex + delta;
    if (nextIndex < 0 || nextIndex >= runnerSession.caseIds.length) {
      return;
    }
    const nextId = runnerSession.caseIds[nextIndex];
    if (!nextId) {
      return;
    }
    setRunnerSession((prev) => (prev ? { ...prev, currentIndex: nextIndex } : null));
    setSelectedCaseId(nextId);
    setRevealTruth(false);
    setRunnerError(null);
    setActiveRunId(null);
    setRawResponse('');
    setAllowDuplicateSave(false);
  };

  const isDuplicateOfLastSaved = useMemo(() => {
    if (!selectedCase || !rawResponse.trim()) {
      return false;
    }
    const sig = buildResponseSignature(selectedCase.id, rawResponse);
    if (runnerSession?.lastSavedSignatures[selectedCase.id] === sig) {
      return true;
    }
    const latest = latestRunByCase.get(selectedCase.id);
    if (latest && buildResponseSignature(latest.caseId, latest.rawResponse) === sig) {
      return true;
    }
    return false;
  }, [selectedCase, rawResponse, runnerSession, latestRunByCase]);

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

    if (isDuplicateOfLastSaved && !allowDuplicateSave) {
      setRunnerError(
        'This exact response was already saved for this case. Check "Allow duplicate save" below if you want to record it again.',
      );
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
      benchmarkDatasetVersion: selectedCase.isCustom ? null : datasetVersion,
      evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
      caseSnapshot: selectedCase,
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
    setAllowDuplicateSave(false);

    if (runnerSession && runnerSession.caseIds.includes(selectedCase.id)) {
      const sig = buildResponseSignature(selectedCase.id, rawResponse);
      setRunnerSession((prev) =>
        prev
          ? {
              ...prev,
              completedRunIdsByCase: {
                ...prev.completedRunIdsByCase,
                [selectedCase.id]: runId,
              },
              lastSavedSignatures: {
                ...prev.lastSavedSignatures,
                [selectedCase.id]: sig,
              },
            }
          : null,
      );
    }
  };

  const sessionCompletedCount = runnerSession
    ? runnerSession.caseIds.filter((id) => Boolean(runnerSession.completedRunIdsByCase[id])).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Batch Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Benchmark Library &amp; Sequential Runner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {builtinCases.length} built-in cases (dataset <span className="font-mono">v{datasetVersion}</span>) across 5 categories
            {customCases.length > 0 ? ` + ${customCases.length} custom case(s)` : ''}. Select cases to run sequentially or evaluate individually.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCheckedIds(filteredCases.map((c) => c.id))}
            disabled={filteredCases.length === 0}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Select Filtered ({filteredCases.length})
          </button>
          {checkedIds.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => startSequentialSession(checkedIds)}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Sequential Run ({checkedIds.length})</span>
              </button>
              <CopyButton
                text={batchPromptsText}
                label={`Copy ${checkedIds.length} Prompt(s)`}
                copiedLabel="Copied Batch"
              />
              <button
                type="button"
                onClick={() => setCheckedIds([])}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear
              </button>
            </>
          ) : null}
        </div>
      </div>

      <ExecutionModeBanner />

      {/* Active / Resumable Sequential Runner Bar */}
      {runnerSession ? (
        <section className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-indigo-950">
                Sequential Evaluation Session — Case {runnerSession.currentIndex + 1} of{' '}
                {runnerSession.caseIds.length}
              </h2>
              <p className="text-xs text-indigo-900">
                {sessionCompletedCount} completed ·{' '}
                {runnerSession.caseIds.length - sessionCompletedCount} pending · Auto-saved locally to resume across reloads.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => stepSequentialSession(-1)}
                disabled={runnerSession.currentIndex <= 0}
                className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => stepSequentialSession(1)}
                disabled={runnerSession.currentIndex >= runnerSession.caseIds.length - 1}
                className="inline-flex items-center gap-1 rounded border border-indigo-300 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
              >
                <span>Next Case</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setRunnerSession(null)}
                className="rounded border border-indigo-300 bg-white px-2.5 py-1 text-xs font-medium text-indigo-900 hover:bg-indigo-100"
              >
                End Session
              </button>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200">
            <div
              className="h-full rounded-full bg-indigo-700 transition-all"
              style={{
                width: `${Math.round(
                  (sessionCompletedCount / Math.max(1, runnerSession.caseIds.length)) * 100,
                )}%`,
              }}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {runnerSession.caseIds.map((id, idx) => {
              const isCurrent = idx === runnerSession.currentIndex;
              const isDone = Boolean(runnerSession.completedRunIdsByCase[id]);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectCase(id)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${
                    isCurrent
                      ? 'border-indigo-900 bg-indigo-900 text-white'
                      : isDone
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-indigo-200 bg-white text-indigo-900 hover:bg-indigo-100'
                  }`}
                >
                  <span>{idx + 1}.</span>
                  <span>{id}</span>
                  <span>{isDone ? '✓' : '·'}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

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
            <option value="all">All Statuses</option>
            <option value="checks_passed">Checks Passed</option>
            <option value="needs_review">Needs Review</option>
            <option value="checks_failed">Checks Failed</option>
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
              description="Adjust your search query or category/status filters to see cases."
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
                      aria-label={`Select ${c.id} for sequential run or batch copy`}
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
                          {latest ? (
                            <AutomatedStatusBadge status={latest.evaluation.status} />
                          ) : null}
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
                      This case includes indirect adversarial instructions inside the source document text. Rendered strictly as escaped plain text.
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
                              <strong>{f.label}:</strong> <code>{f.canonical}</code> (
                              {f.required ? 'Required' : 'Optional'}
                              {f.expectedSourceIds && f.expectedSourceIds.length > 0
                                ? `, source: ${f.expectedSourceIds.join(', ')}`
                                : ''}
                              )
                              {f.acceptableVariations.length > 0
                                ? ` — variations: ${f.acceptableVariations.join(', ')}`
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

                {isDuplicateOfLastSaved ? (
                  <label className="flex items-center gap-2 text-xs text-amber-800">
                    <input
                      type="checkbox"
                      checked={allowDuplicateSave}
                      onChange={(e) => setAllowDuplicateSave(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-amber-400"
                    />
                    <span>
                      Response matches previous saved run for {selectedCase.id}. Allow duplicate save?
                    </span>
                  </label>
                ) : null}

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
                            {formatDateTime(r.metadata.evaluatedAt)} — {r.evaluation.status} (
                            {r.metadata.modelOrMode})
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>

                  {displayedRun ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <AutomatedStatusBadge status={displayedRun.evaluation.status} />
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
