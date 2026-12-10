# GroundCheck Roadmap

## Completed — v0.1.0 (MVP)
- Pure deterministic TypeScript evaluation engine (`normalize`, `facts`, `citations`, `abstention`, `rules`, `promptBuilder`, `evaluate`).
- 20 original synthetic benchmark cases across 5 categories (`5/5/4/3/3`).
- React + TypeScript + Tailwind CSS dashboard (`Playground`, `Benchmarks`, `Results`, `Methodology`).
- Manual Grok prompt-copy and response-import workflow (zero scraping, zero frontend API keys).
- Strict provenance separation (`manual_import`, opt-in `synthetic_example`, reserved `api_adapter`).
- Manual reviewer assessment workflow for semantic correctness and unsupported claims.
- Validated JSON bundle import/export and formula-safe CSV export.
- GitHub Actions CI (`lint`, `typecheck`, `test`, `build`) and GitHub Pages static deployment workflow.

---

## Post-MVP Milestones

### Milestone 1 — Local CLI Runner & Official Grok API Adapter (Optional)
- Add a lightweight Node.js CLI (`groundcheck-cli`) implementing `ModelExecutionAdapter` (`src/engine/providers.ts`) for developers who acquire paid xAI API access.
- Measure genuine end-to-end API latency (`latencyMs`) and export `schemaVersion: 1` JSON bundles (`provenance: "api_adapter"`) directly viewable in the static Results Dashboard.
- Support multi-model comparison (e.g., Grok vs other OpenAI-compatible endpoints) using the exact same deterministic scoring engine.

### Milestone 2 — Expanded Public Benchmark Suites
- Expand beyond 20 seed cases with domain-specific packs (financial tables, legal clauses, multi-hop code/API changelogs, subtle temporal contradictions).
- Publish community-contributed, reproducible Grok evaluation result bundles (`manual_import`) with full manual reviewer audits.

### Milestone 3 — Enhanced Audit & Reporting
- Side-by-side diff view comparing two runs of the same case (e.g., standard Grok vs Grok Think, or before/after prompt updates).
- Markdown summary report export alongside JSON and CSV for direct inclusion in GitHub issues or engineering reviews.
