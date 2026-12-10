# GroundCheck Architecture (`v0.2.0`)

GroundCheck is a modular, client-side TypeScript application separating **pure deterministic screening**, **versioned benchmark datasets**, **deeply validated persistence/serialization**, and **React UI workflows**.

---

## 1. Module Boundaries

```text
src/
├── types/        # Domain contracts (BenchmarkCase, AutomatedCheckStatus, ManualReviewVerdict, adapters)
├── engine/       # Pure DOM-free evaluation engine (v0.2.0), prompt builder, version, adapter descriptors
├── data/         # Versioned dataset (benchmarks.json v2.0.0), validator, opt-in synthetic fixtures
├── storage/      # Deep runtime validation, JSON recomputation/CSV export, localStorage recovery, runnerSession
├── hooks/        # useHashRoute (#/route) & non-destructive useEvaluationStore
└── components/   # ErrorBoundary, ExecutionModeBanner, Playground, Benchmarks (Sequential Runner), Results, Methodology
```

**Dependency Direction:** `components/` → `hooks/` → `storage/` & `data/` & `engine/` → `types/`  
`src/engine/` imports only from `src/types/`, maintaining zero React or DOM dependencies.

---

## 2. Prompt Leakage Boundary

`buildEvaluationPrompt(input: PromptBuildInput)` accepts strictly `{ documents, question }`. Ground truth (`expectedFacts`, `expectedSourceIds`, `expectedCitations`, `expectedAbstention`, `evaluationRules`, `groundTruthNotes`) is type-excluded from prompt generation and collapsed by default in `BenchmarksView`.

---

## 3. Deep Validation, Recomputation & Crash Safety

1. **Deep Runtime Validation (`src/storage/validation.ts`):** Validates `schemaVersion` (`1` or `2`), ISO timestamps, provenance enums, non-negative finite latency, `BenchmarkCase` schemas (including `expectedSourceIds`), nested `evaluation` subfields (`facts`, `citations`, `abstention`, `rules`), and `manualReview` verdicts (migrating legacy `'ambiguous'` → `'inconclusive'`).
2. **Import Recomputation (`src/storage/serialization.ts`):** Recomputes deterministic `evaluation` on import from `caseSnapshot` (or matching dataset version) and surfaces status diffs as `Import Notices`. Historical runs from older dataset versions without a `caseSnapshot` are preserved without silent reinterpretation. Invalid imports return field-level errors and leave existing state untouched.
3. **Non-Destructive `localStorage` Recovery (`src/storage/localStore.ts`, `src/hooks/useEvaluationStore.ts`):** Validates stored items on load. When JSON parsing or item validation fails, `corruptedRaw` is preserved intact (mount `useEffect` skips overwriting) and `AppShell` displays **Download Raw Corrupted Backup** and **Clear Corrupted Storage** controls.
4. **React Error Boundary (`src/components/common/ErrorBoundary.tsx`):** Wraps `<App />` in `src/main.tsx` with backup download, reload, and reset recovery controls.
5. **Untrusted Rendering & CSV Safety:** Source documents and responses render solely as escaped React text nodes (zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`). `formatCsvCell` escapes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters before RFC-4180 quoting.

---

## 4. Sequential Runner & Provider Adapters

- **Sequential Runner (`src/storage/runnerSession.ts`):** Persists active case list, index, completed run map, and response-signature duplicate guards under `groundcheck_v2_runner_session`, allowing unfinished runs to resume across page reloads.
- **Adapter Visibility (`src/engine/providers.ts`, `ExecutionModeBanner.tsx`):** Surfaces `AVAILABLE_ADAPTERS` in the UI, explicitly distinguishing active `Manual Grok Chat` execution from the unconfigured `Official Grok API Adapter` placeholder (zero frontend API keys).
