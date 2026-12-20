import { COMP_RESPONSE_SCHEMA, type CompResult, type LearnMoreResult } from '@autocomps/core';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { ProviderRegistry } from '../src/providers';
import { MOCK_COMP, MockProvider } from '../src/providers/mock';
import type { AiProvider, JsonRequest } from '../src/providers/types';

class RecordingProvider implements AiProvider {
  readonly id = 'test';
  readonly models = [
    { id: 'test-fast', provider: 'test', label: 'Fast', default: true },
    { id: 'test-pro', provider: 'test', label: 'Pro' },
  ];
  calls: JsonRequest[] = [];
  async generateJson(req: JsonRequest) {
    this.calls.push(req);
    return { json: MOCK_COMP, sources: [{ title: 'eBay', url: 'https://ebay.com' }] };
  }
}

function setup(accessToken?: string) {
  const provider = new RecordingProvider();
  const app = createApp({ registry: new ProviderRegistry([provider, new MockProvider()]), accessToken, log: false });
  return { app, provider };
}

const item = { title: 'Pyrex bowl', description: 'turquoise', askingPrice: 4, currencyCode: 'USD' };

function compForm(payload: unknown, files: File[] = []) {
  const form = new FormData();
  form.set('payload', JSON.stringify(payload));
  for (const f of files) form.append('media', f);
  return form;
}

describe('API', () => {
  it('lists models from every provider, default first', async () => {
    const { app } = setup();
    const res = await app.request('/v1/models');
    const { models } = await res.json();
    expect(models.map((m: { id: string }) => m.id)).toEqual(['test-fast', 'test-pro', 'mock-1']);
    expect(models.filter((m: { default?: boolean }) => m.default)).toHaveLength(1);
  });

  it('runs an autocomp with photos and video', async () => {
    const { app, provider } = setup();
    const photo = new File([new Uint8Array([1, 2, 3])], 'a.jpg', { type: 'image/jpeg' });
    const video = new File([new Uint8Array([4, 5])], 'b.mp4', { type: 'video/mp4' });
    const res = await app.request('/v1/comps', {
      method: 'POST',
      body: compForm({ item, settings: { targetMarkupPercent: 100 } }, [photo, video]),
    });
    expect(res.status).toBe(200);
    const result = (await res.json()) as CompResult;
    expect(result.model).toBe('test-fast');
    expect(result.response.identification.brand).toBe('Pyrex');
    expect(result.assessment.verdict).toBe('buy');
    expect(result.sources).toHaveLength(1);

    const call = provider.calls[0];
    expect(call.webSearch).toBe(true);
    expect(call.schema).toBe(COMP_RESPONSE_SCHEMA);
    expect(call.media.map((m) => m.kind)).toEqual(['image', 'video']);
    expect(call.prompt).toContain('clears a 100% net markup');
  });

  it('uses the price tag when no price was entered', async () => {
    const { app, provider } = setup();
    const photo = new File([new Uint8Array([1])], 'a.jpg', { type: 'image/jpeg' });
    const res = await app.request('/v1/comps', {
      method: 'POST',
      body: compForm({ item: { title: 'Pyrex bowl', currencyCode: 'USD' } }, [photo]),
    });
    expect(res.status).toBe(200);
    const result = (await res.json()) as CompResult;
    expect(result.pricing).toEqual({ askingPrice: 6, source: 'price_tag', tagText: '$6' });
    expect(result.math.totalCost).toBe(6);
    expect(provider.calls[0].prompt).toContain('read it from a price tag');
  });

  it('routes to the model the app picked', async () => {
    const { app, provider } = setup();
    const res = await app.request('/v1/comps', { method: 'POST', body: compForm({ item, model: 'test-pro' }) });
    expect((await res.json()).model).toBe('test-pro');
    expect(provider.calls[0].model).toBe('test-pro');
  });

  it('rejects a comp with nothing to identify', async () => {
    const { app } = setup();
    const res = await app.request('/v1/comps', {
      method: 'POST',
      body: compForm({ item: { askingPrice: 3 } }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/photo, a title or a description/);
  });

  it('rejects a bad price and non-media files', async () => {
    const { app } = setup();
    let res = await app.request('/v1/comps', { method: 'POST', body: compForm({ item: { ...item, askingPrice: -1 } }) });
    expect(res.status).toBe(400);
    const doc = new File(['x'], 'x.pdf', { type: 'application/pdf' });
    res = await app.request('/v1/comps', { method: 'POST', body: compForm({ item }, [doc]) });
    expect(res.status).toBe(400);
  });

  it('runs Learn More', async () => {
    const { app, provider } = setup();
    const res = await app.request('/v1/learn-more', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ item, comp: MOCK_COMP }),
    });
    expect(res.status).toBe(200);
    const result = (await res.json()) as LearnMoreResult;
    expect(result.response.summary).toBe('');
    expect(provider.calls[0].prompt).toContain('Pyrex Butterprint 403 mixing bowl');
  });

  it('checks the access token when one is set', async () => {
    const { app } = setup('secret');
    expect((await app.request('/v1/models')).status).toBe(401);
    const ok = await app.request('/v1/models', { headers: { authorization: 'Bearer secret' } });
    expect(ok.status).toBe(200);
    expect((await app.request('/health')).status).toBe(200);
  });
});
