import { describe, expect, it } from 'vitest';

import {
  DEFAULT_SETTINGS,
  assessComp,
  buildCompPrompt,
  computeFlipMath,
  evaluateComp,
  extractJson,
  normalizeCompResponse,
  parsePrice,
  type PricedItem,
  type FlipSettings,
  type ModelCompResponse,
} from '../src';

const item: PricedItem = { title: 'Pyrex bowl', description: '', askingPrice: 5, acquisitionCost: 0, currencyCode: 'USD' };
const settings: FlipSettings = { targetMarkupPercent: 50, marketplaceFeePercent: 10, flatFeePerOrder: 0 };

function response(overrides: Partial<ModelCompResponse> = {}): ModelCompResponse {
  return normalizeCompResponse({
    quickSalePrice: '28',
    marketAveragePrice: '40',
    topDollarPrice: '50',
    estimatedShipping: '10',
    riskLevel: 'low',
    confidence: 0.9,
    soldComps: [{}, {}, {}],
    ...overrides,
  });
}

describe('parsePrice', () => {
  it('reads plain and messy prices', () => {
    expect(parsePrice('123.45')).toBe(123.45);
    expect(parsePrice('$1,234')).toBe(1234);
    expect(parsePrice(12)).toBe(12);
  });
  it('treats empty and junk as unknown', () => {
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('n/a')).toBeNull();
    expect(parsePrice(undefined)).toBeNull();
  });
});

describe('computeFlipMath', () => {
  it('subtracts fees, shipping and cost', () => {
    const m = computeFlipMath(item, response(), settings);
    // 40 - 4 fee - 10 ship - 5 cost
    expect(m.marketAverage?.netProfit).toBe(21);
    expect(m.marketAverage?.roiPercent).toBe(420);
    expect(m.quickSale?.netProfit).toBe(10.2);
    expect(m.clearsTarget).toBe(true);
    // (5 + 0 + 10) / 0.9
    expect(m.breakEvenSalePrice).toBe(16.67);
  });

  it('works out the most you can pay and still clear the target', () => {
    const m = computeFlipMath(item, response(), settings);
    // (40 * 0.9 - 10) / 1.5 = 17.33
    expect(m.maxBuyPrice).toBe(17.33);
    const atMax = computeFlipMath({ ...item, askingPrice: m.maxBuyPrice! }, response(), settings);
    expect(atMax.clearsTarget).toBe(true);
  });

  it('leaves tiers empty when the model found no comps', () => {
    const m = computeFlipMath(item, response({ quickSalePrice: '', marketAveragePrice: '', topDollarPrice: '' }), settings);
    expect(m.marketAverage).toBeNull();
    expect(m.maxBuyPrice).toBeNull();
    expect(m.clearsTarget).toBe(false);
  });
});

describe('assessComp', () => {
  const assess = (r: ModelCompResponse, i = item) => assessComp(i, r, computeFlipMath(i, r, settings), settings);

  it('says buy for a profitable, low-risk flip', () => {
    const a = assess(response());
    expect(a.verdict).toBe('buy');
    expect(a.riskLevel).toBe('low');
    expect(a.headline).toMatch(/^Buy it/);
  });

  it('says pass when the flip loses money', () => {
    const a = assess(response(), { ...item, askingPrice: 40 });
    expect(a.verdict).toBe('pass');
    expect(a.headline).toMatch(/lose/);
  });

  it('says maybe and suggests an offer when profit is under target', () => {
    const a = assess(response(), { ...item, askingPrice: 20 });
    expect(a.verdict).toBe('maybe');
    expect(a.reasons[0]).toMatch(/Offer \$17\.33 or less/);
  });

  it('downgrades a buy when the risk is high', () => {
    const a = assess(response({ riskLevel: 'high', confidence: 0.3, soldComps: [] }));
    expect(a.riskLevel).toBe('high');
    expect(a.verdict).toBe('maybe');
  });

  it('says unknown without comps', () => {
    const a = assess(response({ quickSalePrice: '', marketAveragePrice: '', topDollarPrice: '' }));
    expect(a.verdict).toBe('unknown');
  });
});

