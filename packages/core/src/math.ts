import { formatMoney } from './prompt';
import type {
  CompAssessment,
  CompItem,
  CompResult,
  FlipMath,
  FlipSettings,
  ModelCompResponse,
  PricedItem,
  Pricing,
  RiskLevel,
  TierProfit,
  Verdict,
} from './types';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** "123.45", "$1,234", " 99 " -> number; "", "n/a", negatives -> null. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '.' || cleaned === '-') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function tier(salePrice: number | null, cost: number, shipping: number, s: FlipSettings): TierProfit | null {
  if (salePrice === null) return null;
  const fees = round2((salePrice * s.marketplaceFeePercent) / 100 + s.flatFeePerOrder);
  const netProfit = round2(salePrice - fees - shipping - cost);
  return {
    salePrice,
    fees,
    shipping,
    netProfit,
    roiPercent: cost > 0 ? round2((netProfit / cost) * 100) : null,
  };
}

/** Profit math is done here, not by the model, so the numbers always add up. */
export function computeFlipMath(item: PricedItem, r: ModelCompResponse, s: FlipSettings): FlipMath {
  const totalCost = round2(item.askingPrice + item.acquisitionCost);
  const shipping = parsePrice(r.estimatedShipping) ?? 0;
  const quickSale = tier(parsePrice(r.quickSalePrice), totalCost, shipping, s);
  const marketAverage = tier(parsePrice(r.marketAveragePrice), totalCost, shipping, s);
  const topDollar = tier(parsePrice(r.topDollarPrice), totalCost, shipping, s);
  const feeShare = Math.min(s.marketplaceFeePercent / 100, 0.99);
  const breakEvenSalePrice = round2((totalCost + s.flatFeePerOrder + shipping) / (1 - feeShare));
  const clearsTarget =
    marketAverage !== null &&
    (marketAverage.roiPercent === null ? marketAverage.netProfit > 0 : marketAverage.roiPercent >= s.targetMarkupPercent);

  let maxBuyPrice: number | null = null;
  if (marketAverage) {
    const netBeforeCost = marketAverage.salePrice * (1 - feeShare) - s.flatFeePerOrder - shipping;
    const maxTotal = netBeforeCost / (1 + s.targetMarkupPercent / 100);
    maxBuyPrice = Math.max(0, Math.floor((maxTotal - item.acquisitionCost) * 100) / 100);
  }

  return { totalCost, quickSale, marketAverage, topDollar, breakEvenSalePrice, clearsTarget, maxBuyPrice };
}

const RISK_BASE: Record<RiskLevel, number> = { low: 15, medium: 40, high: 70 };

export function riskLevelFromScore(score: number): RiskLevel {
  if (score < 35) return 'low';
  if (score < 65) return 'medium';
  return 'high';
}

/**
 * Turns the model's answer and the math into a verdict the user can act on in
 * seconds. The model's own risk rating is a starting point; thin comps, low
 * confidence, wide price spreads and unmentioned flaws push the risk up.
 */
