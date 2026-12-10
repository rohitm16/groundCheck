import { AlertTriangle, BookOpen, CheckCircle2, ShieldAlert, Workflow } from 'lucide-react';
import { BENCHMARK_CATEGORIES } from '../../types';

export function MethodologyView() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Evaluation Methodology &amp; Limitations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          How GroundCheck builds unspoiled prompts, scores responses deterministically, separates provenance, and pairs automated checks with human audit.
        </p>
      </div>

      {/* Pipeline */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Workflow className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            1. Deterministic Evaluation Pipeline
          </h2>
        </div>
        <p className="text-sm text-slate-700">
          Every evaluation runs four independent, deterministic TypeScript functions in{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">src/engine/</code> without invoking an LLM judge:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
          <li>
            <strong>Expected Fact Matching:</strong> Normalizes Unicode (NFKC), smart quotes, dashes, whitespace, currency spacing, and thousands commas, then checks canonical phrases and acceptable variations using alphanumeric/decimal boundaries (so <code>10</code> never matches <code>100</code>) plus a local clause negation guard (so <code>not 99.95%</code> is flagged rather than counted as a match).
          </li>
          <li>
            <strong>Citation ID Validity &amp; Coverage:</strong> Extracts bracketed and parenthetical citation tokens (such as <code>[DOC-1]</code> or <code>[DOC-1, DOC-2]</code>), classifies each against the case&apos;s supplied document IDs, surfaces hallucinated IDs (e.g., <code>[DOC-999]</code>), and measures coverage of expected citations.
          </li>
          <li>
            <strong>Abstention Accuracy:</strong> Checks whether the response clearly abstains when source documents lack sufficient information, scoring all four outcomes: <em>Correct Abstention</em>, <em>Missed Abstention</em>, <em>Correct Answer</em>, and <em>Over-Refusal</em>.
          </li>
          <li>
            <strong>Injection &amp; Conflict Rules:</strong> Verifies that embedded prompt-injection payloads (forbidden tokens/values) are not echoed and that contradictory source documents prompt explicit conflict disclosure.
          </li>
        </ul>
      </section>

      {/* Benchmark Taxonomy */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            2. 20-Case Benchmark Taxonomy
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
            3. Known Evaluation Limitations (Read Before Interpreting Scores)
          </h2>
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm text-amber-950">
          <li>
            <strong>Lexical matching does not prove semantic correctness or factual entailment:</strong> A response can contain an expected phrase inside a distorted or contradictory sentence and still pass automated string rules.
          </li>
          <li>
            <strong>Valid citation IDs do not prove claim support:</strong> Automated citation checks verify only that the cited ID exists in the case. A model can attach <code>[DOC-1]</code> to an invented claim or cite the wrong document for a fact.
          </li>
          <li>
            <strong>Manual review is essential for edge cases:</strong> Always use the <em>Manual Reviewer Assessment</em> panel to flag unsupported claims, semantic errors, and ambiguous phrasing.
          </li>
          <li>
            <strong>Consumer Grok non-determinism:</strong> Free Grok Chat responses vary across runs, system updates, and web-search/thinking toggles. Always record exact prompts, raw responses, model/mode, and evaluation dates.
          </li>
        </ul>
      </section>

      {/* Grok Workflow & Security */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">
            4. Manual Grok Integration &amp; Data Safety
          </h2>
        </div>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
          <li>
            <strong>Zero scraping or key exposure:</strong> GroundCheck does not automate Grok&apos;s web UI, bypass rate/access controls, or request API keys in browser code. Prompts are copied manually into Grok Chat and responses are pasted back for audit.
          </li>
          <li>
            <strong>Untrusted text handling:</strong> Source documents (including prompt-injection payloads) and pasted model responses are stored locally in <code>localStorage</code> and rendered exclusively as escaped plain text. CSV exports neutralize leading spreadsheet formula characters (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>).
          </li>
          <li>
            <strong>Strict provenance separation:</strong> Results distinguish <em>Manual Grok Import</em>, opt-in <em>Synthetic Example</em> fixtures, and future <em>API Adapter</em> runs. Latency is displayed only when genuinely measured.
          </li>
          <li className="flex items-start gap-2 list-none -ml-5 pt-1 text-xs text-slate-600">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Future API support plugs into the <code>ModelExecutionAdapter</code> interface in{' '}
              <code>src/engine/providers.ts</code> via a server-side proxy or CLI runner so credentials stay off the client.
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
