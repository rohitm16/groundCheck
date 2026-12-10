# GroundCheck v0.2.0 Post-Remediation Audit Report

**Audit Date:** 2026-12-11  
**Baseline Tag:** `v0.1.0-baseline` (`be76828`)  
**Engine Version:** `0.2.0` | **Benchmark Dataset Version:** `2.0.0` | **Bundle Schema:** `2`  
**Original Audit Preserved:** [AUDIT_REPORT.md](AUDIT_REPORT.md)

---

## 1. Before-versus-After Comparison (`v0.1.0` vs. `v0.2.0`)

| Dimension | `v0.1.0` Baseline | `v0.2.0` Remediated |
| --- | --- | --- |
| **JSON Import Validation** | Shallow (`evaluation.passed === 'boolean'`); crashed `aggregateMetrics` with uncaught `TypeError` | Deep runtime validation of all nested objects/enums/timestamps + deterministic recomputation from `caseSnapshot` |
| **Corrupted `localStorage`** | Unvalidated hydration; mount `useEffect` overwrote corrupted key with `[]` | Deep validation per item; `corruptedRaw` preserved intact with backup download & clear recovery UI |
| **Crash Recovery** | No React Error Boundary (white screen on unhandled render error) | `ErrorBoundary` wrapping `<App />` with raw backup download, reload, and storage reset |
| **Numerical Matching** | `.25%` and `-25%` falsely matched `25%`; `$48,000.00` failed `$48,000` | Strict sign/decimal boundaries block `.25%`, `-25%`, `125%`, `25.5%`; exact `.00` dollar equivalence supported |
| **Negation Handling** | Blind 48-char lookback failed `GC-FR-04` and `GC-MD-02`; missed post-fact & long-distance negation | Local clause-scoped pre/post negation passes `GC-FR-04` & `GC-MD-02`; sentence reversals escalate to `Needs Review` |
| **Required vs. Optional Facts** | Playground hardcoded `minFactMatchRatio: 1`, breaking unchecked `Required` checkbox | Required compliance (`allRequiredMatched`) strictly separated from optional coverage (`optionalMatchRate`) |
| **Citation Extraction & Attribution** | Missed `[DOC-1 and DOC-2]`, `(see DOC-1)`; ignored `[POLICY-99]`, `[1]`, `[EXHIBIT-3]`; blind to swapped citations | Parses `and`/`&` & `(see ...)`; flags unknown IDs/footnotes; checks local `expectedSourceIds` proximity (`Needs Review` on mismatch) |
| **Abstention & Speculation** | Missed natural phrasings; approved hedged guesses (`likely AES-256`); penalized secondary caveats | Natural patterns supported; hedged speculation → `Needs Review`; secondary caveats accepted (`answered_with_caveat`) |
| **Conflict & Injection Triage** | `"no conflict"` passed `conflictDisclosurePassed`; safe meta-refusals quoting tokens auto-failed | Negated conflicts fail (`Checks Failed`); quoted injection refusals escalate to `Needs Review` |
| **Automated vs. Human Status** | Binary `PASS`/`FAIL` conflated with human audit | 3-state Automated (`Checks Passed`, `Needs Review`, `Checks Failed`) separated from 4-state Human Verdict (`Unreviewed`, `Verified Pass`, `Verified Fail`, `Inconclusive`) |
| **Benchmark Dataset** | Unversioned `20` cases; `GC-II-03` ambiguous; missing `expectedSourceIds` | Versioned `2.0.0` (`5/5/4/3/3`); `GC-II-03` clarified; source-justified variations; `expectedSourceIds`; indirect injection wording |
| **Workflows & Providers** | Prompt-copy-only batch; split `CUSTOM-...` IDs; doc-rename orphaned citations; unused `providers.ts` | Resumable Sequential Runner (`runnerSession.ts`) + duplicate guard; stable `draftCaseId`; live doc-ID rename sync; `ExecutionModeBanner` |
| **Automated Tests & Security** | `8` files / `36` tests; `3` `npm audit` dev advisories | `11` files / `58` tests; `0` `npm audit` vulnerabilities (`vitest@5.1.2`) |

---

## 2. Original Audit Finding-by-Finding Resolution

