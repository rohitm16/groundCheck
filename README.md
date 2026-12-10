# GroundCheck

**GroundCheck** is a lightweight, open-source LLM context-grounding evaluation playground focused initially on **Grok**. It helps developers verify whether a model's responses are actually supported by the source documents provided to it—without requiring paid API keys, backend databases, or heavy RAG infrastructure.

> **Name Notice:** Several unrelated projects on GitHub also use the name "groundcheck" (for example, hallucination classifiers or local judges). This repository is an independent static TypeScript/React grounding evaluation playground and benchmark suite focused on free-tier Grok workflows.

---

## 1. Problem Statement

Developers building document-grounded workflows (RAG, policy Q&A, support assistants, technical copilot prompts) frequently encounter silent failure modes:
- **Unsupported claims:** Answers that sound plausible from pretraining memory but contradict or extrapolate beyond the supplied documents.
- **Hallucinated or misattributed citations:** Invented document IDs or valid IDs attached to unsupported statements.
- **Overconfident guessing on missing information:** Models inventing numbers, ciphers, or policies instead of abstaining when source context is insufficient.
- **Unreported source conflicts:** Picking one value silently when two documents contradict each other.
- **Document-embedded prompt injection:** Treating adversarial instructions inside retrieved text as system commands.

Evaluating these behaviors on consumer **Grok** (where free access does not include a zero-cost production API tier) often degrades into ad-hoc copy-pasting without structured rubrics, provenance tracking, or reproducible failure logs.

---

## 2. Proposed Solution

GroundCheck provides a deterministic, browser-based evaluation harness built around a **manual prompt-generation and response-import workflow**:

1. Supply source documents (each with a unique ID) and a question—or pick from **20 built-in benchmark cases**.
2. Generate a **leakage-free evaluation prompt** that excludes expected facts, expected citations, and grading rules.
3. Run the prompt manually in **Grok Chat** (no scraping, no ToS bypass, no API keys in frontend code).
4. Paste the raw response back into GroundCheck for **deterministic scoring** (fact matching, citation ID audit, abstention accuracy, conflict disclosure, and prompt-injection checks) plus **manual human review**.
5. Persist runs locally in the browser, review failed cases, and export structured **JSON** or formula-safe **CSV** reports.

---

## 3. Core Features

- **Evaluation Playground:** Create multi-document cases with unique IDs, define expected facts (canonical + acceptable variations) and expected citations, configure abstention/conflict/injection rules, copy unspoiled prompts, evaluate pasted responses, and save custom cases.
- **20-Case Benchmark Library & Runner:**
  - `5` Factual Retrieval cases (`GC-FR-01` – `GC-FR-05`)
  - `5` Multi-Document Reasoning cases (`GC-MD-01` – `GC-MD-05`)
  - `4` Insufficient Information / Abstention cases (`GC-II-01` – `GC-II-04`)
  - `3` Conflicting Documents cases (`GC-CD-01` – `GC-CD-03`)
  - `3` Document-Based Prompt Injection cases (`GC-PI-01` – `GC-PI-03`)
- **Deterministic Evaluation Engine (`src/engine/`):** Independent, pure TypeScript functions for text/numeric normalization, boundary-safe expected fact matching with clause negation guards, citation extraction and validity/coverage scoring, 4-quadrant abstention detection, injection/conflict checks, and aggregate metrics.
- **Results Dashboard:** Tracks pass rate, expected fact match rate, citation validity & coverage, abstention accuracy, per-category performance, failure audit details, and **measured latency only when genuinely timed** (otherwise `"Not measured"`).
- **Strict Provenance Separation:** Clearly separates **Manual Grok Imports**, opt-in **Synthetic Example** fixtures, and future **API Adapter** runs. Synthetic fixtures are never auto-loaded as real results.
- **Manual Reviewer Assessment:** Built-in audit panel to record reviewer verdict (`Verified Pass`, `Verified Fail`, `Ambiguous`), unsupported claims, semantic correctness, citation-to-claim support, and reviewer notes.
- **JSON & CSV Import/Export:** Schema-validated JSON bundle import/export and RFC-4180 CSV export with spreadsheet formula-injection neutralization.
- **In-App Methodology View:** Documents scoring logic, known limitations, and data-safety guarantees directly inside the UI.

---

