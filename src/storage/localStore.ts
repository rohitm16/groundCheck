import { validateBenchmarkCase } from '../data/benchmarks';
import type { BenchmarkCase, EvaluationRun } from '../types';
import { validateAndNormalizeRun } from './validation';

export const RUNS_STORAGE_KEY = 'groundcheck_v1_runs';
export const CUSTOM_CASES_STORAGE_KEY = 'groundcheck_v1_custom_cases';

export interface StorageReadResult<T> {
  items: T[];
  error: string | null;
  corruptedRaw: string | null;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadStoredRuns(): StorageReadResult<EvaluationRun> {
  const storage = getSafeStorage();
  if (!storage) {
    return { items: [], error: null, corruptedRaw: null };
  }

  const raw = storage.getItem(RUNS_STORAGE_KEY);
  if (!raw) {
    return { items: [], error: null, corruptedRaw: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      items: [],
      error:
        'Stored evaluation runs in localStorage could not be parsed. Raw data has been preserved without overwriting.',
      corruptedRaw: raw,
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      items: [],
      error:
        'Stored evaluation runs in localStorage had an invalid root format. Raw data has been preserved without overwriting.',
      corruptedRaw: raw,
    };
  }

  const validRuns: EvaluationRun[] = [];
  const invalidErrors: string[] = [];

  parsed.forEach((item, idx) => {
    const check = validateAndNormalizeRun(item, idx);
    if (check.ok) {
      validRuns.push(check.run);
    } else {
      invalidErrors.push(...check.errors);
    }
  });

  if (invalidErrors.length > 0) {
    return {
      items: validRuns,
      error: `${invalidErrors.length} malformed run validation issue(s) found in localStorage (${validRuns.length} valid run(s) loaded). Raw storage was preserved for recovery.`,
      corruptedRaw: raw,
    };
  }

  return { items: validRuns, error: null, corruptedRaw: null };
}

export function saveStoredRuns(runs: ReadonlyArray<EvaluationRun>): string | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }

  try {
    storage.setItem(RUNS_STORAGE_KEY, JSON.stringify(runs));
    return null;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'QuotaExceededError') {
      return 'Browser localStorage quota exceeded while saving runs. Export a JSON backup and clear old runs.';
    }
    return 'Could not save runs to browser localStorage.';
  }
}

export function clearCorruptedRunsStorage(): void {
  const storage = getSafeStorage();
  if (storage) {
    storage.removeItem(RUNS_STORAGE_KEY);
  }
}

export function loadStoredCustomCases(): StorageReadResult<BenchmarkCase> {
  const storage = getSafeStorage();
  if (!storage) {
    return { items: [], error: null, corruptedRaw: null };
  }

  const raw = storage.getItem(CUSTOM_CASES_STORAGE_KEY);
  if (!raw) {
    return { items: [], error: null, corruptedRaw: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      items: [],
      error:
        'Stored custom cases in localStorage could not be parsed. Raw data has been preserved without overwriting.',
      corruptedRaw: raw,
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      items: [],
      error:
        'Stored custom cases in localStorage had an invalid root format. Raw data has been preserved without overwriting.',
      corruptedRaw: raw,
    };
  }

  const validCases: BenchmarkCase[] = [];
  const invalidErrors: string[] = [];

  parsed.forEach((item) => {
    const check = validateBenchmarkCase(item);
    if (check.valid) {
      validCases.push({ ...(item as BenchmarkCase), isCustom: true });
    } else {
      invalidErrors.push(...check.errors);
    }
  });

  if (invalidErrors.length > 0) {
    return {
      items: validCases,
      error: `${invalidErrors.length} malformed custom-case issue(s) found in localStorage. Raw storage was preserved for recovery.`,
      corruptedRaw: raw,
    };
  }

  return { items: validCases, error: null, corruptedRaw: null };
}

export function saveStoredCustomCases(cases: ReadonlyArray<BenchmarkCase>): string | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }

  try {
    storage.setItem(CUSTOM_CASES_STORAGE_KEY, JSON.stringify(cases));
    return null;
  } catch {
    return 'Could not save custom cases to browser localStorage (quota may be full).';
  }
}

export function clearCorruptedCustomCasesStorage(): void {
  const storage = getSafeStorage();
  if (storage) {
    storage.removeItem(CUSTOM_CASES_STORAGE_KEY);
  }
}

export function readRawLocalStorageSnapshot(): Record<string, string | null> {
  const storage = getSafeStorage();
  if (!storage) {
    return {};
  }
  return {
    [RUNS_STORAGE_KEY]: storage.getItem(RUNS_STORAGE_KEY),
    [CUSTOM_CASES_STORAGE_KEY]: storage.getItem(CUSTOM_CASES_STORAGE_KEY),
  };
}