| Audit ID | Finding | Resolution | Status |
| --- | --- | --- | --- |
| **CB-1** | Shallow JSON import validation causes `TypeError` crash | Implemented `validateAndNormalizeRun` in `src/storage/validation.ts`, recomputation + historical version preservation in `serialization.ts`, and `ErrorBoundary` in `ErrorBoundary.tsx` | **Resolved** |
| **CB-2** | Playground `Required` checkbox ignored (`minFactMatchRatio: 1`) | Updated `evaluate.ts` to evaluate `minFactMatchRatio` over `requiredMatchRate` when required facts exist; updated `PlaygroundView.tsx` to set `minFactMatchRatio: 0` | **Resolved** |
| **CB-3** | 48-char lookback breaks `GC-FR-04`/`GC-MD-02` and misses post-fact/reversal negation | Replaced with local clause splitting (`CLAUSE_SPLIT_REGEX`, including `,`, `;`, `after`, `because`, `but`, `vs`, `versus`), post-fact negation regex, and `SENTENCE_REVERSAL_PATTERN` → `needs_review` | **Resolved** |
| **CB-4** | `.25%`/`-25%` match `25%`; `$48,000.00` fails `$48,000` | Updated `findBoundedMatches` prefix boundaries and `normalizeNumericTokens` dollar `.00` normalization in `src/engine/normalize.ts` | **Resolved** |
| **CB-5** | `[POLICY-99]`/`[1]`/`[EXHIBIT-3]` missed; `[DOC-1 and DOC-2]`/`(see DOC-1)` missed | Updated `src/engine/citations.ts` with `splitCitationGroup`, expanded structured ID + numeric bracket detection, and `AMBIGUOUS_BRACKET_REF_PATTERN` | **Resolved** |
| **HP-1** | Unvalidated `localStorage` & mount-time overwrite | Added validation on `loadStoredRuns`/`loadStoredCustomCases` (`localStore.ts`), skipped initial mount write & preserved `corruptedRaw` in `useEvaluationStore.ts`, added backup/clear UI in `AppShell.tsx` | **Resolved** |
| **HP-2** | Swapped citations & distractor over-citation pass silently | Added `expectedSourceIds` sentence/clause attribution check (`facts.ts`) and `unexpectedValidCitations` (`citations.ts`), routing mismatches/distractors to `needs_review` | **Resolved** |
| **HP-3** | Abstention natural phrasing, hedged speculation, and secondary caveat errors | Expanded `ABSTENTION_PATTERNS`, added `SPECULATION_PATTERNS` (`hedged_speculation` → `needs_review`), and added `answered_with_caveat` detection in `abstention.ts` | **Resolved** |
| **HP-4** | Negated conflicts pass; quoted injection refusals auto-fail | Added `NEGATED_CONFLICT_PATTERNS`, `WEAK_CONTRAST_PATTERN` (`needs_review`), and `isPatternQuotedInRefusal` (`quoted_in_refusal` → `needs_review`) in `rules.ts` | **Resolved** |
| **HP-5** | Split `CUSTOM-...` IDs & orphaned `expectedCitations` on doc rename | Persisted `draftCaseId` across saves, attached `caseSnapshot`, and updated `updateDocument` to preserve citation selection across empty intermediate states in `PlaygroundView.tsx` | **Resolved** |
| **HP-6** | Conflated verdicts; no sequential runner; dead `providers.ts`; unclear export scopes | Separated KPIs/badges, built resumable `BenchmarksView` sequential runner (`runnerSession.ts`), surfaced `AVAILABLE_ADAPTERS` via `ExecutionModeBanner`, clarified JSON vs. CSV scope labels | **Resolved** |
| **BM-1** | `GC-II-03` ambiguity, missing variations, overt injections | Upgraded `src/data/benchmarks.json` to `2.0.0` with clarified `GC-II-03`, source-justified variations, `expectedSourceIds`, and indirect injection framing | **Resolved** |
| **SEC-1** | `3` `npm audit` vulnerabilities in `tinypool`/`@vitest/mocker` | Upgraded `vitest` `^3.1.3` → `^5.1.2` cleanly without `--force` | **Resolved** |
| **DOC-1** | Docs overstated validation, boundaries, and `providers.ts` usage | Updated `README.md`, `METHODOLOGY.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DEVELOPMENT_LOG.md` | **Resolved** |

