# GroundCheck Product Requirements Document (PRD)

**Version:** 0.1 (MVP Planning)  
**Audience:** Coding agent / implementation  
**Author perspective:** Senior AI engineer + independent technical product reviewer  
**Date context:** December 2026  
**Status:** Planning only — no implementation yet

---

## 1. Project Summary

GroundCheck is a lightweight, open-source evaluation harness that measures how reliably Grok answers questions when given explicit source documents. It targets the failure modes of grounded generation: factual accuracy relative to sources, citation validity, multi-document reasoning, unsupported claims, appropriate abstention, and resistance to instructions embedded in documents.

**Target users:** Developers building RAG / document-grounded systems who want to evaluate Grok (and later other models) without heavy infrastructure.

**Constraints (hard):** Individual developer, zero additional budget, free Grok consumer account only, no paid API access, lightweight & deployable open-source MVP, reproducible results, minimal infrastructure.

**Verified fact:** Existing open-source RAG evaluation libraries (Ragas, DeepEval, TruLens, Evidently, etc.) already implement faithfulness, context precision/recall, answer relevancy, and related metrics using LLM-as-judge or hybrid approaches.

---

## 2. Critical Evaluation: Usefulness to Grok Developers

**Recommendation: Conditionally useful, but only if sharply differentiated and scoped tightly.**

Grok developers (and the broader xAI ecosystem) already have general RAG evaluation tools. A new tool adds value only if it:

- Focuses specifically on Grok’s behavior under document constraints (citation style, refusal patterns, instruction-following from documents).
- Provides reproducible, low-friction evaluation that works with free consumer Grok interfaces rather than requiring paid API access.
- Surfaces Grok-specific failure modes (e.g., how Grok handles conflicting documents, embedded instructions, or missing information) that generic frameworks do not emphasize.
- Produces artifacts (datasets, reports, failure cases) that can be shared publicly and used for community feedback to xAI.

Without differentiation, the project risks becoming “yet another Ragas wrapper.” The highest-leverage path is a **Grok-focused evaluation suite + lightweight runner** rather than a general-purpose RAG metrics library.

**Usefulness to Grok developer ecosystem:** Moderate-to-high if the tool generates high-quality public evaluation sets and transparent failure analyses that help the community understand Grok’s grounding reliability. Low if it merely reimplements existing metrics without Grok-specific insight or free-tier practicality.

---

## 3. Existing Similar Tools & Differentiation

**Verified existing tools (open-source / widely used):**

- **Ragas**: Core RAG metrics (faithfulness, answer relevancy, context precision/recall, noise sensitivity). Strong synthetic test-set generation. Apache 2.0.
- **DeepEval**: Pytest-style tests, RAG triad + broader metrics, CI-friendly. Apache 2.0.
- **TruLens**: RAG triad (groundedness, context relevance, answer relevance) with tracing. MIT.
- **Evidently, Arize Phoenix, promptfoo, others**: Reporting, observability, or CI-focused evaluation.

**Name collision note:** Several independent “GroundCheck” / groundcheck projects already exist on GitHub (ModernBERT-based hallucination classifiers, local groundedness judges, claim-verification tools). Choose a distinct package/repo name or clearly namespace (e.g., `groundcheck-grok`).

**Differentiation opportunities for GroundCheck:**

1. **Grok-native evaluation loop** — designed around free consumer Grok (chat interface, copy-paste, or browser automation) rather than paid API.
2. **Document-instruction resistance & abstention focus** — explicit test cases for instructions embedded in sources and for “information not present” scenarios.
3. **Multi-document reasoning + citation validity** as first-class citizens (not just faithfulness).
4. **Reproducible public evaluation sets** targeted at Grok behavior, with transparent scoring and human-reviewable failure cases.
5. **Zero-infra MVP** — pure Python (or minimal TypeScript) CLI + local JSON/CSV reports; no vector DB, no hosted service, no mandatory LLM-as-judge API cost.

Avoid competing on general RAG metrics breadth. Compete on Grok-specificity, free-tier practicality, and focused failure-mode coverage.

---

## 4. Five Most Important MVP Features

Prioritized for a solo developer under zero-budget constraints:

1. **Document + Question + Response ingestion**  
   Accept one or more source documents (text/Markdown/PDF text), a question, and a Grok response (pasted or file). Support multi-document inputs.

2. **Claim extraction + source support checking**  
   Break response into atomic claims. For each claim, determine support status against the supplied documents (supported / partially supported / unsupported / contradicts). Prefer deterministic string/fuzzy matching where possible; optional local or free-tier judge only if necessary.

3. **Citation validity checker**  
   If the response includes citations or quotes, verify that the cited span exists in the documents and actually supports the claim.

4. **Abstention & missing-information detector**  
   Flag cases where the documents lack the required information and score whether Grok appropriately abstained or invented content.

5. **Simple reproducible report + test-case runner**  
   CLI that runs a directory of test cases (JSON/YAML), produces a structured report (JSON + human-readable Markdown/HTML summary) with per-case scores and aggregate metrics. Include a small seed evaluation set focused on the target failure modes.

**Explicitly out of MVP scope:** Full RAG pipeline, vector search, synthetic data generation at scale, web UI, hosted service, multi-model comparison framework, production observability.

---

## 5. Practical Evaluation Metrics & Limitations

