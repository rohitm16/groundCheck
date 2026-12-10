import type { BenchmarkCase, EvaluationRun } from '../types';

const RUNS_KEY = 'groundcheck_v1_runs';
const CUSTOM_CASES_KEY = 'groundcheck_v1_custom_cases';

export interface StorageReadResult<T> {
  items: T[];
  error: string | null;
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
    return { items: [], error: null };
  }

  try {
    const raw = storage.getItem(RUNS_KEY);
    if (!raw) {
      return { items: [], error: null };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { items: [], error: 'Stored evaluation runs were malformed and could not be loaded.' };
    }
    return { items: parsed as EvaluationRun[], error: null };
  } catch {
    return { items: [], error: 'Failed to parse locally stored evaluation runs.' };
  }
}

export function saveStoredRuns(runs: ReadonlyArray<EvaluationRun>): string | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }

  try {
    storage.setItem(RUNS_KEY, JSON.stringify(runs));
    return null;
  } catch {
    return 'Could not save runs to browser localStorage (storage quota may be full).';
  }
}

export function loadStoredCustomCases(): StorageReadResult<BenchmarkCase> {
  const storage = getSafeStorage();
  if (!storage) {
    return { items: [], error: null };
  }

  try {
    const raw = storage.getItem(CUSTOM_CASES_KEY);
    if (!raw) {
      return { items: [], error: null };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { items: [], error: 'Stored custom cases were malformed and could not be loaded.' };
    }
    return { items: parsed as BenchmarkCase[], error: null };
  } catch {
    return { items: [], error: 'Failed to parse locally stored custom cases.' };
  }
}

export function saveStoredCustomCases(cases: ReadonlyArray<BenchmarkCase>): string | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }

  try {
    storage.setItem(CUSTOM_CASES_KEY, JSON.stringify(cases));
    return null;
  } catch {
    return 'Could not save custom cases to browser localStorage.';
  }
}
