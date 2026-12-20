import type { CompItem } from '@autocomps/core';
import { randomUUID } from 'expo-crypto';

import { runComp, runLearnMore } from './api';
import { deleteComp, getComp, insertComp, updateComp, type LocalMedia } from './db';
import { deleteMedia, persistMedia } from './media';

const message = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

/**
 * Saves the autocomp to history and runs it in the background, so the user
 * can go back to the list or start another while it works.
 */
export async function startComp(item: CompItem, picked: LocalMedia[]): Promise<string> {
  const id = randomUUID();
  const media = await persistMedia(id, picked);
  insertComp({
    id,
    createdAt: new Date().toISOString(),
    status: 'running',
    item,
    media,
    result: null,
    learnMore: null,
    error: null,
  });
  void execute(id);
  return id;
}

async function execute(id: string) {
  const rec = getComp(id);
  if (!rec) return;
  try {
    const result = await runComp(rec.item, rec.media);
    updateComp(id, { status: 'done', result, error: null });
  } catch (err) {
    updateComp(id, { status: 'error', error: message(err) });
  }
}

export function retryComp(id: string) {
  updateComp(id, { status: 'running', error: null });
  void execute(id);
}

const learnMoreInFlight = new Set<string>();

/** Fetches Learn More once and caches it on the record. */
export async function loadLearnMore(id: string): Promise<void> {
  const rec = getComp(id);
  if (!rec?.result || rec.learnMore || learnMoreInFlight.has(id)) return;
  learnMoreInFlight.add(id);
  try {
    const learnMore = await runLearnMore(rec.item, rec.result.response);
    updateComp(id, { learnMore });
  } finally {
    learnMoreInFlight.delete(id);
  }
}

export function removeComp(id: string) {
  deleteComp(id);
  deleteMedia(id);
}
