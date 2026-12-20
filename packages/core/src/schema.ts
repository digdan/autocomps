/**
 * JSON Schemas for the model's answers. Kept to the plain subset (type,
 * properties, required, items, enum, description) that every provider's
 * structured-output mode accepts.
 */

type JsonSchema = Record<string, unknown>;

const str = (description?: string): JsonSchema =>
  description ? { type: 'string', description } : { type: 'string' };

const strList = (description: string): JsonSchema => ({
  type: 'array',
  description,
  items: { type: 'string' },
});

const obj = (properties: Record<string, JsonSchema>, description?: string): JsonSchema => ({
  type: 'object',
  ...(description ? { description } : {}),
  properties,
  required: Object.keys(properties),
});

const PRICE = 'Plain decimal number as a string, e.g. "123.45", no currency symbol. Empty string if unknown.';

export const COMP_RESPONSE_SCHEMA: JsonSchema = obj({
  identification: obj(
    {
      name: str('Best exact name for the item, e.g. "Pyrex Butterprint 403 mixing bowl".'),
      brand: str(),
      model: str('Model or pattern number, if any.'),
      variant: str('Variant, generation, color or edition.'),
      era: str('Manufacturing era or year range.'),
      category: str('Resale category, e.g. "Vintage kitchenware".'),
    },
    'Exact identification from the photos and text.',
  ),
  priceTag: obj(
    {
      found: { type: 'boolean', description: 'True only if a price tag, sticker or sign with a readable price is visible.' },
      price: str(`The price on the tag. ${PRICE}`),
      text: str('The tag text as written, e.g. "$4.99" or "2 for $5". Empty if none.'),
    },
    'Any price tag, sticker or price sign visible in the photos or videos.',
  ),
  conditionAssessment: str('Condition as seen in the photos, in one or two sentences.'),
  flaws: strList('Flaws or signs of wear seen in the photos that the text does not mention.'),
  missingAccessories: strList('Parts, accessories, boxes or manuals that appear to be missing.'),
  quickSalePrice: str(`Quick-sale price: bottom 25th percentile of recent sold listings. ${PRICE}`),
  marketAveragePrice: str(`Market average: median of recent sold listings. ${PRICE}`),
  topDollarPrice: str(`Patient / top-dollar: top 25th percentile, e.g. cleaned and tested. ${PRICE}`),
  estimatedShipping: str(`What shipping the item to a buyer will cost. ${PRICE}`),
  conditionPricing: {
    type: 'array',
    description: 'What this item sells for in each condition grade.',
    items: obj({ condition: str('e.g. "New in box", "Used - good", "For parts"'), price: str(PRICE) }),
  },
  soldComps: {
    type: 'array',
    description: 'Recent SOLD listings used for the comp (not active asking prices). Up to 8.',
    items: obj({
      title: str(),
      price: str(PRICE),
      soldDate: str('YYYY-MM-DD if known, else empty.'),
      condition: str(),
      source: str('Marketplace, e.g. "eBay", "Reverb", "StockX".'),
      url: str('Listing URL if known, else empty.'),
    }),
  },
  riskLevel: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Overall risk of losing money on this flip.' },
  riskFactors: strList('Specific risks: fakes, condition unknowns, slow sellers, fragile shipping, thin comps, etc.'),
  questionsForSeller: strList('Red flags or missing parts to check or ask the seller about before buying.'),
  confidence: { type: 'number', description: 'From 0 to 1: confidence in the exact identification and the comps.' },
  estimatedDaysToSell: str('Typical days to sell at the market average, as a whole number string.'),
  analysis: str('Full plain-text write-up of identification, sold comps, price breakdown and profit math.'),
});

export const LEARN_MORE_SCHEMA: JsonSchema = obj({
  summary: str('Two or three sentences: what this item is and why it sells for what it does.'),
  priceDrivers: {
    type: 'array',
    description: 'The factors that set this item\'s price, most important first.',
    items: obj({ factor: str(), impact: str('How much it moves the price, with numbers where possible.') }),
  },
  howToIdentify: strList('Marks, labels, model numbers and details that confirm the exact item and its era.'),
  conditionGuide: {
    type: 'array',
    items: obj({ condition: str(), whatItMeans: str(), price: str(PRICE) }),
  },
  fakesAndPitfalls: strList('Reproductions, fakes, common hidden damage and other traps.'),
  similarItems: {
    type: 'array',
    description: 'Related items, variants or siblings a reseller should know about.',
    items: obj({ name: str(), whyItMatters: str(), typicalPrice: str(PRICE) }),
  },
  profitableFinds: {
    type: 'array',
    description: 'Highly profitable things in the same category to look for at garage sales, thrift and antique stores.',
    items: obj({ name: str(), whatToLookFor: str(), typicalProfit: str(PRICE) }),
  },
  whereToSell: {
    type: 'array',
    items: obj({ platform: str(), why: str() }),
  },
  listingTips: strList('How to photograph, title and describe the item to get top dollar.'),
});
