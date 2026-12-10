import { useMemo } from 'react';
import { BenchmarksView } from './components/benchmarks/BenchmarksView';
import { AppShell } from './components/layout/AppShell';
import { MethodologyView } from './components/methodology/MethodologyView';
import { PlaygroundView } from './components/playground/PlaygroundView';
import { ResultsView } from './components/results/ResultsView';
import { BENCHMARK_DATASET_VERSION, BUILTIN_BENCHMARKS } from './data/benchmarks';
import { useEvaluationStore } from './hooks/useEvaluationStore';
import { useHashRoute } from './hooks/useHashRoute';

export function App() {
  const [route, navigate] = useHashRoute();
  const store = useEvaluationStore();

  const { manualRunCount, syntheticRunCount } = useMemo(() => {
    let manual = 0;
    let synthetic = 0;
    for (const run of store.runs) {
      if (run.metadata.provenance === 'synthetic_example') {
        synthetic += 1;
      } else {
        manual += 1;
      }
    }
    return { manualRunCount: manual, syntheticRunCount: synthetic };
  }, [store.runs]);

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      manualRunCount={manualRunCount}
      syntheticRunCount={syntheticRunCount}
      storageError={store.storageError}
      hasCorruptedStorage={store.hasCorruptedStorage}
      corruptedRunsRaw={store.corruptedRunsRaw}
      corruptedCasesRaw={store.corruptedCasesRaw}
      onClearCorruptedStorage={store.clearCorruptedStorage}
      onDismissStorageError={store.dismissStorageError}
    >
      {route === 'playground' ? (
        <PlaygroundView
          onSaveRun={store.addRun}
          onUpdateManualReview={store.updateManualReview}
          onSaveCustomCase={store.addCustomCase}
          onNavigateToResults={() => navigate('results')}
        />
      ) : null}

      {route === 'benchmarks' ? (
        <BenchmarksView
          builtinCases={BUILTIN_BENCHMARKS}
          datasetVersion={BENCHMARK_DATASET_VERSION}
          customCases={store.customCases}
          runs={store.runs}
          onSaveRun={store.addRun}
          onUpdateManualReview={store.updateManualReview}
          onDeleteCustomCase={store.deleteCustomCase}
        />
      ) : null}

      {route === 'results' ? (
        <ResultsView
          runs={store.runs}
          customCases={store.customCases}
          totalBuiltinCases={BUILTIN_BENCHMARKS.length}
          onUpdateManualReview={store.updateManualReview}
          onDeleteRun={store.deleteRun}
          onLoadSyntheticDemo={store.loadSyntheticDemo}
          onClearSyntheticDemo={store.clearSyntheticDemo}
          onClearAllRuns={store.clearAllRuns}
          onImportBundle={store.importBundle}
          onNavigate={(target) => navigate(target)}
        />
      ) : null}

      {route === 'methodology' ? <MethodologyView /> : null}
    </AppShell>
  );
}

export default App;