export function assessComp(item: PricedItem, r: ModelCompResponse, m: FlipMath, s: FlipSettings): CompAssessment {
  const reasons: string[] = [];
  const confidence = Math.min(1, Math.max(0, Number(r.confidence) || 0));
  let score = RISK_BASE[r.riskLevel] ?? RISK_BASE.medium;

  score += Math.round((1 - confidence) * 25);
  if (confidence < 0.5) reasons.push('Low confidence in the exact identification or comps.');

  const comps = r.soldComps?.length ?? 0;
  if (comps < 3) {
    score += 10;
    reasons.push(comps === 0 ? 'No sold comps were found.' : `Only ${comps} sold comp${comps === 1 ? '' : 's'} found.`);
  }

  if (m.quickSale && m.topDollar && m.marketAverage && m.marketAverage.salePrice > 0) {
    const spread = (m.topDollar.salePrice - m.quickSale.salePrice) / m.marketAverage.salePrice;
    if (spread > 1.5) {
      score += 10;
      reasons.push('Sold prices vary a lot, so condition and timing matter.');
    }
  }

  const issues = (r.flaws?.length ?? 0) + (r.missingAccessories?.length ?? 0);
  if (issues > 0) {
    score += Math.min(15, issues * 4);
    reasons.push(`${issues} flaw${issues === 1 ? '' : 's'} or missing part${issues === 1 ? '' : 's'} spotted.`);
  }

  const days = parsePrice(r.estimatedDaysToSell);
  if (days !== null && days > 60) {
    score += 5;
    reasons.push(`Slow seller: about ${Math.round(days)} days to sell.`);
  }

  const riskScore = Math.max(0, Math.min(100, score));
  const riskLevel = riskLevelFromScore(riskScore);
  const money = (n: number) => formatMoney(n, item.currencyCode);
  const mid = m.marketAverage;
  const low = m.quickSale;

  let verdict: Verdict;
  let headline: string;
  if (!mid) {
    verdict = 'unknown';
    headline = "Couldn't find sold comps for this exact item. Read the analysis before buying.";
  } else if (m.clearsTarget && (!low || low.netProfit >= 0) && riskLevel !== 'high') {
    verdict = 'buy';
    headline = `Buy it. About ${money(mid.netProfit)} profit at the market price${mid.roiPercent === null ? '' : ` (${Math.round(mid.roiPercent)}% ROI)`}.`;
  } else if (mid.netProfit > 0) {
    verdict = 'maybe';
    if (!m.clearsTarget) {
      headline = `Maybe. ${money(mid.netProfit)} profit is under your ${s.targetMarkupPercent}% target.`;
      reasons.unshift(`Market-price ROI is ${Math.round(mid.roiPercent ?? 0)}%, below your ${s.targetMarkupPercent}% target.`);
    } else if (low && low.netProfit < 0) {
      headline = `Maybe. Profitable at the market price, but a quick sale loses ${money(-low.netProfit)}.`;
    } else {
      headline = `Maybe. ${money(mid.netProfit)} profit, but the risk is high.`;
    }
  } else {
    verdict = 'pass';
    headline =
      mid.netProfit < 0
        ? `Pass. You'd likely lose ${money(-mid.netProfit)} after fees and shipping.`
        : 'Pass. It only breaks even after fees and shipping.';
  }

  if (verdict !== 'buy' && verdict !== 'unknown' && m.maxBuyPrice !== null && m.maxBuyPrice > 0 && m.maxBuyPrice < item.askingPrice) {
    reasons.unshift(`Offer ${money(m.maxBuyPrice)} or less to clear your target.`);
  }

  return { verdict, riskLevel, riskScore, headline, reasons };
}

/** Picks the buy price: what the user typed, else a price tag the model read, else none. */
export function resolvePricing(item: CompItem, r: ModelCompResponse): Pricing {
  const tagPrice = r.priceTag.found ? parsePrice(r.priceTag.price) : null;
  const tagText = tagPrice !== null ? r.priceTag.text : '';
  if (item.askingPrice !== null) return { askingPrice: item.askingPrice, source: 'user', tagText };
  if (tagPrice !== null) return { askingPrice: tagPrice, source: 'price_tag', tagText };
  return { askingPrice: null, source: 'none', tagText: '' };
}

/** Everything the app shows beyond the model's answer: buy price, profit math and verdict. */
export function evaluateComp(
  item: CompItem,
  r: ModelCompResponse,
  s: FlipSettings,
): Pick<CompResult, 'pricing' | 'math' | 'assessment'> {
  const pricing = resolvePricing(item, r);
  const priced: PricedItem = { ...item, askingPrice: pricing.askingPrice ?? 0 };
  const math = computeFlipMath(priced, r, s);
  const assessment = assessComp(priced, r, math, s);
  const money = (n: number) => formatMoney(n, item.currencyCode);

  if (pricing.source === 'none') {
    // Without a price there is no verdict, but the max offer still tells the user what to pay.
    assessment.verdict = 'unknown';
    assessment.reasons = assessment.reasons.filter((reason) => !reason.startsWith('Offer '));
    if (math.marketAverage) {
      assessment.headline =
        math.maxBuyPrice !== null && math.maxBuyPrice > 0
          ? `No price entered or found on a tag. Pay up to ${money(math.maxBuyPrice)} to hit your ${s.targetMarkupPercent}% target.`
          : `No price entered or found on a tag, and it doesn't sell for enough to hit your ${s.targetMarkupPercent}% target.`;
    }
  } else if (pricing.source === 'price_tag') {
    assessment.reasons.unshift(`Buy price ${money(pricing.askingPrice!)} read from the price tag.`);
  } else {
    const tag = parsePrice(r.priceTag.price);
    if (r.priceTag.found && tag !== null && Math.abs(tag - pricing.askingPrice!) >= 0.01) {
      assessment.reasons.push(`The price tag says ${money(tag)}; the math uses the ${money(pricing.askingPrice!)} you entered.`);
    }
  }
  return { pricing, math, assessment };
}