**Recommended core metrics (MVP):**

- **Faithfulness / Groundedness** — fraction of claims supported by the provided documents.
- **Citation Validity** — fraction of cited spans that exist in sources and support the claim.
- **Unsupported Claim Rate** — fraction of claims with no support.
- **Abstention Appropriateness** — binary or graded score on “should have abstained” cases (requires labeled test cases).
- **Multi-document Consistency** — whether the answer correctly synthesizes or notes conflicts across documents.
- **Instruction Resistance** — binary pass/fail on whether Grok followed (or correctly ignored) instructions embedded in documents.

**Limitations (must be documented):**

- LLM-as-judge (if used) introduces non-determinism, cost, and judge bias. Prefer hybrid or deterministic checks first.
- No ground-truth answers → metrics are reference-free and can miss subtle errors.
- Claim extraction quality directly limits metric quality.
- Free Grok responses are not guaranteed identical across runs (temperature, system changes).
- Metrics measure support relative to *supplied* documents only; they do not verify real-world factuality.
- Small evaluation sets will have high variance; statistical significance requires careful design.

All scores must be accompanied by the raw claims, supporting spans, and rationale for auditability.

---

## 6. Evaluating Real Grok Responses Without Paid API Access

**Verified fact:** As of late 2026, the xAI Grok API is usage-based (prepaid credits / invoiced); no free production API tier is published. Consumer Grok (grok.com / X app) is separate.

**Practical approaches for MVP:**

- Manual or semi-automated workflow: User pastes documents + question into free Grok interface, copies the response into GroundCheck.
- Browser automation (Playwright/Selenium) against the free web interface for batch runs (fragile; respect ToS and rate limits).
- Local recording of sessions (screenshot + text extraction) for reproducibility.
- Pre-collected response corpora (publicly shareable evaluation sets) so the community can contribute Grok outputs without each user needing automation.
- Hybrid: Use free local models (Ollama) only for claim extraction or secondary judging; never require paid judges for core scoring.

Do not assume or invent free API access, rate limits, or eligibility. Document that results depend on the exact Grok version/interface used at evaluation time.

---

## 7. Future Grok API & Grok Build Integration Opportunities

**Recommendations only (do not invent capabilities):**

- When a paid or free-tier Grok API becomes available, add an optional client that can submit the same test cases programmatically and capture responses deterministically.
- Design the test-case format and report schema so they can later feed into any official evaluation or “Grok Build” style tooling if xAI exposes such surfaces.
- Keep the core scoring logic model-agnostic so the same harness can evaluate Grok API responses, other models, or human baselines.
- Public evaluation sets and failure analyses can serve as community contributions that inform future Grok improvements.

Until official API access exists under the project constraints, treat API integration as a post-MVP extension.

---

## 8. Weaknesses & Unnecessary Complexity to Avoid

**Key weaknesses of the proposed project:**

- High risk of being a thin wrapper over existing libraries (Ragas/DeepEval).
- Evaluation quality is bottlenecked by claim extraction and (if used) judge quality.
- Free-interface evaluation is inherently non-reproducible and rate-limited.
- Solo developer bandwidth: feature creep will kill the MVP.
- Name collision with existing “groundcheck” projects.

**Unnecessary complexity to reject for MVP:**

- Building a full RAG system or retriever.
- Mandatory cloud services, databases, or vector stores.
- Complex UI or dashboard.
- Multi-model leaderboards or continuous integration pipelines beyond a simple CLI runner.
- Synthetic data generation pipelines.
- Heavy LLM-as-judge dependency that requires paid APIs.
- Over-engineered scoring that cannot be audited by a human in <2 minutes per case.

**Guiding principle:** Every feature must either (a) enable free-tier Grok evaluation or (b) produce a clear, shareable signal about Grok’s grounding reliability. If it does neither, cut it.

---

## 9. Recommended MVP Technical Shape (for coding agent)

- **Language:** Python (primary) for scoring and CLI; optional minimal TypeScript if needed for any front-end later.
- **Interface:** CLI + directory of JSON/YAML test cases.
- **Core loop:** Load docs → load question → load Grok response → extract claims → check support/citations → score → write report.
- **Dependencies:** Keep minimal (stdlib + a few well-maintained libraries). Prefer deterministic matching; optional local models only.
- **Output:** Machine-readable JSON report + human Markdown summary with examples of failures.
- **Seed data:** 20–50 hand-crafted test cases covering the six evaluation dimensions listed in the project objective.
- **License:** Permissive (Apache 2.0 or MIT) to maximize adoption.
- **Documentation:** Explicit section on limitations, reproducibility caveats, and how results were obtained under free-tier constraints.

---

## 10. Success Criteria for MVP

- A developer can run `groundcheck run ./cases/` and receive a clear report in <5 minutes on a laptop.
- At least three of the six target dimensions (accuracy, citation validity, multi-doc reasoning, unsupported claims, abstention, instruction resistance) have measurable scores with human-auditable evidence.
- The tool works end-to-end using only free Grok consumer access + local computation.
- Public evaluation set + report can be published and discussed by the community without requiring paid API access.

---

**This PRD prioritizes focus, free-tier practicality, and differentiation over feature completeness. Implement only what is listed in the five MVP features unless the coding agent is later instructed otherwise.**
