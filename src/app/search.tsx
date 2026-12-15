import { Redirect, useLocalSearchParams } from 'expo-router';

import { DEFAULT_TOPIC } from '@/features/topics';

/** Deep link entry: phillyatlas://search?q=1400%20John%20F%20Kennedy%20Blvd (iOS Shortcuts "Open URL", Android intents). */
export default function SearchLink() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const query = q?.trim();
  if (!query) return <Redirect href="/" />;
  return <Redirect href={{ pathname: '/[address]/[topic]', params: { address: query, topic: DEFAULT_TOPIC } }} />;
}
