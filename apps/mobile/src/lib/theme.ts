import type { CompResult, RiskLevel, Verdict } from '@autocomps/core';

export const colors = {
  brand: '#0F7B4F',
  brandDark: '#0A5C3B',
  brandSoft: '#E3F4EC',
  bg: '#F5F6F4',
  card: '#FFFFFF',
  text: '#16201B',
  muted: '#5E6A64',
  border: '#E1E5E2',
  danger: '#C2362B',
  dangerSoft: '#FCE9E7',
  warn: '#B76E00',
  warnSoft: '#FFF2DC',
  neutralSoft: '#EDEFEE',
};

export const verdictStyle: Record<Verdict, { label: string; color: string; bg: string }> = {
  buy: { label: 'BUY', color: colors.brand, bg: colors.brandSoft },
  maybe: { label: 'MAYBE', color: colors.warn, bg: colors.warnSoft },
  pass: { label: 'PASS', color: colors.danger, bg: colors.dangerSoft },
  unknown: { label: 'NO COMPS', color: colors.muted, bg: colors.neutralSoft },
};

/** "Unknown" means no comps, unless comps were found and only the price is missing. */
export function verdictLabel(result: CompResult) {
  if (result.assessment.verdict === 'unknown' && result.math.marketAverage && result.pricing?.source === 'none') {
    return { ...verdictStyle.unknown, label: 'NO PRICE' };
  }
  return verdictStyle[result.assessment.verdict];
}

export const riskStyle: Record<RiskLevel, { label: string; color: string; bg: string }> = {
  low: { label: 'Low risk', color: colors.brand, bg: colors.brandSoft },
  medium: { label: 'Medium risk', color: colors.warn, bg: colors.warnSoft },
  high: { label: 'High risk', color: colors.danger, bg: colors.dangerSoft },
};

export const radius = { sm: 8, md: 14, lg: 20 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