describe('extractJson', () => {
  it('reads bare, fenced and wrapped JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here you go: {"a":1} hope it helps')).toEqual({ a: 1 });
  });
  it('throws on non-JSON', () => {
    expect(() => extractJson('no idea')).toThrow();
  });
});

describe('normalizeCompResponse', () => {
  it('fills gaps and clamps bad values', () => {
    const r = normalizeCompResponse({ riskLevel: 'EXTREME', confidence: 7, flaws: ['chip', 3, null] });
    expect(r.riskLevel).toBe('medium');
    expect(r.confidence).toBe(1);
    expect(r.flaws).toEqual(['chip', '3']);
    expect(r.identification.name).toBe('');
    expect(r.soldComps).toEqual([]);
  });
});

describe('buildCompPrompt', () => {
  it('fills in the reseller prompt', () => {
    const p = buildCompPrompt({ ...item, acquisitionCost: 2.5 }, DEFAULT_SETTINGS, { photos: 3, videos: 1 });
    expect(p).toContain('- Title: Pyrex bowl');
    expect(p).toContain('Asking / Buy Price: $5.00 + $2.50');
    expect(p).toContain('after estimated shipping costs and a 13.25% marketplace fee plus $0.40 per order.');
    expect(p).toContain('clears a 50% net markup');
    expect(p).toContain('plain decimal number in USD');
    expect(p).toContain('3 photo(s) and 1 video(s)');
  });
  it('asks the model to identify the item when there is no title', () => {
    expect(buildCompPrompt({ ...item, title: ' ' }, DEFAULT_SETTINGS, { photos: 1, videos: 0 })).toContain(
      'identify the item from the photos',
    );
  });
});

describe('free items', () => {
  it('has no ROI but still clears the target when profitable', () => {
    const free = { ...item, askingPrice: 0 };
    const r = response();
    const m = computeFlipMath(free, r, settings);
    expect(m.marketAverage?.roiPercent).toBeNull();
    expect(m.clearsTarget).toBe(true);
    expect(assessComp(free, r, m, settings).headline).toBe('Buy it. About $26.00 profit at the market price.');
  });
});

describe('price tags', () => {
  const tagged = (found: boolean, price = '7.50', text = '$7.50') => response({ priceTag: { found, price, text } });

  it('uses the tag price when no price was entered', () => {
    const e = evaluateComp({ ...item, askingPrice: null }, tagged(true), settings);
    expect(e.pricing).toEqual({ askingPrice: 7.5, source: 'price_tag', tagText: '$7.50' });
    expect(e.math.totalCost).toBe(7.5);
    expect(e.assessment.reasons[0]).toBe('Buy price $7.50 read from the price tag.');
  });

  it('keeps the entered price and notes a different tag', () => {
    const e = evaluateComp(item, tagged(true), settings);
    expect(e.pricing.source).toBe('user');
    expect(e.math.totalCost).toBe(5);
    expect(e.assessment.reasons.at(-1)).toMatch(/tag says \$7\.50/);
  });

  it('ignores an unreadable tag', () => {
    const e = evaluateComp({ ...item, askingPrice: null }, tagged(false, '3'), settings);
    expect(e.pricing.source).toBe('none');
  });

  it('gives a max offer instead of a verdict when there is no price at all', () => {
    const e = evaluateComp({ ...item, askingPrice: null }, tagged(false, ''), settings);
    expect(e.pricing).toEqual({ askingPrice: null, source: 'none', tagText: '' });
    expect(e.assessment.verdict).toBe('unknown');
    expect(e.assessment.headline).toBe('No price entered or found on a tag. Pay up to $17.33 to hit your 50% target.');
  });

  it('asks the model to read the tag when the price is blank', () => {
    const p = buildCompPrompt({ ...item, askingPrice: null }, DEFAULT_SETTINGS, { photos: 1, videos: 0 });
    expect(p).toContain('Asking / Buy Price: not entered: read it from a price tag');
    expect(p).toContain('Use the tag price as my buy price');
  });
});
