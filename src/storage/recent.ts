import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import type { PropertyRef } from '@/api/search';

const RECENT_KEY = 'recent.v1';
const MAX_RECENT = 10;

export type RecentItem = Pick<PropertyRef, 'account' | 'address' | 'unit'>;

async function load(): Promise<RecentItem[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentItem[]) : [];
  } catch {
    return [];
  }
}

export async function addRecent(p: PropertyRef): Promise<void> {
  const items = (await load()).filter((i) => i.account !== p.account);
  items.unshift({ account: p.account, address: p.address, unit: p.unit });
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
}

/** Recent lookups, stored only on this device. */
export function useRecent() {
  const [items, setItems] = useState<RecentItem[]>([]);
  const refresh = useCallback(() => {
    load().then(setItems);
  }, []);
  useEffect(refresh, [refresh]);
  const clear = useCallback(async () => {
    await AsyncStorage.removeItem(RECENT_KEY);
    setItems([]);
  }, []);
  return { items, refresh, clear };
}
