import { useCallback, useEffect, useRef, useState } from 'react';
import { createSyntheticDemoRuns } from '../data/syntheticDemo';
import {
  clearCorruptedCustomCasesStorage,
  clearCorruptedRunsStorage,
  loadStoredCustomCases,
  loadStoredRuns,
  saveStoredCustomCases,
  saveStoredRuns,
} from '../storage';
import type { BenchmarkCase, EvaluationRun, ManualReviewAssessment } from '../types';

export function useEvaluationStore() {
  const initialRunsRef = useRef<ReturnType<typeof loadStoredRuns> | null>(null);
  if (initialRunsRef.current === null) {
    initialRunsRef.current = loadStoredRuns();
  }

  const initialCasesRef = useRef<ReturnType<typeof loadStoredCustomCases> | null>(null);
  if (initialCasesRef.current === null) {
    initialCasesRef.current = loadStoredCustomCases();
  }

  const [runs, setRuns] = useState<EvaluationRun[]>(() => initialRunsRef.current!.items);
  const [customCases, setCustomCases] = useState<BenchmarkCase[]>(
    () => initialCasesRef.current!.items,
  );
  const [corruptedRunsRaw, setCorruptedRunsRaw] = useState<string | null>(
    () => initialRunsRef.current!.corruptedRaw,
  );
  const [corruptedCasesRaw, setCorruptedCasesRaw] = useState<string | null>(
    () => initialCasesRef.current!.corruptedRaw,
  );
  const [storageError, setStorageError] = useState<string | null>(() => {
    const r = initialRunsRef.current!.error;
    const c = initialCasesRef.current!.error;
    return r ?? c ?? null;
  });

  const runsMountedRef = useRef(false);
  const casesMountedRef = useRef(false);

  useEffect(() => {
    if (!runsMountedRef.current) {
      runsMountedRef.current = true;
      return;
    }
    if (corruptedRunsRaw !== null) {
      return;
    }
    const err = saveStoredRuns(runs);
    if (err) {
      setStorageError(err);
    }
  }, [runs, corruptedRunsRaw]);

  useEffect(() => {
    if (!casesMountedRef.current) {
      casesMountedRef.current = true;
      return;
    }
    if (corruptedCasesRaw !== null) {
      return;
    }
    const err = saveStoredCustomCases(customCases);
    if (err) {
      setStorageError(err);
    }
  }, [customCases, corruptedCasesRaw]);

  const addRun = useCallback((run: EvaluationRun) => {
    setRuns((prev) => [run, ...prev]);
    setStorageError(null);
  }, []);

  const deleteRun = useCallback((runId: string) => {
    setRuns((prev) => prev.filter((r) => r.runId !== runId));
  }, []);

  const updateManualReview = useCallback(
    (runId: string, review: ManualReviewAssessment) => {
      setRuns((prev) =>
        prev.map((r) => (r.runId === runId ? { ...r, manualReview: review } : r)),
      );
    },
    [],
  );

  const addCustomCase = useCallback((benchmarkCase: BenchmarkCase) => {
    const tagged: BenchmarkCase = { ...benchmarkCase, isCustom: true };
    setCustomCases((prev) => {
      const idx = prev.findIndex((c) => c.id === tagged.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = tagged;
        return next;
      }
      return [tagged, ...prev];
    });
  }, []);

  const deleteCustomCase = useCallback((caseId: string) => {
    setCustomCases((prev) => prev.filter((c) => c.id !== caseId));
  }, []);

  const loadSyntheticDemo = useCallback(() => {
    const demoRuns = createSyntheticDemoRuns();
    setRuns((prev) => {
      const nonDemo = prev.filter((r) => r.metadata.provenance !== 'synthetic_example');
      return [...nonDemo, ...demoRuns];
    });
  }, []);

  const clearSyntheticDemo = useCallback(() => {
    setRuns((prev) => prev.filter((r) => r.metadata.provenance !== 'synthetic_example'));
  }, []);

  const clearAllRuns = useCallback(() => {
    setRuns([]);
  }, []);

  const importBundle = useCallback(
    (
      importedRuns: ReadonlyArray<EvaluationRun>,
      importedCases: ReadonlyArray<BenchmarkCase>,
      mode: 'merge' | 'replace',
    ) => {
      if (mode === 'replace') {
        setCorruptedRunsRaw(null);
        setCorruptedCasesRaw(null);
        setRuns([...importedRuns]);
        setCustomCases([...importedCases]);
        return;
      }

      setRuns((prev) => {
        const map = new Map<string, EvaluationRun>();
        for (const r of prev) {
          map.set(r.runId, r);
        }
        for (const r of importedRuns) {
          map.set(r.runId, r);
        }
        return Array.from(map.values());
      });

      if (importedCases.length > 0) {
        setCustomCases((prev) => {
          const map = new Map<string, BenchmarkCase>();
          for (const c of prev) {
            map.set(c.id, c);
          }
          for (const c of importedCases) {
            map.set(c.id, { ...c, isCustom: true });
          }
          return Array.from(map.values());
        });
      }
    },
    [],
  );

  const clearCorruptedStorage = useCallback(() => {
    if (corruptedRunsRaw !== null) {
      clearCorruptedRunsStorage();
      setCorruptedRunsRaw(null);
    }
    if (corruptedCasesRaw !== null) {
      clearCorruptedCustomCasesStorage();
      setCorruptedCasesRaw(null);
    }
    setStorageError(null);
  }, [corruptedRunsRaw, corruptedCasesRaw]);

  return {
    runs,
    customCases,
    storageError,
    hasCorruptedStorage: corruptedRunsRaw !== null || corruptedCasesRaw !== null,
    corruptedRunsRaw,
    corruptedCasesRaw,
    dismissStorageError: () => setStorageError(null),
    clearCorruptedStorage,
    addRun,
    deleteRun,
    updateManualReview,
    addCustomCase,
    deleteCustomCase,
    loadSyntheticDemo,
    clearSyntheticDemo,
    clearAllRuns,
    importBundle,
  };
}
