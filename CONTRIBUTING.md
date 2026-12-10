# Contributing to GroundCheck

Thank you for contributing to **GroundCheck**! We welcome bug fixes, new benchmark cases, deterministic evaluation improvements, and documentation updates.

## Development Setup

```bash
npm install
npm test
npm run typecheck
npm run lint
npm run build
```

*(On Windows with Restricted PowerShell execution policy, invoke `npm.cmd` instead of `npm`.)*

## Adding Benchmark Cases

Built-in cases live in `src/data/benchmarks.json`. Every new case must:

1. Use **original, synthetic, or properly licensed text** (never paste proprietary or confidential customer documents).
2. Have a **unique case `id`** (e.g., `GC-FR-06`) and **unique `documents[].id`** values (e.g., `DOC-1`, `DOC-2`).
3. Ensure every `expectedCitations` entry matches an existing document ID in the same case.
4. Provide unambiguous `expectedFacts` (with realistic `acceptableVariations`) or clearly justified `expectedAbstention`.
5. Include golden passing and failing test coverage in `tests/data/benchmarks.test.ts` (if adding to the built-in suite, update the count assertions accordingly).

## Engineering Standards

- **Strict TypeScript:** Keep `tsc --noEmit` passing with zero errors under `strict: true` and `noUncheckedIndexedAccess: true`.
- **Pure Engine:** Keep `src/engine/` free of React, DOM, or browser APIs so scoring remains portable.
- **Untrusted Data Safety:** Never render document contents or model responses via `dangerouslySetInnerHTML`. Always use plain text rendering.
- **No Frontend Secrets:** Never add API keys, credential inputs, or third-party scraping code.
- **Factual Claims Only:** Never fabricate benchmark scores, latency numbers, or user statistics.

## Pull Request Checklist

- [ ] `npm test` passes with zero skipped tests.
- [ ] `npm run typecheck` passes with zero errors.
- [ ] `npm run lint` passes with zero errors.
- [ ] `npm run build` completes cleanly.
- [ ] New behavior includes corresponding Vitest unit tests.
