import { formatMoney, parsePrice } from '@autocomps/core';

export function money(value: number | null | undefined, currency: string): string {
  return value === null || value === undefined ? '—' : formatMoney(value, currency);
}

/** Formats a model price string ("123.45"), or a dash when it is empty. */
export function priceText(value: string, currency: string): string {
  return money(parsePrice(value), currency);
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const days = Math.round(hr / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}
