# GroundCheck

**GroundCheck** (`v0.2.1`) is a lightweight, open-source LLM context-grounding evaluation playground focused initially on **Grok**. It helps developers evaluate whether a model's answers are supported by the source documents provided to it—without paid API keys, backend databases, or heavy RAG infrastructure.

> **Name Notice:** Several unrelated repositories on GitHub also use the name "groundcheck". This project is an independent static TypeScript/React grounding evaluation playground and benchmark suite focused on free-tier Grok workflows.

---

## 1. Problem Statement

Developers building document-grounded workflows (RAG, policy Q&A, support assistants, technical copilots) encounter recurring grounding failures:
- **Unsupported claims & swapped attributions:** Confident answers that contradict supplied sources or mix up entity conditions.
- **Hallucinated or misattributed citations:** Fabricated document IDs or valid IDs attached to the wrong claim.
- **Unwarranted guessing on missing context:** Inventing specifications instead of abstaining when source evidence is absent.
- **Silent resolution of source conflicts:** Picking one value without disclosing contradictory documents.
- **Document-embedded prompt injection:** Treating adversarial instructions inside retrieved text as commands.

Evaluating these behaviors on consumer **Grok** (where free access does not include a zero-cost production API tier) often lacks reproducible prompts, deterministic screening, provenance separation, and human audit trails.

---

## 2. Proposed Solution

GroundCheck pairs **deterministic first-pass lexical screening** with **independent human verification** around a manual Grok Chat workflow:

1. Author custom documents in **Playground** or select from **20 built-in benchmark cases (Dataset `v2.1.0`)**.
2. Generate a **leakage-free evaluation prompt** excluding expected facts, citations, and grading rules (explicitly allowing logical deductions and arithmetic supported by `<source_documents>` while prohibiting outside knowledge).
3. Run the prompt manually in **Grok Chat** (no scraping, no ToS bypass, no API keys in frontend code).
4. Paste the raw response into GroundCheck—individually or via the **resumable Sequential Benchmark Runner**—for deterministic screening (`Checks Passed`, `Needs Review`, `Checks Failed`).
5. Record an **Independent Human Reviewer Verdict** (`Unreviewed`, `Verified Pass`, `Verified Fail`, `Inconclusive`) without overwriting automated logs, and export **JSON** or formula-safe **CSV** reports.

---

## 3. Core Features

- **Evaluation Playground:** Multi-document editor with unique ID checks, automatic `expectedCitations` sync on document ID renames, independent **Required vs. Optional** expected facts, stable custom case IDs shared between *Save to Benchmarks* and *Save to Results*, leakage-free prompt generation, and inline audit.
- **Benchmark Library & Sequential Runner (Dataset `v2.1.0`):**
  - `5` Factual Retrieval cases (`GC-FR-01` – `GC-FR-05`)
  - `5` Multi-Document Reasoning cases (`GC-MD-01` – `GC-MD-05`)
  - `4` Insufficient Information / Abstention cases (`GC-II-01` – `GC-II-04`)
  - `3` Conflicting Documents cases (`GC-CD-01` – `GC-CD-03`)
  - `3` Document-Based Prompt Injection cases (`GC-PI-01` – `GC-PI-03`)
  - Persistent **Sequential Evaluation Session** (`Select Filtered` / checkboxes → `Start Sequential Run` → Copy prompt → Paste response → Evaluate & Save with duplicate-save protection → `Previous` / `Next` → resume across browser reloads).
- **Deterministic First-Pass Engine (`v0.2.1` in `src/engine/`):**
  - Strict numeric/sign/decimal/currency boundary matching (`.25%`, `-25%`, `- 25%`, `125%`, `25.5%` do not match `25%`; `$48,000` rejects wrong currency `€48000`; exact `$48,000` ↔ `$48,000.00` equivalence).
  - Local clause-scoped pre/post negation handling with `Needs Review` escalation on uncertain sentence-level reversals or contradictions.
  - Citation parsing (`[DOC-1]`, `[DOC-1, DOC-2]`, `[DOC-1 and DOC-2]`, `(see DOC-1)`), unknown ID detection (`[POLICY-99]`, `[1]`, `[EXHIBIT-3]`), ambiguous bracket flagging (`[Section 2]`), and sentence-level `expectedSourceIds` attribution proximity checks.
  - Abstention mode classification (`full_abstention`, `mixed_abstention_and_claim` → `Needs Review`, `hedged_speculation` → `Needs Review`, `answered_with_caveat`, `over_refusal`, `missed_abstention`).
  - Conflict negation detection (`"no conflict"` fails) and quoted-injection-refusal escalation (`Needs Review`).
