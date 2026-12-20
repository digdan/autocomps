/** What the user typed on the "+" screen. Photos and videos travel separately. */
export interface CompItem {
  /** Optional: the model identifies the item from the photos when this is empty. */
  title: string;
  description: string;
  /**
   * The price the seller is asking, or the offer the user plans to make.
   * Null when left blank: the model then reads it from a price tag in the photos.
   */
  askingPrice: number | null;
  /** Any extra cost to get the item in hand (delivery, buyer's premium). Usually 0 at a yard sale. */
  acquisitionCost: number;
  /** ISO 4217 code, e.g. "USD". */
  currencyCode: string;
}

/** A CompItem whose buy price is known (typed in or read from a tag). */
export type PricedItem = CompItem & { askingPrice: number };

export type PriceSource = 'user' | 'price_tag' | 'none';

export interface Pricing {
  /** The buy price the math used, or null when none was entered or found. */
  askingPrice: number | null;
  source: PriceSource;
  /** What the tag said, when one was read. */
  tagText: string;
}

/** The user's resale assumptions, set in Settings. */
export interface FlipSettings {
  /** Net markup the flip must clear, as a percent of cost. 100 means "double my money". */
  targetMarkupPercent: number;
  /** Marketplace + payment fee taken from the sale price, as a percent. eBay is about 13.25. */
  marketplaceFeePercent: number;
  /** A flat per-order fee in currency units (e.g. 0.40). */
  flatFeePerOrder: number;
}

export const DEFAULT_SETTINGS: FlipSettings = {
  targetMarkupPercent: 50,
  marketplaceFeePercent: 13.25,
  flatFeePerOrder: 0.4,
};

export type RiskLevel = 'low' | 'medium' | 'high';

export interface SoldComp {
  title: string;
  price: string;
  soldDate: string;
  condition: string;
  source: string;
  url: string;
}

/**
 * Exactly what the model returns (see COMP_RESPONSE_SCHEMA). Prices are decimal
 * strings, or "" when the model could not find sold comps.
 */
export interface ModelCompResponse {
  identification: {
    name: string;
    brand: string;
    model: string;
    variant: string;
    era: string;
    category: string;
  };
  /** A price tag, sticker or sign seen in the photos. */
  priceTag: { found: boolean; price: string; text: string };
  conditionAssessment: string;
  flaws: string[];
  missingAccessories: string[];
  quickSalePrice: string;
  marketAveragePrice: string;
  topDollarPrice: string;
  estimatedShipping: string;
  conditionPricing: { condition: string; price: string }[];
  soldComps: SoldComp[];
  riskLevel: RiskLevel;
  riskFactors: string[];
  questionsForSeller: string[];
  /** 0 to 1: how sure the model is of the exact identification and the comps. */
  confidence: number;
  /** Days a typical listing takes to sell at the market average. */
  estimatedDaysToSell: string;
  analysis: string;
}

export interface WebSource {
  title: string;
  url: string;
}

export type Verdict = 'buy' | 'maybe' | 'pass' | 'unknown';

export interface TierProfit {
  salePrice: number;
  fees: number;
  shipping: number;
  netProfit: number;
  /** Net profit / total cost, as a percent. Null when the item cost nothing. */
  roiPercent: number | null;
}

export interface FlipMath {
  totalCost: number;
  quickSale: TierProfit | null;
  marketAverage: TierProfit | null;
  topDollar: TierProfit | null;
  /** Lowest sale price at which the flip still breaks even. */
  breakEvenSalePrice: number;
  clearsTarget: boolean;
  /** Highest price to pay and still clear the target at the market average. */
  maxBuyPrice: number | null;
}

export interface CompAssessment {
  verdict: Verdict;
  riskLevel: RiskLevel;
  /** 0 to 100, higher is riskier. */
  riskScore: number;
  /** One sentence the user can read in two seconds. */
  headline: string;
  reasons: string[];
}

/** What the server sends back for one autocomp. */
export interface CompResult {
  provider: string;
  model: string;
  createdAt: string;
  response: ModelCompResponse;
  pricing: Pricing;
  math: FlipMath;
  assessment: CompAssessment;
  sources: WebSource[];
}

/** What the model returns for "Learn More". */
export interface LearnMoreResponse {
  summary: string;
  priceDrivers: { factor: string; impact: string }[];
  howToIdentify: string[];
  conditionGuide: { condition: string; whatItMeans: string; price: string }[];
  fakesAndPitfalls: string[];
  similarItems: { name: string; whyItMatters: string; typicalPrice: string }[];
  profitableFinds: { name: string; whatToLookFor: string; typicalProfit: string }[];
  whereToSell: { platform: string; why: string }[];
  listingTips: string[];
}

export interface LearnMoreResult {
  provider: string;
  model: string;
  createdAt: string;
  response: LearnMoreResponse;
  sources: WebSource[];
}

/** One entry in GET /v1/models, so the app can offer a model picker. */
export interface ModelOption {
  id: string;
  provider: string;
  label: string;
  default?: boolean;
}
