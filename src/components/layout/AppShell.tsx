import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  Download,
  FlaskConical,
  Library,
  Menu,
  X,
} from 'lucide-react';
import type { AppRoute } from '../../hooks/useHashRoute';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  manualRunCount: number;
  syntheticRunCount: number;
  storageError: string | null;
  hasCorruptedStorage: boolean;
  corruptedRunsRaw: string | null;
  corruptedCasesRaw: string | null;
  onClearCorruptedStorage: () => void;
  onDismissStorageError: () => void;
  children: ReactNode;
}

const NAV_ITEMS: ReadonlyArray<{
  id: AppRoute;
  label: string;
  icon: typeof FlaskConical;
}> = [
  { id: 'playground', label: 'Playground', icon: FlaskConical },
  { id: 'benchmarks', label: 'Benchmarks', icon: Library },
  { id: 'results', label: 'Results', icon: BarChart3 },
  { id: 'methodology', label: 'Methodology', icon: BookOpen },
];

export function AppShell({
  route,
  onNavigate,
  manualRunCount,
  syntheticRunCount,
  storageError,
  hasCorruptedStorage,
  corruptedRunsRaw,
  corruptedCasesRaw,
  onClearCorruptedStorage,
  onDismissStorageError,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (target: AppRoute) => {
    onNavigate(target);
    setMobileMenuOpen(false);
  };

  const handleDownloadCorruptedBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      corruptedRunsRaw,
      corruptedCasesRaw,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `groundcheck-corrupted-storage-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleSelect('playground')}
              className="flex items-center gap-2.5 text-left focus:outline-none focus:ring-2 focus:ring-slate-500 rounded-md"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-sky-400">
                <CheckSquare className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  GroundCheck
                </span>
                <span className="block text-[11px] text-slate-500">
                  LLM Context Grounding Playground
                </span>
              </span>
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.id === 'results' && manualRunCount + syntheticRunCount > 0 ? (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-xs font-semibold ${
                        active ? 'bg-slate-700 text-slate-100' : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {manualRunCount + syntheticRunCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
              Manual Grok Mode
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen ? (
          <nav
            className="border-t border-slate-200 bg-white px-4 py-2 md:hidden"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'results' && manualRunCount + syntheticRunCount > 0 ? (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-800">
                        {manualRunCount + syntheticRunCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>

      {storageError || hasCorruptedStorage ? (
        <div
          role="alert"
          className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{storageError}</span>
            <div className="flex flex-wrap items-center gap-2">
              {hasCorruptedStorage ? (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadCorruptedBackup}
                    className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-950 hover:bg-amber-100"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download Raw Corrupted Backup</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearCorruptedStorage}
                    className="rounded bg-amber-900 px-2.5 py-1 font-medium text-white hover:bg-amber-800"
                  >
                    Clear Corrupted Storage
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onDismissStorageError}
                  className="rounded px-2 py-0.5 font-medium underline hover:bg-amber-100"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            GroundCheck v0.2.0 — Deterministic Grounding Screening &amp; Human Audit Harness (MIT License)
          </span>
          <span>
            Local browser storage only · No backend · Manual Grok Chat import workflow
          </span>
        </div>
      </footer>
    </div>
  );
}
