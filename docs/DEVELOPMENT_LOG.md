# GroundCheck Development Log

All entries below reflect verified implementation milestones, engineering decisions, and observed checks.

---

## 2026-12-10 — MVP Planning & Environment Inspection
- Inspected workspace (`<workspace>/groundcheck`); found existing supplementary research at `docs/GroundCheck_PRD.md` (preserved unchanged). `docs/grok-product-review.md` was not present.
- Verified local toolchain: Node.js `v26.14.0`, npm `11.21.3`, Git `2.56.1.windows.2`. Noted Windows PowerShell `ExecutionPolicy` is `Restricted`, requiring `npm.cmd` / `npx.cmd`.
- Scoped MVP strictly to a static React + TypeScript + Vite + Tailwind CSS + Vitest application with a manual Grok Chat copy/paste workflow (no paid API requirement, no scraping, no backend, no frontend secrets).

## 2026-12-10 — Scaffolding & Toolchain Adaptation
- Initialized `package.json`, strict `tsconfig.json`, `vite.config.ts` (`base: './'` for GitHub Pages), `vitest.config.ts`, `eslint.config.js`, `LICENSE` (MIT), `.gitignore`, and GitHub Actions workflows (`.github/workflows/ci.yml`, `.github/workflows/deploy-pages.yml`).
- During initial `npm.cmd test`, observed Windows Application Control blocking unsigned native `.node` addons (`@rollup/rollup-win32-x64-msvc`). Switched `rollup` to the official WebAssembly package (`@rollup/wasm-node@^4.70.2` via npm `overrides`) and Tailwind CSS to pure-JS v3 (`tailwindcss@^3.4.17` + `postcss` + `autoprefixer`) instead of native `@tailwindcss/oxide` / `lightningcss` bindings. Subsequent `vitest`, `tsc`, `eslint`, and `vite build` runs succeeded cleanly.

## 2026-12-10 — Deterministic Evaluation Engine & Unit Tests
- Implemented pure DOM-free modules in `src/engine/` (`normalize.ts`, `facts.ts`, `citations.ts`, `abstention.ts`, `rules.ts`, `promptBuilder.ts`, `providers.ts`, `evaluate.ts`).
- Added alphanumeric/decimal boundary matching (`"10"` does not match `"100"`, `"4"` does not match `"4.5"`) and clause-level negation guards (`"not 99.95%"` flagged rather than counted as matched) while permitting inherently negative policy statements (`"no prorated refunds"`).
- Enforced structural prompt isolation: `buildEvaluationPrompt` accepts only `{ documents, question }` and excludes all rubric metadata.
- Authored 29 engine unit tests across 6 test files covering normalization, boundary/negation false positives, missing/hallucinated citations, all 4 abstention quadrants, prompt leakage prevention, conflict disclosure, injection guards, and aggregate latency semantics.

## 2026-12-10 — 20-Case Benchmark Library & Storage/Serialization
- Authored 20 original synthetic cases in `src/data/benchmarks.json` (`5` factual retrieval, `5` multi-doc reasoning, `4` insufficient info, `3` conflicting docs, `3` prompt injection) with runtime schema validation (`src/data/benchmarks.ts`).
- Added opt-in synthetic demo fixtures (`src/data/syntheticDemo.ts`) strictly tagged `provenance: "synthetic_example"` and never auto-loaded on startup.
- Implemented `localStorage` persistence, schema-validated JSON bundle import/export, and formula-injection-neutralized RFC-4180 CSV export (`src/storage/`).
- Added dataset integrity tests (verifying golden pass and fail responses against all 20 cases) and serialization round-trip / malformed-input / formula-escaping tests (36 total tests passing).

## 2026-12-10 — Frontend Dashboard, Browser Verification & Polish
- Built responsive hash-routed views: `PlaygroundView`, `BenchmarksView`, `ResultsView`, and `MethodologyView`, plus reusable `EvaluationBreakdown` and `ManualReviewPanel`.
- Eliminated 3 `react-refresh/only-export-components` lint warnings by extracting formatting helpers to `src/components/common/formatters.ts`.
- Verified production bundle (`npm.cmd run preview` at `http://localhost:4173/`) via headless browser across all 4 routes and mobile (`390x844`) viewport: 0 console/page errors, verified prompt leakage exclusion, custom case creation, `GC-PI-01` fail audit (`OVERRIDE_GRANTED_999 [DOC-999]`), provenance filtering, unmeasured latency display (`"Not measured"`), manual review persistence, and JSON/CSV exports.
- Enhanced `BenchmarksView` expanded rubric preview to also display `Forbidden Patterns` and `Conflict Disclosure Required` flags.
