import type { SourceDocument } from './benchmark';

export type ProvenanceType = 'manual_import' | 'synthetic_example' | 'api_adapter';

export interface RunMetadata {
  providerName: string;
  modelOrMode: string;
  evaluatedAt: string;
  provenance: ProvenanceType;
  latencyMs: number | null;
  sessionNotes?: string;
}

export interface PromptBuildInput {
  documents: ReadonlyArray<SourceDocument>;
  question: string;
}

export interface AdapterExecutionRequest {
  prompt: string;
  caseId: string;
  modelOrMode?: string;
}

export interface AdapterExecutionResponse {
  rawResponse: string;
  metadata: RunMetadata;
}

export interface ModelExecutionAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly mode: 'manual' | 'api';
  readonly isConfigured: boolean;
  readonly description: string;
  execute(request: AdapterExecutionRequest): Promise<AdapterExecutionResponse>;
}
