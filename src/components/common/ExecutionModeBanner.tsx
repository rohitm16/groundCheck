import { Info } from 'lucide-react';
import { AVAILABLE_ADAPTERS } from '../../engine';

export function ExecutionModeBanner() {
  const manual = AVAILABLE_ADAPTERS.find((a) => a.mode === 'manual');
  const api = AVAILABLE_ADAPTERS.find((a) => a.mode === 'api');

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <span>
          <strong>Active Mode:</strong>{' '}
          <span className="font-medium text-emerald-800">
            {manual?.displayName ?? 'Manual Grok Chat Import'}
          </span>
        </span>
      </div>
      <div className="text-slate-500">
        <span>
          <strong>Future API Adapter:</strong>{' '}
          {api?.isConfigured
            ? api.displayName
            : 'Not active in static browser MVP (no frontend API keys)'}
        </span>
      </div>
    </div>
  );
}
