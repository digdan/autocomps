import type { ModelOption } from '@autocomps/core';

import { GeminiProvider } from './gemini';
import { MockProvider } from './mock';
import type { AiProvider } from './types';

export type { AiProvider } from './types';

/**
 * Builds the providers this server offers from environment variables.
 *
 * AI_PROVIDERS  comma-separated, first is the default. Default: "gemini".
 * GEMINI_API_KEY, GEMINI_MODELS (see gemini.ts).
 *
 * To add a provider: implement AiProvider and add a case below.
 */
export function createProviders(env: NodeJS.ProcessEnv): AiProvider[] {
  const ids = (env.AI_PROVIDERS || 'gemini').split(',').map((p) => p.trim()).filter(Boolean);
  return ids.map((id) => {
    switch (id) {
      case 'gemini':
        if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is required for the gemini provider.');
        return new GeminiProvider({ apiKey: env.GEMINI_API_KEY, models: env.GEMINI_MODELS });
      case 'mock':
        return new MockProvider();
      default:
        throw new Error(`Unknown AI provider "${id}".`);
    }
  });
}

export class ProviderRegistry {
  constructor(private readonly providers: AiProvider[]) {
    if (providers.length === 0) throw new Error('No AI providers configured.');
  }

  listModels(): ModelOption[] {
    return this.providers.flatMap((p, i) => p.models.map((m) => ({ ...m, default: i === 0 && m.default })));
  }

  /** Finds the provider for a model id; no id means the default model. */
  resolve(modelId?: string): { provider: AiProvider; model: string } {
    if (modelId) {
      for (const provider of this.providers) {
        if (provider.models.some((m) => m.id === modelId)) return { provider, model: modelId };
      }
    }
    const provider = this.providers[0];
    const model = provider.models.find((m) => m.default) ?? provider.models[0];
    return { provider, model: model.id };
  }
}