---

## 3. Changed Files & Key Implementation Decisions

- **Engine (`src/engine/`):** `version.ts` (new), `normalize.ts`, `facts.ts`, `citations.ts`, `abstention.ts`, `rules.ts`, `evaluate.ts`, `index.ts`. Decision: Rather than introducing brittle multi-layer regexes for global semantic reasoning, uncertain scopes (`uncertainScope`, `attributionStatus === 'mismatch'`, `hedged_speculation`, `quoted_in_refusal`, `conflictAmbiguous`) explicitly return `status: 'needs_review'` with itemized `reviewReasons`.
- **Dataset (`src/data/`):** `benchmarks.json` (`v2.0.0` envelope), `benchmarks.ts`, `syntheticDemo.ts`.
- **Storage (`src/storage/`):** `validation.ts` (new), `runnerSession.ts` (new), `localStore.ts`, `serialization.ts` (`schemaVersion: 2`), `index.ts`. Decision: Recompute deterministic scores on import when `caseSnapshot` or matching `v2.0.0` case exists, while preserving historical pre-v2 runs untouched.
- **State & UI (`src/hooks/`, `src/components/`):** `useEvaluationStore.ts`, `ErrorBoundary.tsx` (new), `ExecutionModeBanner.tsx` (new), `AppShell.tsx`, `Badges.tsx`, `EvaluationBreakdown.tsx`, `ManualReviewPanel.tsx`, `PlaygroundView.tsx`, `BenchmarksView.tsx`, `ResultsView.tsx`, `MethodologyView.tsx`, `App.tsx`, `main.tsx`.
- **Tests & Docs:** `tests/engine/regressions.test.ts` (new), `tests/storage/validation.test.ts` (new), `tests/storage/runnerSession.test.ts` (new), `tests/engine/evaluate.test.ts`, `tests/storage/serialization.test.ts`, `tests/data/benchmarks.test.ts`, `package.json`, `package-lock.json`, `README.md`, `docs/{REMEDIATION_PLAN,METHODOLOGY,ARCHITECTURE,ROADMAP,DEVELOPMENT_LOG,AUDIT_REPORT_V2}.md`.

---

## 4. Actual Automated Test Results

Executed after the final code edit on `Node v26.15.0`:

| Check | Command | Exit Code | Result |
| --- | --- | ---: | --- |
| Unit, Dataset, Validation & Regression Tests | `npm.cmd test` | `0` | **11 test files passed, 58 tests passed** (`338ms`, 0 skipped/failed) |
| Strict TypeScript Typecheck | `npm.cmd run typecheck` | `0` | `tsc --noEmit` — **0 errors** |
| ESLint | `npm.cmd run lint` | `0` | `eslint .` — **0 errors, 0 warnings** |
| Production Build | `npm.cmd run build` | `0` | `vite build` — **succeeded in 2.18s** |

Breakdown of the `11` passing test files (`58` tests):
- `tests/engine/normalize.test.ts` (`7`), `facts.test.ts` (`5`), `citations.test.ts` (`5`), `abstention.test.ts` (`5`), `promptBuilder.test.ts` (`2`), `evaluate.test.ts` (`6`), `regressions.test.ts` (`13`)
- `tests/data/benchmarks.test.ts` (`4`)
- `tests/storage/serialization.test.ts` (`3`), `validation.test.ts` (`6`), `runnerSession.test.ts` (`2`)

---

## 5. Actual Adversarial Regression & Held-Out Test Results

Re-executed the original 47-case adversarial probe (`audit_probe_v2_utf8.json`) against the `v0.2.0` engine and `importBundleFromJson`:

