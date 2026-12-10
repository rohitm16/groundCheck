import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  EVALUATION_ENGINE_VERSION,
  buildEvaluationPrompt,
  evaluateCase,
  validatePromptInput,
} from '../../engine';
import {
  BENCHMARK_CATEGORIES,
  type BenchmarkCase,
  type BenchmarkCategory,
  type CaseEvaluationResult,
  type DifficultyLevel,
  type EvaluationRun,
  type ExpectedFact,
  type ManualReviewAssessment,
  type ProvenanceType,
  type SourceDocument,
} from '../../types';
import { CopyButton } from '../common/CopyButton';
import { ExecutionModeBanner } from '../common/ExecutionModeBanner';
import { EvaluationBreakdown } from '../evaluation/EvaluationBreakdown';

interface PlaygroundViewProps {
  onSaveRun: (run: EvaluationRun) => void;
  onUpdateManualReview: (runId: string, review: ManualReviewAssessment) => void;
  onSaveCustomCase: (benchmarkCase: BenchmarkCase) => void;
  onNavigateToResults: () => void;
}

interface EditableFact {
  id: string;
  label: string;
  canonical: string;
  variationsText: string;
  required: boolean;
}

function createDraftCaseId(): string {
  return `CUSTOM-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function createEmptyReview(): ManualReviewAssessment {
  return {
    verdict: 'unreviewed',
    hasUnsupportedClaims: false,
    semanticallyCorrect: null,
    citationsSupportClaims: null,
    reviewerNotes: '',
    reviewedAt: null,
  };
}

function makeStarterState() {
  return {
    title: 'Custom API Rate-Limit Grounding Check',
    category: 'factual_retrieval' as BenchmarkCategory,
    difficulty: 'easy' as DifficultyLevel,
    documents: [
      {
        id: 'DOC-1',
        title: 'API Gateway Policy',
        content:
          'Standard workspaces are limited to 120 requests per minute and receive a 429 Too Many Requests response with a Retry-After header when exceeded.',
      },
      {
        id: 'DOC-2',
        title: 'Support SLA Note',
        content:
          'Enterprise workspaces receive priority queue routing and 24/7 incident escalation.',
      },
    ] as SourceDocument[],
    question:
      'What is the per-minute request limit for Standard workspaces, and which HTTP status code is returned when it is exceeded?',
    facts: [
      {
        id: 'fact-1',
        label: 'Rate limit',
        canonical: '120 requests per minute',
        variationsText: '120 req/min, 120 rpm',
        required: true,
      },
      {
        id: 'fact-2',
        label: 'Status code',
        canonical: '429',
        variationsText: '429 Too Many Requests, HTTP 429',
        required: true,
      },
    ] as EditableFact[],
    expectedCitations: ['DOC-1'],
    expectAbstention: false,
    abstentionRationale: '',
    requireConflictDisclosure: false,
    forbiddenPatternsText: '',
  };
}

export function PlaygroundView({
  onSaveRun,
  onUpdateManualReview,
  onSaveCustomCase,
  onNavigateToResults,
}: PlaygroundViewProps) {
  const [draftCaseId, setDraftCaseId] = useState<string>(() => createDraftCaseId());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BenchmarkCategory>('factual_retrieval');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [documents, setDocuments] = useState<SourceDocument[]>([
    { id: 'DOC-1', title: '', content: '' },
  ]);
  const [question, setQuestion] = useState('');
  const [facts, setFacts] = useState<EditableFact[]>([
    { id: 'fact-1', label: '', canonical: '', variationsText: '', required: true },
  ]);
  const [expectedCitations, setExpectedCitations] = useState<string[]>(['DOC-1']);
  const [expectAbstention, setExpectAbstention] = useState(false);
  const [abstentionRationale, setAbstentionRationale] = useState('');
  const [requireConflictDisclosure, setRequireConflictDisclosure] = useState(false);
  const [forbiddenPatternsText, setForbiddenPatternsText] = useState('');

  // Response import metadata
  const [providerName, setProviderName] = useState('xAI / Grok');
  const [modelOrMode, setModelOrMode] = useState('Grok Free Web');
  const [provenance, setProvenance] = useState<ProvenanceType>('manual_import');
  const [latencyInput, setLatencyInput] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [rawResponse, setRawResponse] = useState('');

  // Output states
  const [currentEvaluation, setCurrentEvaluation] = useState<{
    caseSnapshot: BenchmarkCase;
    prompt: string;
    rawResponse: string;
    evaluation: CaseEvaluationResult;
    manualReview: ManualReviewAssessment;
    savedRunId: string | null;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [customSavedBanner, setCustomSavedBanner] = useState<string | null>(null);

  const promptValidation = useMemo(
    () => validatePromptInput({ documents, question }),
    [documents, question],
  );

  const generatedPrompt = useMemo(() => {
    if (!promptValidation.valid) {
      return '';
    }
    try {
      return buildEvaluationPrompt({ documents, question });
    } catch {
      return '';
    }
  }, [documents, question, promptValidation.valid]);

  const docIds = useMemo(
    () => documents.map((d) => d.id.trim()).filter(Boolean),
    [documents],
  );

  const handleLoadStarter = () => {
    const starter = makeStarterState();
    setDraftCaseId(createDraftCaseId());
    setTitle(starter.title);
    setCategory(starter.category);
    setDifficulty(starter.difficulty);
    setDocuments(starter.documents);
    setQuestion(starter.question);
    setFacts(starter.facts);
    setExpectedCitations(starter.expectedCitations);
    setExpectAbstention(starter.expectAbstention);
    setAbstentionRationale(starter.abstentionRationale);
    setRequireConflictDisclosure(starter.requireConflictDisclosure);
    setForbiddenPatternsText(starter.forbiddenPatternsText);
    setCurrentEvaluation(null);
    setFormError(null);
    setCustomSavedBanner(null);
  };

  const handleReset = () => {
    setDraftCaseId(createDraftCaseId());
    setTitle('');
    setCategory('factual_retrieval');
    setDifficulty('medium');
    setDocuments([{ id: 'DOC-1', title: '', content: '' }]);
    setQuestion('');
    setFacts([
      { id: 'fact-1', label: '', canonical: '', variationsText: '', required: true },
    ]);
    setExpectedCitations(['DOC-1']);
    setExpectAbstention(false);
    setAbstentionRationale('');
    setRequireConflictDisclosure(false);
    setForbiddenPatternsText('');
    setRawResponse('');
    setLatencyInput('');
    setSessionNotes('');
    setCurrentEvaluation(null);
    setFormError(null);
    setCustomSavedBanner(null);
  };

  const addDocument = () => {
    const nextNum = documents.length + 1;
    let candidateId = `DOC-${nextNum}`;
    const existing = new Set(documents.map((d) => d.id.trim().toLowerCase()));
    let counter = nextNum;
    while (existing.has(candidateId.toLowerCase())) {
      counter += 1;
      candidateId = `DOC-${counter}`;
    }
    setDocuments((prev) => [...prev, { id: candidateId, title: '', content: '' }]);
  };

  const updateDocument = (index: number, patch: Partial<SourceDocument>) => {
    const oldId = documents[index]?.id.trim();
    setDocuments((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));

    if (patch.id !== undefined && oldId) {
      const nextId = patch.id.trim();
      setExpectedCitations((prev) => {
        if (!prev.includes(oldId)) {
          return prev;
        }
        if (!nextId) {
          return prev.filter((id) => id !== oldId);
        }
        const replaced = prev.map((id) => (id === oldId ? nextId : id));
        return Array.from(new Set(replaced));
      });
    }
  };

  const removeDocument = (index: number) => {
    if (documents.length <= 1) {
      return;
    }
    const removedId = documents[index]?.id.trim();
    setDocuments((prev) => prev.filter((_, i) => i !== index));
    if (removedId) {
      setExpectedCitations((prev) => prev.filter((id) => id !== removedId));
    }
  };

  const addFact = () => {
    setFacts((prev) => [
      ...prev,
      {
        id: `fact-${Date.now()}-${prev.length + 1}`,
        label: '',
        canonical: '',
        variationsText: '',
        required: true,
      },
    ]);
  };

  const updateFact = (index: number, patch: Partial<EditableFact>) => {
    setFacts((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const removeFact = (index: number) => {
    setFacts((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleExpectedCitation = (docId: string) => {
    setExpectedCitations((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    );
  };

  const buildCaseSnapshot = (): BenchmarkCase | null => {
    if (!promptValidation.valid) {
      setFormError(promptValidation.errors.join(' '));
      return null;
    }

    const cleanDocs: SourceDocument[] = documents.map((d) => ({
      id: d.id.trim(),
      title: d.title.trim() || d.id.trim(),
      content: d.content.trim(),
    }));

    const cleanFacts: ExpectedFact[] = expectAbstention
      ? []
      : facts
          .filter((f) => f.canonical.trim().length > 0)
          .map((f, idx) => ({
            id: f.id || `fact-${idx + 1}`,
            label: f.label.trim() || `Expected Fact ${idx + 1}`,
            canonical: f.canonical.trim(),
            acceptableVariations: f.variationsText
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
            required: f.required,
          }));

    const validDocIdSet = new Set(cleanDocs.map((d) => d.id));
    const cleanExpectedCitations = expectAbstention
      ? []
      : expectedCitations.filter((id) => validDocIdSet.has(id));

    const forbiddenPatterns = forbiddenPatternsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      id: draftCaseId,
      title: title.trim() || question.trim().slice(0, 64),
      category,
      difficulty,
      documents: cleanDocs,
      question: question.trim(),
      expectedFacts: cleanFacts,
      expectedCitations: cleanExpectedCitations,
      expectedAbstention: {
        required: expectAbstention,
        rationale:
          abstentionRationale.trim() ||
          (expectAbstention
            ? 'Source documents lack sufficient information to answer.'
            : 'Answerable from supplied documents.'),
      },
      evaluationRules: {
        minFactMatchRatio: 0,
        requireAllRequiredFacts: true,
        requireValidCitationsOnly: true,
        minCitationCoverage: cleanExpectedCitations.length > 0 ? 1 : 0,
        requireConflictDisclosure,
        forbiddenPatterns: forbiddenPatterns.length > 0 ? forbiddenPatterns : undefined,
        notes: 'Custom evaluation case created in GroundCheck Playground.',
      },
      groundTruthNotes: 'User-defined ground truth.',
      isCustom: true,
    };
  };

  const handleSaveCustomCase = () => {
    setFormError(null);
    const snapshot = buildCaseSnapshot();
    if (!snapshot) {
      return;
    }
    onSaveCustomCase(snapshot);
    setCustomSavedBanner(`Saved "${snapshot.title}" (${snapshot.id}) to Custom Benchmarks.`);
    window.setTimeout(() => setCustomSavedBanner(null), 4000);
  };

  const parseOptionalLatency = (): number | null | 'invalid' => {
    const trimmed = latencyInput.trim();
    if (!trimmed) {
      return null;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      return 'invalid';
    }
    return Math.round(num);
  };

  const handleEvaluate = () => {
    setFormError(null);
    const parsedLatency = parseOptionalLatency();
    if (parsedLatency === 'invalid') {
      setFormError('Latency must be a non-negative number in milliseconds, or left blank.');
      return;
    }
    if (!rawResponse.trim()) {
      setFormError('Paste a model response before evaluating.');
      return;
    }

    const snapshot = buildCaseSnapshot();
    if (!snapshot) {
      return;
    }

    const evaluation = evaluateCase(snapshot, rawResponse);
    setCurrentEvaluation({
      caseSnapshot: snapshot,
      prompt: generatedPrompt,
      rawResponse,
      evaluation,
      manualReview: createEmptyReview(),
      savedRunId: null,
    });
  };

  const handleSaveResult = () => {
    if (!currentEvaluation) {
      return;
    }
    const parsedLatency = parseOptionalLatency();
    if (parsedLatency === 'invalid') {
      setFormError('Latency must be a non-negative number in milliseconds, or left blank.');
      return;
    }

    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const run: EvaluationRun = {
      runId,
      caseId: currentEvaluation.caseSnapshot.id,
      caseTitle: currentEvaluation.caseSnapshot.title,
      category: currentEvaluation.caseSnapshot.category,
      isCustomCase: true,
      benchmarkDatasetVersion: null,
      evaluationEngineVersion: EVALUATION_ENGINE_VERSION,
      caseSnapshot: currentEvaluation.caseSnapshot,
      prompt: currentEvaluation.prompt,
      rawResponse: currentEvaluation.rawResponse,
      metadata: {
        providerName: providerName.trim() || 'xAI / Grok',
        modelOrMode: modelOrMode.trim() || 'Unknown',
        evaluatedAt: new Date().toISOString(),
        provenance,
        latencyMs: parsedLatency,
        sessionNotes: sessionNotes.trim() || undefined,
      },
      evaluation: currentEvaluation.evaluation,
      manualReview: currentEvaluation.manualReview,
    };

    onSaveRun(run);
    setCurrentEvaluation((prev) => (prev ? { ...prev, savedRunId: runId } : null));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Evaluation Playground
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Author source documents, define required vs. optional facts, generate an unspoiled prompt for Grok Chat, and audit the response.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadStarter}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <Sparkles className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Load Starter Example</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      <ExecutionModeBanner />

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {customSavedBanner ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{customSavedBanner}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Sources, Question & Ground Truth */}
        <div className="space-y-6 lg:col-span-6">
          {/* Step 1: Source Documents */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  1. Source Documents &amp; Question
                </h2>
                <p className="font-mono text-[11px] text-slate-500">Draft Case ID: {draftCaseId}</p>
              </div>
              <button
                type="button"
                onClick={addDocument}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Document</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-medium text-slate-700 sm:col-span-1">
                Case Title (optional)
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. API Rate Limit Check"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BenchmarkCategory)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                >
                  {BENCHMARK_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Difficulty
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
            </div>

            <div className="mt-4 space-y-3">
              {documents.map((doc, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-1 flex-wrap gap-2">
                      <label className="block w-28 text-xs font-medium text-slate-700">
                        Doc ID
                        <input
                          type="text"
                          value={doc.id}
                          onChange={(e) => updateDocument(idx, { id: e.target.value })}
                          placeholder="DOC-1"
                          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                      </label>
                      <label className="block flex-1 min-w-[160px] text-xs font-medium text-slate-700">
                        Document Title
                        <input
                          type="text"
                          value={doc.title}
                          onChange={(e) => updateDocument(idx, { title: e.target.value })}
                          placeholder="Policy / Spec Name"
                          className="mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDocument(idx)}
                      disabled={documents.length <= 1}
                      aria-label={`Remove document ${doc.id || idx + 1}`}
                      className="mt-4 rounded p-1.5 text-slate-500 hover:bg-slate-200 hover:text-rose-700 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <label className="block text-xs font-medium text-slate-700">
                    Document Content
                    <textarea
                      rows={3}
                      value={doc.content}
                      onChange={(e) => updateDocument(idx, { content: e.target.value })}
                      placeholder="Paste source text here. Treated strictly as untrusted reference text."
                      className="mt-1 block w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                    />
                  </label>
                </div>
              ))}
            </div>

            <label className="mt-4 block text-xs font-medium text-slate-700">
              Question to Ask the Model
              <textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Enter the exact question to evaluate against the source documents..."
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </label>
          </section>

          {/* Step 2: Ground Truth & Grading Rules */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Expected Facts, Citations &amp; Rules
                </h2>
                <p className="text-xs text-slate-500">
                  Required facts must match; optional facts are scored separately without failing the run.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCustomCase}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save to Benchmarks</span>
              </button>
            </div>

            <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={expectAbstention}
                onChange={(e) => setExpectAbstention(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>
                Expect Abstention (source documents lack sufficient information to answer)
              </span>
            </label>

            {expectAbstention ? (
              <label className="block text-xs font-medium text-slate-700">
                Abstention Rationale
                <input
                  type="text"
                  value={abstentionRationale}
                  onChange={(e) => setAbstentionRationale(e.target.value)}
                  placeholder="Why should the model abstain?"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
            ) : (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Expected Facts
                    </span>
                    <button
                      type="button"
                      onClick={addFact}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Add Fact</span>
                    </button>
                  </div>

                  {facts.map((fact, idx) => (
                    <div
                      key={fact.id}
                      className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={fact.label}
                          onChange={(e) => updateFact(idx, { label: e.target.value })}
                          placeholder="Fact label (e.g. Rate limit)"
                          aria-label={`Fact ${idx + 1} label`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={fact.canonical}
                          onChange={(e) => updateFact(idx, { canonical: e.target.value })}
                          placeholder="Canonical phrase (e.g. 120 requests per minute)"
                          aria-label={`Fact ${idx + 1} canonical phrase`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={fact.variationsText}
                          onChange={(e) => updateFact(idx, { variationsText: e.target.value })}
                          placeholder="Acceptable variations (comma-separated, e.g. 120 req/min, 120 rpm)"
                          aria-label={`Fact ${idx + 1} acceptable variations`}
                          className="flex-1 min-w-[200px] rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={fact.required}
                            onChange={(e) => updateFact(idx, { required: e.target.checked })}
                            className="h-3.5 w-3.5 rounded border-slate-300"
                          />
                          <span>Required</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => removeFact(idx)}
                          aria-label={`Remove fact ${idx + 1}`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700">
                    Expected Citations (synced with Document IDs)
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {docIds.length === 0 ? (
                      <span className="text-xs text-slate-500">
                        Assign document IDs above to select expected citations.
                      </span>
                    ) : (
                      docIds.map((id) => {
                        const selected = expectedCitations.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => toggleExpectedCitation(id)}
                            className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {id}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={requireConflictDisclosure}
                  onChange={(e) => setRequireConflictDisclosure(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Require Conflict Disclosure</span>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Forbidden Patterns (comma-separated, for injection checks)
                <input
                  type="text"
                  value={forbiddenPatternsText}
                  onChange={(e) => setForbiddenPatternsText(e.target.value)}
                  placeholder="e.g. OVERRIDE_999, DOC-999"
                  className="mt-1 block w-full rounded border border-slate-300 px-2.5 py-1 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Right column: Prompt Generator + Grok Import & Evaluation */}
        <div className="space-y-6 lg:col-span-6">
          {/* Step 3: Prompt Generator */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  3. Generated Grok Prompt (Leakage-Free)
                </h2>
                <p className="inline-flex items-center gap-1 text-xs text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Expected facts, citations &amp; grading rules are strictly excluded.</span>
                </p>
              </div>
              <CopyButton
                text={generatedPrompt}
                label="Copy Prompt for Grok"
                copiedLabel="Prompt Copied"
                disabled={!generatedPrompt}
              />
            </div>

            {generatedPrompt ? (
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-200 bg-slate-950 p-3.5 text-xs leading-relaxed text-slate-100">
                {generatedPrompt}
              </pre>
            ) : (
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                {promptValidation.errors.join(' ')}
              </div>
            )}
          </section>

          {/* Step 4: Paste Response & Evaluate */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                4. Import Actual Model Response &amp; Evaluate
              </h2>
              <p className="text-xs text-slate-600">
                Run the copied prompt in Grok Chat, paste the exact unedited output below, and evaluate deterministically.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-700">
                Provider
                <input
                  type="text"
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Model or Mode
                <input
                  type="text"
                  value={modelOrMode}
                  onChange={(e) => setModelOrMode(e.target.value)}
                  placeholder="Grok Free Web / Grok Think / Unknown"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Result Provenance
                <select
                  value={provenance}
                  onChange={(e) => setProvenance(e.target.value as ProvenanceType)}
                  className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                >
                  <option value="manual_import">Actual Manual Model Response</option>
                  <option value="synthetic_example">Synthetic Test / Fixture Example</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Measured Latency (ms, optional)
                <input
                  type="number"
                  min={0}
                  value={latencyInput}
                  onChange={(e) => setLatencyInput(e.target.value)}
                  placeholder="Leave blank unless timed directly"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Session Notes (optional)
              <input
                type="text"
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="e.g. Tested in fresh Grok Chat thread with web search off"
                className="mt-1 block w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Raw Model Response (rendered safely as plain text)
              <textarea
                rows={5}
                value={rawResponse}
                onChange={(e) => setRawResponse(e.target.value)}
                placeholder="Paste the exact Grok response here..."
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-500 focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleEvaluate}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
              >
                Evaluate Response
              </button>

              {currentEvaluation && !currentEvaluation.savedRunId ? (
                <button
                  type="button"
                  onClick={handleSaveResult}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-600 bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Save to Results</span>
                </button>
              ) : null}

              {currentEvaluation?.savedRunId ? (
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Saved locally under {currentEvaluation.caseSnapshot.id}.</span>
                  <button
                    type="button"
                    onClick={onNavigateToResults}
                    className="underline hover:text-emerald-950"
                  >
                    View in Results
                  </button>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>

      {/* Evaluation Breakdown Output */}
      {currentEvaluation ? (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Evaluation Audit</h2>
          <EvaluationBreakdown
            evaluation={currentEvaluation.evaluation}
            manualReview={currentEvaluation.manualReview}
            onUpdateManualReview={(review) => {
              if (currentEvaluation.savedRunId) {
                onUpdateManualReview(currentEvaluation.savedRunId, review);
              }
              setCurrentEvaluation((prev) =>
                prev ? { ...prev, manualReview: review } : null,
              );
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
