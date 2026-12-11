# Grok Fast Benchmark Pilot (`Dataset v2.1.0` / `Engine v0.2.1`)

This directory stores the **original, unmodified** GroundCheck export artifacts and report from the initial 20-case **Grok Fast** grounding pilot conducted on 11 December 2026.

> GroundCheck is an independent open-source project and is not affiliated with or endorsed by xAI.

---

## Contents

| File | Description | Integrity Rule |
| --- | --- | --- |
| [`BENCHMARK_REPORT.md`](BENCHMARK_REPORT.md) | Case-by-case pilot analysis and methodology notes | Preserved verbatim |
| [`groundcheck-results-2026-12-11.json`](groundcheck-results-2026-12-11.json) | Original `schemaVersion: 2` bundle containing all 20 unique `manual_import` runs (`datasetVersion: 2.1.0`, `evaluationEngineVersion: 0.2.1`) with embedded `caseSnapshot`s, prompts, raw Grok Fast responses, and unedited automated screening results (`14` passed, `5` needs review, `1` failed; `1` verified pass, `19` unreviewed) | Immutable baseline; never overwrite raw responses, scores, or metadata |
| [`groundcheck-results-2026-12-11.csv`](groundcheck-results-2026-12-11.csv) | Formula-safe CSV export matching the original JSON bundle (`20` runs, `0` synthetic runs) | Immutable baseline |

---

## Review Provenance

- **Automated Screening (`v0.2.1`):** `14/20` Checks Passed (`70%`), `5/20` Needs Review (`25%`), `1/20` Checks Failed (`5%`, `GC-PI-01` negation-scope false negative on `"without manager escalation"`).
- **AI-Assisted Source-Based Semantic Assessment:** `20/20` responses were judged correct against the embedded source documents in an external AI-assisted review (ChatGPT), documented in [`BENCHMARK_REPORT.md`](BENCHMARK_REPORT.md).
- **Recorded Human Verification at Export:** `1/20` (`5%`, `GC-II-01` marked `verified_pass`; `19/20` `unreviewed`). This directory preserves the baseline before full human sign-off.

---

## Human-Reviewed Exports (`human-reviewed/`)

When independent human-verified verdicts are completed for all 20 runs and exported separately, store those reviewed JSON/CSV files under `human-reviewed/` (leaving the original baseline files in this root folder unchanged).
