import type { CompItem, CompResult, LearnMoreResult } from '@autocomps/core';
import { openDatabaseSync } from 'expo-sqlite';
import { useEffect, useState } from 'react';

export interface LocalMedia {
  uri: string;
  kind: 'image' | 'video';
  mimeType: string;
  fileName: string;
}

export type CompStatus = 'running' | 'done' | 'error';

export interface CompRecord {
  id: string;
  createdAt: string;
  status: CompStatus;
  item: CompItem;
  media: LocalMedia[];
  result: CompResult | null;
  learnMore: LearnMoreResult | null;
  error: string | null;
}

interface Row {
  id: string;
  created_at: string;
  status: CompStatus;
  item: string;
  media: string;
  result: string | null;
  learn_more: string | null;
  error: string | null;
}

const db = openDatabaseSync('autocomps.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS comps (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL,
    item TEXT NOT NULL,
    media TEXT NOT NULL,
    result TEXT,
    learn_more TEXT,
    error TEXT
  );
  CREATE INDEX IF NOT EXISTS comps_created_at ON comps (created_at DESC);
`);

// Comps still "running" when the app was killed will never finish.
db.runSync(
  "UPDATE comps SET status = 'error', error = 'The app closed before this autocomp finished. Tap Retry.' WHERE status = 'running'",
);

function fromRow(r: Row): CompRecord {
  return {
    id: r.id,
    createdAt: r.created_at,
    status: r.status,
    item: JSON.parse(r.item),
    media: JSON.parse(r.media),
    result: r.result ? JSON.parse(r.result) : null,
    learnMore: r.learn_more ? JSON.parse(r.learn_more) : null,
    error: r.error,
  };
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function insertComp(rec: CompRecord) {
  db.runSync(
    'INSERT INTO comps (id, created_at, status, item, media, result, learn_more, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    rec.id,
    rec.createdAt,
    rec.status,
    JSON.stringify(rec.item),
    JSON.stringify(rec.media),
    rec.result ? JSON.stringify(rec.result) : null,
    rec.learnMore ? JSON.stringify(rec.learnMore) : null,
    rec.error,
  );
  notify();
}

export function updateComp(
  id: string,
  patch: Partial<Pick<CompRecord, 'status' | 'result' | 'learnMore' | 'error'>>,
) {
  const sets: string[] = [];
  const values: (string | null)[] = [];
  const set = (column: string, value: string | null) => {
    sets.push(`${column} = ?`);
    values.push(value);
  };
  if (patch.status !== undefined) set('status', patch.status);
  if (patch.result !== undefined) set('result', patch.result && JSON.stringify(patch.result));
  if (patch.learnMore !== undefined) set('learn_more', patch.learnMore && JSON.stringify(patch.learnMore));
  if (patch.error !== undefined) set('error', patch.error);
  if (!sets.length) return;
  db.runSync(`UPDATE comps SET ${sets.join(', ')} WHERE id = ?`, ...values, id);
  notify();
}

export function deleteComp(id: string) {
  db.runSync('DELETE FROM comps WHERE id = ?', id);
  notify();
}

export function getComp(id: string): CompRecord | null {
  const row = db.getFirstSync<Row>('SELECT * FROM comps WHERE id = ?', id);
  return row ? fromRow(row) : null;
}

export function listComps(): CompRecord[] {
  return db.getAllSync<Row>('SELECT * FROM comps ORDER BY created_at DESC').map(fromRow);
}

function useLive<T>(read: () => T, deps: unknown[]): T {
  const [value, setValue] = useState(read);
  useEffect(() => {
    const l = () => setValue(read());
    l();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

export function useComps(): CompRecord[] {
  return useLive(listComps, []);
}

export function useComp(id: string): CompRecord | null {
  return useLive(() => getComp(id), [id]);
}
