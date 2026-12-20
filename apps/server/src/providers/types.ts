import type { ModelOption, WebSource } from '@autocomps/core';

export interface MediaInput {
  kind: 'image' | 'video';
  mimeType: string;
  filename: string;
  data: Uint8Array;
}

export interface JsonRequest {
  model: string;
  prompt: string;
  media: MediaInput[];
  /** JSON Schema the answer must match. */
  schema: Record<string, unknown>;
  /** Let the model search the web for sold comps. */
  webSearch: boolean;
}

export interface JsonResponse {
  /** The parsed JSON answer, not yet normalized. */
  json: unknown;
  /** Pages the model cited while searching. */
  sources: WebSource[];
}

/**
 * One AI backend. Everything about autocomps (prompts, schemas, math) lives
 * outside the provider, so adding OpenAI, Claude or a local model means
 * writing one of these and registering it in providers/index.ts.
 */
export interface AiProvider {
  readonly id: string;
  readonly models: ModelOption[];
  generateJson(request: JsonRequest): Promise<JsonResponse>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
