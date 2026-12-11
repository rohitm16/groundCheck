# GroundCheck Roadmap

## Completed — `v0.1.0` (Initial MVP & Audit)
- Pure deterministic evaluation engine, 20 seed cases (`5/5/4/3/3`), React/Tailwind dashboard, manual Grok workflow, JSON/CSV export, GitHub Actions CI & Pages deployment, and independent technical audit (`docs/AUDIT_REPORT.md`).

## Completed — `v0.2.0` (Remediation & Hardening Release)
- Deep runtime validation for JSON imports and `localStorage`, recomputation from `caseSnapshot` on import, historical dataset version preservation, corrupted-storage non-destructive recovery, and React `ErrorBoundary`.
- Engine correctness fixes: strict numeric prefix/decimal boundaries, exact currency `.00` equivalence, local clause-scoped negation, independent Required vs. Optional facts, expanded citation extraction + unknown ID detection + `expectedSourceIds` attribution checks, natural/hedged/caveat abstention handling, negated conflict checks, and quoted injection refusal triage.
- Three-state Automated Screening (`Checks Passed`, `Needs Review`, `Checks Failed`) cleanly separated from four-state Human Verdicts (`Unreviewed`, `Verified Pass`, `Verified Fail`, `Inconclusive`).
- Benchmark Dataset `v2.0.0` (clarified `GC-II-03`, source-justified variations, `expectedSourceIds`, indirect injection framing).
- Persistent Sequential Benchmark Runner with duplicate-save protection, custom case ID linking, doc-ID rename citation sync, export scope labels, `ExecutionModeBanner`, and `vitest@5.1.2` upgrade (`0` audit vulnerabilities).

## Completed — `v0.2.1` (Release Patch & Grok Fast Pilot Archive)
- Complete runtime schema validation in `validateBenchmarkCase` (`forbiddenPatterns` element validation, optional fields, `[0, 1]` ratio bounds, unique fact/custom-case IDs) and guarded JSON import recomputation.
- Currency-aware numeric boundaries (`GC-PI-02` unitless `"48000"` removed) and spaced unary negative-sign normalization (`- 25%` → `-25%`), conservative `mixed_abstention_and_claim` triage, clarified `GC-CD-01`–`03` scopes (`Dataset v2.1.0`), supported deductions/calculations in `buildEvaluationPrompt`, and conclusive-only `humanVerifiedPassRate` (`verified_pass / (verified_pass + verified_fail)`).
- Archived the untouched 20-case Grok Fast pilot baseline (`results/grok-fast-v2.1.0/`).

---

## Post-MVP Milestones

### Milestone 1 — Local CLI Runner & Official Grok API Adapter (Optional)
- Node.js CLI implementing `ModelExecutionAdapter` (`src/engine/providers.ts`) for users with official xAI API credentials, capturing genuine network latency and exporting `schemaVersion: 2` JSON bundles importable into GroundCheck.

### Milestone 2 — Expanded Benchmark Packs & Multi-Run Comparison
- Additional domain-specific benchmark packs (tabular financial QA, temporal policy revisions, code/API diffs) and side-by-side comparison across Grok modes or model versions.

### Milestone 3 — Component & E2E Test Harness
- Add React Testing Library (`jsdom`) component tests and automated Playwright end-to-end tests in CI covering file uploads, corrupted storage recovery banners, and sequential runner workflows.
