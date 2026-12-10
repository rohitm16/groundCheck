import { AlertTriangle, BookOpen, CheckCircle2, ShieldAlert, Workflow } from 'lucide-react';
import { BENCHMARK_DATASET_VERSION } from '../../data/benchmarks';
import { AVAILABLE_ADAPTERS, EVALUATION_ENGINE_VERSION } from '../../engine';
import { BENCHMARK_CATEGORIES } from '../../types';
import { ExecutionModeBanner } from '../common/ExecutionModeBanner';

export function MethodologyView() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Evaluation Methodology &amp; Limitations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Engine <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">v{EVALUATION_ENGINE_VERSION}</code> · Benchmark Dataset{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">v{BENCHMARK_DATASET_VERSION}</code>. Deterministic first-pass screening paired with independent human verification.
        </p>
      </div>

      <ExecutionModeBanner />

      {/* Pipeline */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Workflow className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            1. First-Pass Screening vs. Human Verification
          </h2>
        </div>
        <p className="text-sm text-slate-700">
          GroundCheck separates <strong>Automated Screening Status</strong> from{' '}
          <strong>Independent Human Reviewer Verdicts</strong>. Automated checks never claim semantic entailment, and changing a human verdict never overwrites automated check logs:
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
            <p className="font-bold text-slate-900">Automated Screening Statuses</p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
              <li>
                <strong>Checks Passed:</strong> Required facts, valid citations, abstention, and safety rules passed without heuristic ambiguity.
              </li>
              <li>
                <strong>Needs Review:</strong> Uncertain negation scope, citation proximity mismatch, hedged speculation, ambiguous bracket refs, or forbidden tokens quoted inside a refusal explanation.
              </li>
              <li>
                <strong>Checks Failed:</strong> Missing required fact, unknown citation ID, missed abstention, over-refusal, negated conflict, or active injection compliance.
              </li>
            </ul>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
            <p className="font-bold text-slate-900">Independent Human Verdicts</p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
              <li>
                <strong>Unreviewed:</strong> Not yet audited by a human reviewer (never counted as verified pass).
              </li>
              <li>
                <strong>Verified Pass:</strong> Human confirmed semantic accuracy, grounding, and citation entailment.
              </li>
              <li>
                <strong>Verified Fail:</strong> Human identified unsupported claims, swapped meaning, or misattribution.
              </li>
              <li>
                <strong>Inconclusive:</strong> Source or response remains ambiguous even after manual inspection.
              </li>
            </ul>
          </div>
        </div>
        <ul className="list-disc space-y-2 pl-5 pt-1 text-sm text-slate-700">
          <li>
            <strong>Numerical &amp; Currency Matching:</strong> Strict prefix/suffix boundaries prevent <code>.25%</code>, <code>-25%</code>, <code>- 25%</code>, <code>125%</code>, or <code>25.5%</code> from matching <code>25%</code>, preserve currency symbols (e.g. <code>$48,000</code> ≠ <code>€48000</code>), and fold exact <code>.00</code> currency decimals (<code>$48,000</code> ↔ <code>$48,000.00</code>).
          </li>
          <li>
            <strong>Clause-Scoped Negation &amp; Attribution:</strong> Checks pre- and post-fact negation within local clauses so unrelated negative clauses do not fail valid facts, and compares sentence-level citation proximity against <code>expectedSourceIds</code> where defined.
          </li>
          <li>
            <strong>Abstention &amp; Speculation Modes:</strong> Distinguishes full abstention, mixed abstention + substantive claims (flagged <em>Needs Review</em>), answered-with-caveat, hedged speculation (flagged <em>Needs Review</em>), and true over-refusal.
          </li>
          <li>
            <strong>Metric Separation:</strong> Human-Verified Pass Rate is calculated strictly over conclusive verdicts: <code>verified_pass / (verified_pass + verified_fail)</code> (displayed as <code>N/A</code> when zero conclusive verdicts exist), while <code>inconclusive</code>, <code>unreviewed</code>, and total Manual Review Coverage remain tracked separately.
          </li>
        </ul>
      </section>

      {/* Benchmark Taxonomy */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            2. Benchmark Taxonomy (Dataset v{BENCHMARK_DATASET_VERSION})
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {BENCHMARK_CATEGORIES.map((cat) => (
            <div key={cat.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-800">
                {cat.label}
              </p>
              <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Explicit Limitations */}
      <section className="rounded-lg border border-amber-200 bg-amber-50/70 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-800" aria-hidden="true" />
          <h2 className="text-base font-bold text-amber-950">
            3. Known Evaluation Limitations
          </h2>
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm text-amber-950">
          <li>
            <strong>Lexical matching does not prove semantic correctness or factual entailment:</strong> A response can swap entity attributions (e.g., Standard vs. Enterprise) while containing expected tokens.
          </li>
          <li>
            <strong>Citation ID &amp; proximity checks do not prove semantic claim support:</strong> Only human review verifies whether a cited document genuinely entails a claim.
          </li>
          <li>
            <strong>Historical dataset versions are preserved:</strong> When importing bundles from older benchmark versions without a <code>caseSnapshot</code>, GroundCheck preserves the historical evaluation instead of silently rescoring against <code>v{BENCHMARK_DATASET_VERSION}</code>.
          </li>
          <li>
            <strong>Consumer Grok non-determinism:</strong> Free Grok Chat outputs depend on model updates and mode settings. Always record prompt, raw response, model/mode, and timestamp.
          </li>
        </ul>
      </section>

      {/* Grok Workflow & Adapter Status */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            4. Execution Adapters &amp; Data Safety
          </h2>
        </div>
        <div className="space-y-2">
          {AVAILABLE_ADAPTERS.map((adapter) => (
            <div
              key={adapter.id}
              className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{adapter.displayName}</span>
                <span
                  className={`rounded px-2 py-0.5 font-semibold ${
                    adapter.isConfigured
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {adapter.isConfigured ? 'Active' : 'Unconfigured Placeholder'}
                </span>
              </div>
              <p className="mt-1 text-slate-600">{adapter.description}</p>
            </div>
          ))}
        </div>
        <div className="flex items-start gap-2 pt-1 text-xs text-slate-600">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>
            Untrusted documents and responses render strictly as escaped plain text, deep JSON validation prevents malformed-bundle crashes, corrupted localStorage is preserved for recovery rather than overwritten on mount, and CSV exports escape spreadsheet formula prefixes.
          </span>
        </div>
      </section>
    </div>
  );
}
