import type { LearnMoreResponse, ModelCompResponse, RiskLevel, SoldComp } from './types';

/**
 * Pulls the JSON object out of a model reply. Structured output usually gives
 * bare JSON, but some models wrap it in ```json fences or add a sentence.
 */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // fall through
    }
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return JSON.parse(trimmed.slice(start, end + 1));
  }
  throw new Error('The model did not return JSON.');
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(s).filter(Boolean) : []);
const objs = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const RISK: RiskLevel[] = ['low', 'medium', 'high'];

/** Fills in anything the model left out, so the app never trips on a missing field. */
export function normalizeCompResponse(raw: unknown): ModelCompResponse {
  const r = isObj(raw) ? raw : {};
  const id = isObj(r.identification) ? r.identification : {};
  const risk = s(r.riskLevel).toLowerCase() as RiskLevel;
  const confidence = Number(r.confidence);
  const tag = isObj(r.priceTag) ? r.priceTag : {};
  return {
    identification: {
      name: s(id.name),
      brand: s(id.brand),
      model: s(id.model),
      variant: s(id.variant),
      era: s(id.era),
      category: s(id.category),
    },
    priceTag: { found: tag.found === true || tag.found === 'true', price: s(tag.price), text: s(tag.text) },
    conditionAssessment: s(r.conditionAssessment),
    flaws: list(r.flaws),
    missingAccessories: list(r.missingAccessories),
    quickSalePrice: s(r.quickSalePrice),
    marketAveragePrice: s(r.marketAveragePrice),
    topDollarPrice: s(r.topDollarPrice),
    estimatedShipping: s(r.estimatedShipping),
    conditionPricing: objs(r.conditionPricing).map((c) => ({ condition: s(c.condition), price: s(c.price) })),
    soldComps: objs(r.soldComps).map(
      (c): SoldComp => ({
        title: s(c.title),
        price: s(c.price),
        soldDate: s(c.soldDate),
        condition: s(c.condition),
        source: s(c.source),
        url: s(c.url),
      }),
    ),
    riskLevel: RISK.includes(risk) ? risk : 'medium',
    riskFactors: list(r.riskFactors),
    questionsForSeller: list(r.questionsForSeller),
    confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.5,
    estimatedDaysToSell: s(r.estimatedDaysToSell),
    analysis: s(r.analysis),
  };
}

export function normalizeLearnMore(raw: unknown): LearnMoreResponse {
  const r = isObj(raw) ? raw : {};
  return {
    summary: s(r.summary),
    priceDrivers: objs(r.priceDrivers).map((d) => ({ factor: s(d.factor), impact: s(d.impact) })),
    howToIdentify: list(r.howToIdentify),
    conditionGuide: objs(r.conditionGuide).map((c) => ({
      condition: s(c.condition),
      whatItMeans: s(c.whatItMeans),
      price: s(c.price),
    })),
    fakesAndPitfalls: list(r.fakesAndPitfalls),
    similarItems: objs(r.similarItems).map((i) => ({
      name: s(i.name),
      whyItMatters: s(i.whyItMatters),
      typicalPrice: s(i.typicalPrice),
    })),
    profitableFinds: objs(r.profitableFinds).map((i) => ({
      name: s(i.name),
      whatToLookFor: s(i.whatToLookFor),
      typicalProfit: s(i.typicalProfit),
    })),
    whereToSell: objs(r.whereToSell).map((w) => ({ platform: s(w.platform), why: s(w.why) })),
    listingTips: list(r.listingTips),
  };
}