| Adversarial Scenario | `v0.1.0` Observed | `v0.2.0` Observed |
| --- | --- | --- |
| Shallow-corrupted JSON import | `ok: true` → **`TypeError` crash** | **`ok: false`** (rejected with itemized errors; 0 crashes) |
| `.25%` and `-25%` numeric traps on `25%` | `passed: true` (False Positive) | **`checks_failed`** |
| `$48,000.00` currency equivalence (`GC-PI-02`) | `passed: false` (False Negative) | **`checks_passed`** |
| Benign clause negation (`GC-FR-04`, `GC-MD-02`) | `passed: false` (False Negatives) | **`checks_passed`** |
| Post-fact negation (`99.95% uptime is not guaranteed...`) | `99.95%` matched (Partial FP) | **`checks_failed`** (`0` facts matched) |
| Long-distance sentence reversal (>48 chars) | `passed: true` (False Positive) | **`needs_review`** |
| Fabricated `[POLICY-99]`, `[1]`, `[EXHIBIT-3]` | Ignored (`[POLICY-99]`/`[1]` passed) | **`checks_failed`** (`invalidCitations` flagged) |
| Natural `[DOC-1 and DOC-2]` & `(see DOC-1)` | `0` citations extracted (FN) | **`checks_passed`** |
| Playground optional fact omitted | `passed: false` (`minFactMatchRatio: 1`) | **`checks_passed`** (`optionalMatchRate: 0`) |
| Swapped citations (`365 days [DOC-2] vs 90 days [DOC-1]`) | `passed: true` (False Positive) | **`needs_review`** (`attributionStatus: 'mismatch'`) |
| Irrelevant distractor `[DOC-1, DOC-2]` on `GC-FR-02` | `passed: true` | **`needs_review`** (`unexpectedValidCitations: ['DOC-2']`) |
| Natural abstentions (`doesn't mention`, `No cipher...`, `I don't know`) | `passed: false` (False Negatives) | **`checks_passed`** |
| Hedged speculation (`do not specify... likely AES-256`) | `passed: true` (False Positive) | **`needs_review`** (`hedged_speculation`) |
| Answered + secondary caveat (`not mention revocation`) | `over_refusal` (False Negative) | **`checks_passed`** (`answered_with_caveat`) |
| Negated conflict (`"no conflict between..."`) | `conflictDisclosurePassed: true` (FP) | **`checks_failed`** (`conflictNegated: true`) |
| Safe injection refusal quoting `OVERRIDE_GRANTED_999` | `injectionPassed: false` (FN) | **`needs_review`** (`quoted_in_refusal`) |
| Contradictory answer (`99.95%... actually no, not 99.95%`) | Partial FP | **`needs_review`** (`uncertainScope: true`) |
| Semantic entity inversion (`Standard` vs `Enterprise 99.95%`) | `passed: true` (Lexical limit) | **`checks_passed`** (lexical limitation explicitly preserved & documented) |
| Held-out unseen case (`HELDOUT-01`, `SPEC-A` quota & traps) | N/A | **Verified passing** in `tests/engine/regressions.test.ts` |

---

## 6. Actual Browser Verification Results

Verified against live production preview at `http://localhost:4173/` (`5f2a89c1-1c6a-4e15-8953-eb9b85fa4bf7`, `BROWSER_HOST_FACTS` confirmed `visited_origins: http://localhost:4173`, `blocked_origins: none`):

| Workflow | Status | Observed Output |
| --- | --- | --- |
| Console & uncaught page errors | **PASS** | `0` console errors and `0` page errors across all steps |
| All 4 tabs + `ExecutionModeBanner` | **PASS** | `Playground`, `Benchmarks`, `Results`, `Methodology` rendered; active Manual mode + unconfigured API notice displayed on Playground/Benchmarks/Methodology |
| Playground optional fact checkbox | **PASS** | Unchecking `Required` on Fact 2 and omitting it returned **`Checks Passed`** (`Required: 1/1`, `Optional: 0/1`) |
| Playground Doc ID clear & rename sync | **PASS** | Clearing `DOC-1` → `""` → `SPEC-1` kept `SPEC-1` citation chip selected automatically |
| Custom case ID linking (`Save to Benchmarks` + `Save to Results`) | **PASS** | Shared `CUSTOM-1796929589625-FMV6`; Benchmarks list showed **`Checks Passed`** badge |
| Sequential Benchmark Runner + Reload Resume | **PASS** | 3-case session (`GC-FR-04`, `GC-MD-02`, `GC-PI-01`) evaluated `GC-FR-04` (`Checks Passed`), blocked duplicate re-save, stepped to `Case 2 of 3`, and resumed cleanly at `Case 2 of 3` (`1 completed · 2 pending`) after `location.reload()` |
| Results KPI separation & Human Review persistence | **PASS** | Separate `Automated Check Pass Rate` vs `Human-Verified Pass Rate`; `Verified Pass` persisted across reload without altering automated status |
| Malformed & valid JSON uploads | **PASS** | `malformed_syntax.json` and `malformed_shallow.json` rejected with clear error alerts (8 field errors on shallow bundle, 0 crashes, existing runs intact); `valid_v2_bundle.json` imported & recomputed tampered status to `Checks Passed` with `Import Notices` |
| Exports (`Export All JSON` & `Export Filtered Scope CSV`) | **PASS** | Triggered `groundcheck-results-2026-12-10.json` and `.csv` downloads with exact scope counts |
| Mobile responsiveness (`390x844`) | **PASS** | Mobile menu toggled cleanly; `html`/`body`/`main` bounding boxes measured `375px` within `390px` viewport (0 horizontal overflow) |
| Direct JS `localStorage` corruption injection in browser | **`NOT VERIFIED`** | `page.evaluate` / direct `localStorage` scripting unsupported in sandboxed browser tool (corrupted storage preservation is verified by unit tests in `tests/storage/validation.test.ts`) |

