import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RUNNER_SESSION_KEY,
  buildResponseSignature,
  loadRunnerSession,
  saveRunnerSession,
  validateRunnerSession,
  type RunnerSession,
} from '../../src/storage/runnerSession';

describe('Sequential benchmark runner session persistence', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists, reloads, and resumes an unfinished runner session', () => {
    const backing = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => backing.get(k) ?? null,
        setItem: (k: string, v: string) => backing.set(k, v),
        removeItem: (k: string) => backing.delete(k),
      },
    });

    const session: RunnerSession = {
      sessionId: 'session-1',
      caseIds: ['GC-FR-01', 'GC-FR-02', 'GC-MD-01'],
      currentIndex: 1,
      completedRunIdsByCase: { 'GC-FR-01': 'run-1' },
      lastSavedSignatures: {
        'GC-FR-01': buildResponseSignature('GC-FR-01', '99.95% and 25% [DOC-1].'),
      },
      startedAt: '2026-12-11T00:30:00.000Z',
    };

    saveRunnerSession(session);
    const reloaded = loadRunnerSession();
    expect(reloaded).toEqual(session);

    saveRunnerSession(null);
    expect(backing.has(RUNNER_SESSION_KEY)).toBe(false);
  });

  it('rejects malformed or out-of-bounds runner sessions cleanly', () => {
    expect(validateRunnerSession(null)).toBeNull();
    expect(
      validateRunnerSession({
        sessionId: 's1',
        caseIds: ['GC-FR-01'],
        currentIndex: 5, // out of bounds
        completedRunIdsByCase: {},
        lastSavedSignatures: {},
        startedAt: '2026-12-11T00:00:00.000Z',
      }),
    ).toBeNull();
  });
});
