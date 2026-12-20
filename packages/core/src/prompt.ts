import type { CompItem, FlipSettings, ModelCompResponse } from './types';

export interface PromptMedia {
  photos: number;
  videos: number;
}

export function formatMoney(value: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currencyCode}`;
  }
}

function feeClause(settings: FlipSettings, currencyCode: string): string {
  const parts: string[] = [];
  if (settings.marketplaceFeePercent > 0) parts.push(`a ${settings.marketplaceFeePercent}% marketplace fee`);
  if (settings.flatFeePerOrder > 0) parts.push(`${formatMoney(settings.flatFeePerOrder, currencyCode)} per order`);
  return parts.length ? ` and ${parts.join(' plus ')}` : '';
}

/**
 * The autocomp prompt. The first part is the reseller prompt the product was
 * specified with; the closing lines ask for the extra fields the app shows
 * (risk, seller questions, condition pricing, confidence).
 */
export function buildCompPrompt(item: CompItem, settings: FlipSettings, media: PromptMedia): string {
  const title = item.title.trim() || '(not given: identify the item from the photos)';
  const description = item.description.trim() || '(none)';
  const shipping = formatMoney(item.acquisitionCost, item.currencyCode);
  const buyPrice =
    item.askingPrice === null
      ? `not entered: read it from a price tag, sticker or sign in the photos if one is visible (+ ${shipping} other costs)`
      : `${formatMoney(item.askingPrice, item.currencyCode)} + ${shipping}`;
  const flatFee = feeClause(settings, item.currencyCode);
  const target = `${settings.targetMarkupPercent}%`;
  const attached =
    media.photos + media.videos === 0
      ? 'No photos or videos are attached, so rely on the title and description.'
      : `Attached: ${media.photos} photo(s) and ${media.videos} video(s).`;

  return `Act as an expert secondhand reseller and pricing analyst. Analyze the attached photos, title, and description to give me an accurate resale comp and flip evaluation.

**Item Details:**
- Title: ${title}
- Description: ${description}
- Asking / Buy Price: ${buyPrice}
- ${attached}

**Your Tasks:**
1. **Exact Identification:** Inspect the photos to identify the exact brand, model number, variant/generation, manufacturing era, and any flaws, missing accessories, or signs of wear not mentioned in the text.
2. **Sold Comps Lookup:** Search for recent *sold* listings (eBay sold comps, Reverb, StockX, or specialized marketplaces—ignore active unsold asking prices) for this exact model and condition.
3. **Price Breakdown:** Give me:
   - **Quick-Sale Price** (bottom 25th percentile of recent sales)
   - **Market Average Price** (median of recent sales)
   - **Patient/Top-Dollar Price** (top 25th percentile, e.g., if cleaned/tested)
4. **Net Profit & Margin Math:** Calculate my estimated net profit and ROI after estimated shipping costs${flatFee}. Tell me if it clears a ${target} net markup and flag any red flags or missing parts to ask the seller about before buying.

I am standing in a garage sale, thrift store or antique store deciding right now, so also:
- List what this item sells for in each condition grade ("conditionPricing").
- Rate the risk of losing money ("riskLevel") and list the specific risks ("riskFactors"): fakes and reproductions, untested electronics, hidden damage, thin or inconsistent comps, slow sell-through, fragile or oversized shipping.
- Put each thing to check or ask the seller in "questionsForSeller".
- If a price tag, sticker or price sign is visible and readable, report it in "priceTag"; otherwise set "found" to false. Never guess a tag price you cannot read.${item.askingPrice === null ? ' Use the tag price as my buy price for the profit math.' : ''}
- Give "confidence" from 0 to 1 for the identification and comps. Be honest: if the photos are unclear or comps are thin, say so and lower it.

**Answer format:** Reply with JSON only, matching the response schema. Give every price as a plain decimal number in ${item.currencyCode}, such as "123.45", with no currency symbol. "estimatedShipping" is what shipping the item to a buyer will cost. Put your full write-up of all four tasks in "analysis" as plain text. If you can't find sold comps for this exact item, leave the prices empty and say why in "analysis".`;
}

/** The "Learn More" prompt: a deeper dive built on a finished autocomp. */
export function buildLearnMorePrompt(item: CompItem, comp: ModelCompResponse): string {
  const id = comp.identification;
  const name = id.name || item.title || 'this item';
  return `Act as an expert secondhand reseller teaching a newer reseller. We just comped this item:

- Item: ${name}
- Brand / model / variant / era: ${[id.brand, id.model, id.variant, id.era].filter(Boolean).join(' / ') || 'unknown'}
- Category: ${id.category || 'unknown'}
- Condition seen: ${comp.conditionAssessment || 'unknown'}
- Comp prices (${item.currencyCode}): quick sale ${comp.quickSalePrice || '?'}, market average ${comp.marketAveragePrice || '?'}, top dollar ${comp.topDollarPrice || '?'}
- Asking price: ${item.askingPrice === null ? 'unknown' : formatMoney(item.askingPrice, item.currencyCode)}

Search recent sold listings and collector or reseller sources, then explain:
1. Exactly what makes this item sell for that price: the price drivers, most important first, with numbers.
2. How to identify the exact item and era on the spot: marks, labels, model numbers, materials.
3. A condition guide: what each grade looks like and what it sells for.
4. Fakes, reproductions, hidden damage and other traps.
5. Similar items, variants or siblings worth knowing, and what they sell for.
6. Other highly profitable things in this category to look for at garage sales, thrift stores and antique stores, with what to look for and typical profit.
7. Where to sell it and why.
8. How to list it for top dollar.

Reply with JSON only, matching the response schema. Give every price as a plain decimal number in ${item.currencyCode}, with no currency symbol.`;
}
