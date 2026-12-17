import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { RecentItem } from './recent';

const KEY = 'saved.v1';
const listeners = new Set<(items: RecentItem[]) => void>();
let cache: RecentItem[] | null = null;

async function load(): Promise<RecentItem[]> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as RecentItem[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

/** Saved properties, for code outside React (the background alert check). */
export const loadSaved = () => load();

async function save(items: RecentItem[]) {
  cache = items;
  listeners.forEach((l) => l(items));
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}

/** Saved (starred) properties, stored only on this device. */
export function useSaved() {
  const [items, setItems] = useState<RecentItem[]>(cache ?? []);
  useEffect(() => {
    listeners.add(setItems);
    load().then(setItems);
    return () => {
      listeners.delete(setItems);
    };
  }, []);
  const isSaved = useCallback((account: string) => items.some((i) => i.account === account), [items]);
  const toggle = useCallback(async (p: RecentItem) => {
    const current = await load();
    await save(
      current.some((i) => i.account === p.account)
        ? current.filter((i) => i.account !== p.account)
        : [{ account: p.account, address: p.address, unit: p.unit }, ...current],
    );
  }, []);
  const clear = useCallback(() => save([]), []);
  return { items, isSaved, toggle, clear };
}
