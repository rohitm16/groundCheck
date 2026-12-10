# GroundCheck Architecture

GroundCheck is structured as a modular, client-side TypeScript application with strict separation between **pure deterministic evaluation logic**, **benchmark datasets**, **local persistence/serialization**, and **React presentation components**.

---

## 1. Module Boundaries

```text
src/
├── types/        # Pure TypeScript contracts (benchmarks, evaluations, providers)
├── engine/       # Pure deterministic scoring, prompt builder, provider interface (0 DOM deps)
├── data/         # 20 built-in benchmark cases, schema validator, opt-in synthetic fixtures
├── storage/      # localStorage wrapper, JSON bundle validator, formula-safe CSV exporter
├── hooks/        # Hash router (#/route) & reactive evaluation store
└── components/   # Accessible React UI views (Playground, Benchmarks, Results, Methodology)
```

### Dependency Direction
`components/` → `hooks/` → `storage/` & `data/` & `engine/` → `types/`

- `src/engine/` imports **only** from `src/types/`. It has zero imports from `react`, `window`, `document`, `src/data/`, or `src/storage/`. This guarantees the evaluation engine can be reused directly in Node.js tests, a future CLI runner, or a backend API adapter without modification.

---

## 2. Prompt Leakage Boundary

A core invariant of GroundCheck is that the model under evaluation **never sees the answer key**:

- `buildEvaluationPrompt(input: PromptBuildInput)` accepts **only** `{ documents, question }`.
- TypeScript types prevent passing `expectedFacts`, `expectedCitations`, `expectedAbstention`, `evaluationRules`, or `groundTruthNotes` into the prompt builder.
- In `BenchmarksView`, the Ground Truth & Rubric drawer is collapsed by default so human testers are not spoiled while copying prompts to Grok Chat.
- Automated tests in `tests/engine/promptBuilder.test.ts` and `tests/data/benchmarks.test.ts` assert zero leakage of rubric fields across all 20 cases.

---

## 3. Untrusted Input & Safe Rendering

Source documents (especially prompt-injection benchmarks) and pasted LLM responses are treated as **untrusted text**:

1. **Prompt Isolation:** `buildEvaluationPrompt` wraps documents inside `<source_documents>...</source_documents>` with explicit system-style instructions to treat document text strictly as reference data and ignore embedded directives.
2. **XSS Prevention:** All source document contents, prompts, and raw model responses are rendered via React text children inside `<pre>` / `<p>` elements—never via `dangerouslySetInnerHTML` or raw HTML parsers.
3. **Import Validation:** `importBundleFromJson` enforces a 10 MB size cap, safe JSON parsing, `schemaVersion` checking, and field-level validation before hydrating state.
4. **CSV Formula Injection Neutralization:** `formatCsvCell` prefixes values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading single quote (`'`) before RFC-4180 quoting.

---

## 4. Persistence & Static Deployment

- **Persistence:** Evaluation runs and custom cases are stored under versioned `localStorage` keys (`groundcheck_v1_runs`, `groundcheck_v1_custom_cases`) with defensive JSON error handling.
- **Static Deployment:** `vite.config.ts` sets `base: './'` and `useHashRoute.ts` uses hash URLs (`#/playground`, `#/benchmarks`, `#/results`, `#/methodology`), eliminating server-side rewrite requirements on GitHub Pages or other static hosts.
- **WASM Rollup / Pure-JS Tailwind Note:** `package.json` uses `@rollup/wasm-node` via npm `overrides` and Tailwind CSS v3 PostCSS so builds and Vitest execute cleanly even in environments where unsigned native `.node` binaries are restricted by OS application control policies.

---

## 5. Future Official Grok API Adapter Architecture

`src/engine/providers.ts` defines `ModelExecutionAdapter`:

```ts
export interface ModelExecutionAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly mode: 'manual' | 'api';
  readonly isConfigured: boolean;
  readonly description: string;
  execute(request: AdapterExecutionRequest): Promise<AdapterExecutionResponse>;
}
```

- **`manualGrokAdapter`** is active (`mode: 'manual'`, `isConfigured: true`).
- **`futureGrokApiAdapter`** is a typed placeholder (`mode: 'api'`, `isConfigured: false`) that explicitly rejects client-side execution so API keys are never exposed in browser bundles.
- When xAI API credentials are used in a future post-MVP milestone, a local CLI or thin server-side proxy can invoke `buildEvaluationPrompt`, measure real network latency (`latencyMs`), call `evaluateCase`, and emit a `schemaVersion: 1` JSON bundle (`provenance: "api_adapter"`) directly importable into the Results Dashboard.