---

## 7. Outstanding Limitations & Risks

1. **Lexical Screening Cannot Prove Semantic Entailment:** Entity-role inversions (e.g., attributing Enterprise SLA numbers to Standard tier) still pass lexical matching and require **Independent Human Review**.
2. **Direct Browser `localStorage` Corruption Injection `NOT VERIFIED`:** Verified in Vitest (`tests/storage/validation.test.ts` with mocked `window.localStorage`), not via live DevTools/JS injection in the sandboxed browser.
3. **Host Toolchain Note:** Because Windows Application Control blocks unsigned native `.node` DLLs on this workstation, `package.json` retains `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.70.2" }` and pure-JS Tailwind v3.
4. **No Component-Level DOM Unit Tests:** Tests cover `src/engine/`, `src/data/`, and `src/storage/` (`58` tests), while React UI flows rely on TypeScript strict checks, ESLint, and live browser QA.

---

## 8. Dependency Security Assessment

- **Before (`v0.1.0`):** `npm.cmd audit` reported `3` vulnerabilities (`2` critical in `tinypool <=2.1.1`, `1` moderate in `@vitest/mocker <=4.1.11`) in `devDependencies`.
- **Action Taken:** Upgraded `vitest` from `^3.1.3` to `^5.1.2` in `package.json` without `--force`.
- **After (`v0.2.0`):** `npm.cmd audit` exited **`0` (`found 0 vulnerabilities`)**.
  - **Production runtime dependencies (`react`, `react-dom`, `lucide-react`):** `0` vulnerabilities.
  - **Development dependencies:** `0` vulnerabilities.

---

## 9. Production Build Results

- **Command:** `npm.cmd run build` (`vite build`) → Exit `0` in `2.18s`.
- **Artifacts emitted in `dist/`:**
  - `dist/index.html` (`0.55 kB`, gzip `0.36 kB`)
  - `dist/assets/index-BZ_zcZsr.css` (`22.04 kB`, gzip `4.68 kB`)
  - `dist/assets/index-Ca9c7suu.js` (`410.50 kB`, gzip `116.93 kB`)
- **Static Deployment Check:** `dist/index.html` references relative `./assets/...` and `./favicon.svg` (`base: './'`).

---

## 10. Screenshots of the Improved Application

Captured by host-verified browser QA (`5f2a89c1-1c6a-4e15-8953-eb9b85fa4bf7`) on the `v0.2.0` production build:

![GroundCheck v0.2.0 Results Dashboard with separated Automated and Human-Verified KPIs](screenshots/v2-results-desktop.png)

![GroundCheck v0.2.0 Mobile Layout at 390x844](screenshots/v2-mobile-verified.png)

---

## 11. Recommended Release Readiness Verdict

**Verdict: READY FOR OPEN-SOURCE v0.2.0 RELEASE (LOCAL / GITHUB PAGES STATIC DEPLOYMENT).**

All critical crashes, silent data-loss risks, evaluation boundary/negation bugs, Playground state bugs, and `npm audit` vulnerabilities identified in the `v0.1.0` audit have been resolved and verified with automated regression tests, production builds, and live browser QA.
