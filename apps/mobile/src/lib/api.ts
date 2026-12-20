import type { CompItem, CompResult, LearnMoreResult, ModelCompResponse, ModelOption } from '@autocomps/core';

import type { LocalMedia } from './db';
import { getSettings, type AppSettings } from './settings';

const COMP_TIMEOUT_MS = 180_000;

export class ApiError extends Error {}

function baseUrl(s: AppSettings) {
  return s.serverUrl.replace(/\/+$/, '');
}

function authHeaders(s: AppSettings): Record<string, string> {
  return s.accessToken ? { Authorization: `Bearer ${s.accessToken}` } : {};
}

async function request<T>(path: string, init: RequestInit, timeoutMs = 30_000): Promise<T> {
  const s = getSettings();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${baseUrl(s)}${path}`, {
      ...init,
      headers: { ...authHeaders(s), ...(init.headers as Record<string, string>) },
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) throw new ApiError('The autocomp took too long. Check your signal and try again.');
    throw new ApiError(`Can't reach the AutoComps server at ${s.serverUrl}. Check your connection or Settings.`);
  } finally {
    clearTimeout(timer);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.error || `Server error (${res.status}).`);
  return body as T;
}

export function fetchModels(): Promise<{ models: ModelOption[] }> {
  return request('/v1/models', { method: 'GET' });
}

export function runComp(item: CompItem, media: LocalMedia[]): Promise<CompResult> {
  const s = getSettings();
  const form = new FormData();
  form.append(
    'payload',
    JSON.stringify({
      item,
      settings: {
        targetMarkupPercent: s.targetMarkupPercent,
        marketplaceFeePercent: s.marketplaceFeePercent,
        flatFeePerOrder: s.flatFeePerOrder,
      },
      model: s.model || undefined,
    }),
  );
  for (const m of media) {
    // React Native's FormData uploads a file from {uri, name, type}.
    form.append('media', { uri: m.uri, name: m.fileName, type: m.mimeType } as unknown as Blob);
  }
  return request('/v1/comps', { method: 'POST', body: form }, COMP_TIMEOUT_MS);
}

export function runLearnMore(item: CompItem, comp: ModelCompResponse): Promise<LearnMoreResult> {
  const s = getSettings();
  return request(
    '/v1/learn-more',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item, comp, model: s.model || undefined }),
    },
    COMP_TIMEOUT_MS,
  );
}
