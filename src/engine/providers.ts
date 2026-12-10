import type {
  AdapterExecutionResponse,
  ModelExecutionAdapter,
} from '../types';

export const manualGrokAdapter: ModelExecutionAdapter = {
  id: 'manual-grok-chat',
  displayName: 'Grok Chat (Manual Copy / Paste)',
  mode: 'manual',
  isConfigured: true,
  description:
    'Generate a grounding prompt in GroundCheck, run it manually in free consumer Grok Chat, and paste the raw response back for deterministic scoring and audit.',
  async execute(): Promise<AdapterExecutionResponse> {
    throw new Error(
      'Manual Grok mode requires running the generated prompt in Grok Chat and importing the response through the UI.',
    );
  },
};

/**
 * Typed placeholder adapter illustrating where a future server-side or CLI
 * official xAI Grok API integration plugs in. Intentionally unconfigured in the
 * static frontend so API keys are never requested or exposed in browser code.
 */
export const futureGrokApiAdapter: ModelExecutionAdapter = {
  id: 'official-grok-api-future',
  displayName: 'Official Grok API Adapter (Post-MVP / Server-Side)',
  mode: 'api',
  isConfigured: false,
  description:
    'Reserved adapter interface for future programmatic execution via a server-side proxy or local CLI using official xAI API credentials. Not active in the static browser MVP.',
  async execute(): Promise<AdapterExecutionResponse> {
    throw new Error(
      'Official Grok API execution is not configured in this static browser MVP. Never place API keys in client-side code; use Manual Grok Chat import or a future server-side adapter.',
    );
  },
};

export const AVAILABLE_ADAPTERS: ReadonlyArray<ModelExecutionAdapter> = [
  manualGrokAdapter,
  futureGrokApiAdapter,
];
