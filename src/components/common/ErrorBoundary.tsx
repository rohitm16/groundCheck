import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  CUSTOM_CASES_STORAGE_KEY,
  RUNS_STORAGE_KEY,
  RUNNER_SESSION_KEY,
  readRawLocalStorageSnapshot,
} from '../../storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('GroundCheck ErrorBoundary caught runtime error:', error, info);
  }

  private handleDownloadRawBackup = () => {
    const snapshot = readRawLocalStorageSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `groundcheck-recovery-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem(RUNS_STORAGE_KEY);
      window.localStorage.removeItem(CUSTOM_CASES_STORAGE_KEY);
      window.localStorage.removeItem(RUNNER_SESSION_KEY);
    } catch {
      // Ignore storage errors during emergency reset
    }
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
          <div className="mx-auto max-w-xl rounded-lg border border-rose-200 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-bold text-rose-900">
              GroundCheck encountered an unexpected UI error
            </h1>
            <p className="mt-2 text-sm text-slate-700">
              Your local storage data has not been automatically deleted. You can download a raw backup before resetting local storage.
            </p>
            <pre className="mt-3 overflow-auto rounded bg-slate-100 p-3 text-xs text-rose-800">
              {this.state.errorMessage}
            </pre>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={this.handleDownloadRawBackup}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Download Raw Storage Backup
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="rounded-md bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
              >
                Clear Local Storage &amp; Reset
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
