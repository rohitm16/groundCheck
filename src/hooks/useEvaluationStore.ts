import { useCallback, useEffect, useState } from 'react';
import { createSyntheticDemoRuns } from '../data/syntheticDemo';
import {
  loadStoredCustomCases,
  loadStoredRuns,
  saveStoredCustomCases,
  saveStoredRuns,
} from '../storage';
import type { BenchmarkCase, EvaluationRun, ManualReviewAssessment } from '../types';

export function useEvaluationStore() {
  const [runs, setRuns] = useState<EvaluationRun[]>(() => loadStoredRuns().items);
  const [customCases, setCustomCases] = useState<BenchmarkCase[]>(
    () => loadStoredCustomCases().items,
  );
  const [storageError, setStorageError] = useState<string | null>(() => {
    const r = loadStoredRuns().error;
    const c = loadStoredCustomCases().error;
    return r ?? c ?? null;
  });

  useEffect(() => {
    const err = saveStoredRuns(runs);
    if (err) {
      setStorageError(err);
    }
  }, [runs]);

  useEffect(() => {
    const err = saveStoredCustomCases(customCases);
    if (err) {
      setStorageError(err);
    }
  }, [customCases]);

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

  return {
    runs,
    customCases,
    storageError,
    dismissStorageError: () => setStorageError(null),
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