- **Results Dashboard (Automated vs. Human Metrics Separated):**
  - Displays **Automated Check Pass Rate**, **Human-Verified Pass Rate (Conclusive)** (`verified_pass / (verified_pass + verified_fail)`, or `N/A`), **Manual Review Coverage**, **Required vs. Optional Fact Match**, **Citation Validity & Coverage**, **Abstention Accuracy**, and **Measured Latency** (shown only when genuinely timed; otherwise `"Not measured"`).
  - Strict provenance separation (`Manual Grok Import`, opt-in `Synthetic Example`, reserved `API Adapter`).
- **Crash Safety & Deep Storage Validation:**
  - Deep runtime validation (`src/storage/validation.ts`) for JSON imports (`schemaVersion` 1 & 2) and `localStorage`, deterministic recomputation from `caseSnapshot` on import, historical benchmark version preservation, non-destructive corrupted-storage recovery banner, and a React `ErrorBoundary`.
  - Clearly labeled exports: **Export All (JSON)** vs. **Export Filtered Scope (CSV)** with RFC-4180 + spreadsheet formula-injection neutralization.

---

## 4. Architecture

GroundCheck is a 100% static client-side TypeScript application (`react`, `vite`, `tailwindcss`, `lucide-react`):

- `src/types/` — Domain types for benchmarks (`v2.1.0` envelope + `expectedSourceIds`), automated vs. human verdicts, and provider adapters.
- `src/engine/` — Pure, DOM-free evaluation engine (`v0.2.1`), prompt builder, and `AVAILABLE_ADAPTERS` (`manualGrokAdapter` active; `futureGrokApiAdapter` unconfigured placeholder surfaced via `ExecutionModeBanner`).
- `src/data/` — Versioned benchmark dataset (`benchmarks.json` `v2.1.0`), full runtime validator (`validateBenchmarkCase`), and opt-in synthetic demo fixtures.
- `src/storage/` — Deep runtime validation, JSON recomputation/import & CSV serialization, `localStorage` corruption recovery, and sequential runner session persistence.
- `src/components/` — Accessible, responsive views (`Playground`, `Benchmarks`, `Results`, `Methodology`) wrapped in `ErrorBoundary`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and data flow.

---

## 5. Local Setup & Reproducibility

### Prerequisites
- **Node.js** 22+ (verified on Node `v26.15.0`) and **npm**

### Install & Run
```bash
npm install
npm run dev
```

> **Windows PowerShell Note:** If PowerShell `ExecutionPolicy` is `Restricted`, invoke `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd test`, `npm.cmd run preview`).

### Verification Commands
```bash
npm test          # Run Vitest unit, dataset, validation, and regression tests
npm run typecheck # Run strict TypeScript check (tsc --noEmit)
npm run lint      # Run ESLint across src/ and tests/
npm run build     # Build static production bundle into dist/
npm run preview   # Serve dist/ locally at http://localhost:4173/
```

---

## 6. Evaluation Methodology & Known Limitations

See [docs/METHODOLOGY.md](docs/METHODOLOGY.md) for full formulas, status definitions, and dataset `v2.1.0` changelog.

- **Automated screening ≠ semantic entailment:** Lexical matching confirms normalized token presence within local clause boundaries; it cannot guarantee entity-to-value binding (e.g., `"Standard tier guarantees 99.95%"` vs. `"Enterprise tier guarantees 99.95%"`).
- **Citation ID & proximity checks ≠ claim support:** Confirming `[DOC-1]` exists or sits in the same clause does not prove `DOC-1` logically entails the claim.
- **Human verification is required for final quality claims:** Unreviewed runs are never counted as verified passes; uncertain heuristics route to `Needs Review`.
- **Consumer Grok variability:** Free Grok Chat outputs vary across runs and UI modes; GroundCheck stores the exact prompt, raw response, dataset version, engine version, case snapshot, provider/mode, and timestamp.

---

## 7. Manual Grok Integration & Future API Support

1. Open **Playground** or **Benchmarks** (note the **Execution Mode** banner confirming active `Manual Copy / Paste` mode).
2. Copy the leakage-free prompt and run it manually in **Grok Chat**.
3. Paste the unedited output back into GroundCheck and record your **Independent Human Reviewer Verdict**.

GroundCheck **never** scrapes Grok, automates consumer web sessions, or requests API keys in browser code. The `ModelExecutionAdapter` interface in [src/engine/providers.ts](src/engine/providers.ts) reserves `futureGrokApiAdapter` (`isConfigured: false`) for a future local CLI or server-side proxy that can call official xAI APIs without exposing credentials in frontend bundles.

---

## 8. Deployment (GitHub Pages)

`vite.config.ts` sets `base: './'` and `useHashRoute.ts` uses hash URLs (`#/playground`, `#/benchmarks`, `#/results`, `#/methodology`) for subpath compatibility.

1. Push the repository to GitHub with `main` as the default branch.
2. Under **Settings → Pages**, select **GitHub Actions** as the source.
3. `.github/workflows/deploy-pages.yml` runs lint, typecheck, tests, Vite build, and deploys `dist/` automatically.

---

## License

MIT License — see [LICENSE](LICENSE).
