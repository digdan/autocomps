import { LEARN_MORE_SCHEMA, type LearnMoreResponse, type ModelCompResponse } from '@autocomps/core';

import type { AiProvider, JsonRequest, JsonResponse } from './types';

/**
 * Canned answers so the app can be built and demoed without an API key.
 * Enable with AI_PROVIDER=mock.
 */
export class MockProvider implements AiProvider {
  readonly id = 'mock';
  readonly models = [{ id: 'mock-1', provider: 'mock', label: 'Mock (no AI, sample data)', default: true }];

  async generateJson(req: JsonRequest): Promise<JsonResponse> {
    await new Promise((r) => setTimeout(r, 800));
    const json = req.schema === LEARN_MORE_SCHEMA ? MOCK_LEARN_MORE : MOCK_COMP;
    return { json, sources: [{ title: 'eBay sold listings', url: 'https://www.ebay.com/sch/i.html?LH_Sold=1' }] };
  }
}

export const MOCK_COMP: ModelCompResponse = {
  identification: {
    name: 'Pyrex Butterprint 403 mixing bowl',
    brand: 'Pyrex',
    model: '403',
    variant: 'Turquoise on white, 2.5 qt',
    era: '1957–1968',
    category: 'Vintage kitchenware',
  },
  priceTag: { found: true, price: '6.00', text: '$6' },
  conditionAssessment: 'Bright pattern with light utensil marks inside; no chips visible.',
  flaws: ['Light utensil marks on the interior'],
  missingAccessories: [],
  quickSalePrice: '28.00',
  marketAveragePrice: '38.00',
  topDollarPrice: '52.00',
  estimatedShipping: '12.50',
  conditionPricing: [
    { condition: 'Mint, glossy', price: '55.00' },
    { condition: 'Used, light marks', price: '36.00' },
    { condition: 'Dishwasher dull', price: '15.00' },
  ],
  soldComps: [
    { title: 'Vintage Pyrex 403 Butterprint Turquoise Bowl', price: '39.99', soldDate: '2026-12-02', condition: 'Used', source: 'eBay', url: '' },
    { title: 'Pyrex Butterprint 2.5 qt Mixing Bowl 403', price: '34.00', soldDate: '2026-11-21', condition: 'Used', source: 'eBay', url: '' },
    { title: 'Pyrex 403 Amish Butterprint Bowl Glossy', price: '51.00', soldDate: '2026-11-09', condition: 'Excellent', source: 'Etsy', url: '' },
  ],
  riskLevel: 'low',
  riskFactors: ['Glass must be double-boxed to ship safely'],
  questionsForSeller: ['Has it been through a dishwasher? Check for a dull, chalky pattern.', 'Run a finger around the rim for chips.'],
  confidence: 0.82,
  estimatedDaysToSell: '14',
  analysis: 'Sample data from the mock provider. Set AI_PROVIDER=gemini and GEMINI_API_KEY to run real autocomps.',
};

export const MOCK_LEARN_MORE: LearnMoreResponse = {
  summary: 'Butterprint is one of the most collected Pyrex patterns. Gloss and color decide the price.',
  priceDrivers: [
    { factor: 'Dishwasher damage', impact: 'A dull pattern cuts the price by more than half.' },
    { factor: 'Size', impact: 'The 404 (4 qt) sells for about 1.5x the 403.' },
  ],
  howToIdentify: ['"PYREX" and "403" stamped on the base', 'Amish farmer and wheat motif'],
  conditionGuide: [{ condition: 'Mint', whatItMeans: 'Glossy, no marks', price: '55.00' }],
  fakesAndPitfalls: ['Look for chips under the rim lip'],
  similarItems: [{ name: 'Pyrex 404 Butterprint', whyItMatters: 'Larger, sells higher', typicalPrice: '55.00' }],
  profitableFinds: [{ name: 'Pyrex Lucky in Love casserole', whatToLookFor: 'Hearts and four-leaf clovers', typicalProfit: '400.00' }],
  whereToSell: [{ platform: 'eBay', why: 'Largest Pyrex collector audience' }],
  listingTips: ['Photograph in daylight to show gloss'],
};