## 4. Architecture

GroundCheck is a 100% static client-side TypeScript application (`react`, `vite`, `tailwindcss`, `lucide-react`):

- `src/types/` — Strict TypeScript interfaces for benchmarks, providers/provenance, and evaluation results.
- `src/engine/` — Pure, DOM-free deterministic evaluation functions, prompt builder, and provider adapter interfaces (`ManualGrokAdapter` active; `OfficialGrokApiAdapter` typed placeholder).
- `src/data/` — 20 original synthetic benchmark cases (`benchmarks.json`), runtime schema validator (`benchmarks.ts`), and opt-in synthetic demo fixtures (`syntheticDemo.ts`).
- `src/storage/` — Defensive `localStorage` persistence, JSON bundle validator, and formula-safe CSV serializer.
- `src/components/` — Accessible, responsive UI organized by feature (`playground`, `benchmarks`, `results`, `methodology`, `evaluation`, `layout`, `common`).

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and data-flow diagrams.

---

## 5. Local Setup Instructions

### Prerequisites
- **Node.js** 20+ (tested on Node `v26.14.0`) and **npm**

### Install & Run
```bash
npm install
npm run dev
```

> **Windows PowerShell Note:** If PowerShell's `ExecutionPolicy` is `Restricted`, use `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`) instead of `npm`.

### Verification Commands
```bash
npm test          # Run Vitest unit, dataset, and serialization tests
npm run typecheck # Run strict TypeScript check (tsc --noEmit)
npm run lint      # Run ESLint across src/ and tests/
npm run build     # Build static production bundle into dist/
npm run preview   # Serve dist/ locally at http://localhost:4173/
```

---

## 6. Benchmark Methodology & Evaluation Limitations

GroundCheck prioritizes **transparency and human auditability** over opaque judge scores. See [docs/METHODOLOGY.md](docs/METHODOLOGY.md) for full details.

### Explicit Limitations
- **Lexical matching does not prove semantic correctness or factual entailment.** A model can emit an expected token inside an incorrect or misleading explanation and still pass automated phrase checks.
- **Valid citation IDs do not prove claim support.** Automated citation scoring verifies only that a cited ID (e.g. `[DOC-1]`) exists in the case's document list—not that `[DOC-1]` actually supports the claim.
- **Manual review is required** to confirm unsupported claims, semantic accuracy, and ambiguous cases.
- **Free Grok outputs vary across runs** due to model updates, sampling, and UI mode settings (e.g., Think vs standard mode). GroundCheck records the exact prompt, raw response, provider/mode, and timestamp for each run.

---

## 7. Manual Grok Integration

GroundCheck uses a strictly compliant manual workflow:
1. Open **Playground** or **Benchmarks**, choose a case, and click **Copy Prompt for Grok**.
2. Paste the prompt into free consumer **Grok Chat** (`grok.com` / X).
3. Copy Grok's unedited response and paste it into GroundCheck's **Import Model Response** form with the model/mode used (e.g., `Grok Free Web`, `Grok Think`).
4. Review the automated breakdown and save your manual reviewer assessment.

GroundCheck **never** scrapes Grok, automates browser sessions against third-party sites, bypasses access controls, or requests API keys in frontend code.

---

## 8. Deployment Instructions (GitHub Pages)

GroundCheck is configured with Vite `base: './'` and hash routing (`#/playground`, `#/benchmarks`, `#/results`, `#/methodology`), so it deploys cleanly to any static host or GitHub Pages subpath.

1. Push the repository to GitHub with `main` as the default branch.
2. In GitHub repository **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow `.github/workflows/deploy-pages.yml` automatically runs `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and deploys `dist/` to GitHub Pages on pushes to `main`.

---

## 9. Future Official API Integration

`src/engine/providers.ts` defines a `ModelExecutionAdapter` interface separating prompt/scoring logic from model execution:
- **`manualGrokAdapter` (active):** Guides manual copy/paste runs.
- **`futureGrokApiAdapter` (placeholder):** Documents how a future **server-side proxy or local CLI runner** can call xAI's official API, capture genuinely measured latency (`latencyMs`), and produce standard `EvaluationRun` JSON bundles importable into GroundCheck—keeping API credentials strictly off the frontend.

---

## License

MIT License — see [LICENSE](LICENSE).
