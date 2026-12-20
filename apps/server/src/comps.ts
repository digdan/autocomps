import {
  COMP_RESPONSE_SCHEMA,
  DEFAULT_SETTINGS,
  LEARN_MORE_SCHEMA,
  assessComp,
  buildCompPrompt,
  buildLearnMorePrompt,
  computeFlipMath,
  normalizeCompResponse,
  normalizeLearnMore,
  type CompItem,
  type CompResult,
  type FlipSettings,
  type LearnMoreResult,
} from '@autocomps/core';

import type { ProviderRegistry } from './providers';
import type { MediaInput } from './providers/types';

export class ValidationError extends Error {
  readonly status = 400;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown, field: string, fallback?: number): number {
  if (v === undefined || v === null || v === '') {
    if (fallback !== undefined) return fallback;
    throw new ValidationError(`${field} is required.`);
  }
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) throw new ValidationError(`${field} must be a number of 0 or more.`);
  return n;
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export function parseItem(v: unknown): CompItem {
  if (!isObj(v)) throw new ValidationError('item is required.');
  const currencyCode = text(v.currencyCode, 3).toUpperCase() || 'USD';
  if (!/^[A-Z]{3}$/.test(currencyCode)) throw new ValidationError('currencyCode must be a 3-letter code.');
  return {
    title: text(v.title, 200),
    description: text(v.description, 4000),
    askingPrice: num(v.askingPrice, 'askingPrice'),
    acquisitionCost: num(v.acquisitionCost, 'acquisitionCost', 0),
    currencyCode,
  };
}

export function parseSettings(v: unknown): FlipSettings {
  const s = isObj(v) ? v : {};
  const fee = num(s.marketplaceFeePercent, 'marketplaceFeePercent', DEFAULT_SETTINGS.marketplaceFeePercent);
  if (fee >= 100) throw new ValidationError('marketplaceFeePercent must be under 100.');
  return {
    targetMarkupPercent: num(s.targetMarkupPercent, 'targetMarkupPercent', DEFAULT_SETTINGS.targetMarkupPercent),
    marketplaceFeePercent: fee,
    flatFeePerOrder: num(s.flatFeePerOrder, 'flatFeePerOrder', DEFAULT_SETTINGS.flatFeePerOrder),
  };
}

export class CompService {
  constructor(private readonly registry: ProviderRegistry) {}

  async runComp(input: {
    item: CompItem;
    settings: FlipSettings;
    media: MediaInput[];
    model?: string;
  }): Promise<CompResult> {
    const { item, settings, media } = input;
    if (!item.title.trim() && !item.description.trim() && media.length === 0) {
      throw new ValidationError('Add a photo, a title or a description so the item can be identified.');
    }
    const { provider, model } = this.registry.resolve(input.model);
    const prompt = buildCompPrompt(item, settings, {
      photos: media.filter((m) => m.kind === 'image').length,
      videos: media.filter((m) => m.kind === 'video').length,
    });
    const { json, sources } = await provider.generateJson({
      model,
      prompt,
      media,
      schema: COMP_RESPONSE_SCHEMA,
      webSearch: true,
    });
    const response = normalizeCompResponse(json);
    const math = computeFlipMath(item, response, settings);
    const assessment = assessComp(item, response, math, settings);
    return { provider: provider.id, model, createdAt: new Date().toISOString(), response, math, assessment, sources };
  }

  async learnMore(input: { item: CompItem; comp: unknown; model?: string }): Promise<LearnMoreResult> {
    const { provider, model } = this.registry.resolve(input.model);
    const { json, sources } = await provider.generateJson({
      model,
      prompt: buildLearnMorePrompt(input.item, normalizeCompResponse(input.comp)),
      media: [],
      schema: LEARN_MORE_SCHEMA,
      webSearch: true,
    });
    return { provider: provider.id, model, createdAt: new Date().toISOString(), response: normalizeLearnMore(json), sources };
  }
}
