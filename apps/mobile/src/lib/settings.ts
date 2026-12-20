import { DEFAULT_SETTINGS, type FlipSettings } from '@autocomps/core';
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

export interface AppSettings extends FlipSettings {
  serverUrl: string;
  accessToken: string;
  /** Empty means the server's default model. */
  model: string;
  currencyCode: string;
}

const KEY = 'settings.v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  ...DEFAULT_SETTINGS,
  serverUrl: process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8787',
  accessToken: process.env.EXPO_PUBLIC_API_TOKEN || '',
  model: '',
  currencyCode: 'USD',
};

function load(): AppSettings {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) } : DEFAULT_APP_SETTINGS;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

let current = load();
const listeners = new Set<() => void>();

export function getSettings(): AppSettings {
  return current;
}

export function saveSettings(patch: Partial<AppSettings>) {
  current = { ...current, ...patch };
  Storage.setItemSync(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSettings,
  );
}
