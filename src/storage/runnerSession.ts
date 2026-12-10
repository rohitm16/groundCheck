import { isRecord, isValidIsoTimestamp } from './validation';

export const RUNNER_SESSION_KEY = 'groundcheck_v2_runner_session';

export interface RunnerSession {
  sessionId: string;
  caseIds: string[];
  currentIndex: number;
  completedRunIdsByCase: Record<string, string>;
  /** Maps caseId -> normalized hash/signature of last saved response to prevent duplicate saves. */
  lastSavedSignatures: Record<string, string>;
  startedAt: string;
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

export function buildResponseSignature(caseId: string, rawResponse: string): string {
  return `${caseId}::${rawResponse.trim()}`;
}

export function validateRunnerSession(candidate: unknown): RunnerSession | null {
  if (!isRecord(candidate)) {
    return null;
  }
  if (typeof candidate.sessionId !== 'string' || !candidate.sessionId.trim()) {
    return null;
  }
  if (
    !Array.isArray(candidate.caseIds) ||
    candidate.caseIds.length === 0 ||
    candidate.caseIds.some((id) => typeof id !== 'string' || !id.trim())
  ) {
    return null;
  }
  if (
    typeof candidate.currentIndex !== 'number' ||
    !Number.isInteger(candidate.currentIndex) ||
    candidate.currentIndex < 0 ||
    candidate.currentIndex >= candidate.caseIds.length
  ) {
    return null;
  }
  if (!isValidIsoTimestamp(candidate.startedAt)) {
    return null;
  }
  if (!isRecord(candidate.completedRunIdsByCase) || !isRecord(candidate.lastSavedSignatures)) {
    return null;
  }

  return {
    sessionId: candidate.sessionId,
    caseIds: candidate.caseIds as string[],
    currentIndex: candidate.currentIndex,
    completedRunIdsByCase: candidate.completedRunIdsByCase as Record<string, string>,
    lastSavedSignatures: candidate.lastSavedSignatures as Record<string, string>,
    startedAt: candidate.startedAt,
  };
}

export function loadRunnerSession(): RunnerSession | null {
  const storage = getSafeStorage();
  if (!storage) {
    return null;
  }
  const raw = storage.getItem(RUNNER_SESSION_KEY);
  if (!raw) {
    return null;
  }
  try {
    return validateRunnerSession(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveRunnerSession(session: RunnerSession | null): void {
  const storage = getSafeStorage();
  if (!storage) {
    return;
  }
  try {
    if (!session) {
      storage.removeItem(RUNNER_SESSION_KEY);
    } else {
      storage.setItem(RUNNER_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage write errors on transient runner state
  }
}
