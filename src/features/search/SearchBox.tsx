import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { reportNoResults } from '@/analytics/telemetry';
import { useAnalytics } from '@/analytics/useAnalytics';
import { classifyQuery, type PropertyRef, searchProperties } from '@/api/search';
import { DEFAULT_TOPIC } from '@/features/topics';
import { type RecentItem, useRecent } from '@/storage/recent';
import { useWatch } from '@/features/watch/useWatch';
import { useSaved } from '@/storage/saved';
import { bevel, Field, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { useIsOnline } from '@/lib/network';

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function openProperty(p: Pick<PropertyRef, 'account' | 'address' | 'unit'>, topic: string = DEFAULT_TOPIC) {
  // Units share an address, so use the account number to keep the exact unit.
  const key = p.unit ? p.account : p.address;
  router.push({ pathname: '/[address]/[topic]', params: { address: key, topic } });
}

/** Address / OPA / DOR search with suggestions and recent lookups. */
export function SearchBox({ initial = '', autoFocus = false }: { initial?: string; autoFocus?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  const [text, setText] = useState(initial);
  const [focused, setFocused] = useState(autoFocus);
  const debounced = useDebounced(text.trim(), 300);
  const recent = useRecent();
  const saved = useSaved();
  const watch = useWatch();
  const { trackFeature } = useAnalytics();
  const online = useIsOnline();

  const suggestions = useQuery({
    queryKey: ['search', debounced],
    queryFn: async ({ signal }) => {
      const results = await searchProperties(debounced, signal, 8);
      if (!results.length) reportNoResults('suggestions', classifyQuery(debounced), debounced.length);
      return results;
    },
    enabled: debounced.length >= 3 || classifyQuery(debounced) !== 'address',
    staleTime: 5 * 60_000,
  });

  const submit = () => {
    const q = text.trim();
    if (!q) return;
    Keyboard.dismiss();
    setFocused(false);
    // Only the kind of query (address / OPA / DOR), never the text.
    trackFeature('search_submitted', { query_kind: classifyQuery(q), had_suggestions: !!suggestions.data?.length });
    const first = suggestions.data?.[0];
    if (first && debounced === q) openProperty(first);
    else router.push({ pathname: '/[address]/[topic]', params: { address: q, topic: DEFAULT_TOPIC } });
  };

  const pick = (p: RecentItem) => {
    trackFeature('search_result_picked', { source: text.trim() ? 'suggestion' : 'recent' });
    Keyboard.dismiss();
    setFocused(false);
    setText(p.address);
    openProperty(p);
  };

  const showList = focused && (text.trim().length > 0 || recent.items.length > 0 || saved.items.length > 0);
  const savedAccounts = new Set(saved.items.map((i) => i.account));
  const list: RecentItem[] = text.trim()
    ? (suggestions.data ?? [])
    : [...saved.items, ...recent.items.filter((i) => !savedAccounts.has(i.account))];

  return (
    <View>
      <Field
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        onFocus={() => {
          setFocused(true);
          recent.refresh();
        }}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        autoFocus={autoFocus}
        placeholder={t('Address, OPA account, or DOR number')}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="characters"
        clearButtonMode="while-editing"
        accessibilityLabel={t('Search for an address, OPA account, or DOR number')}
        accessibilityHint={t('Suggestions appear below as you type')}
        style={theme.style === 'win95' ? undefined : { backgroundColor: c.surface }}
      />
      {showList ? (
        <View
          style={[
            { backgroundColor: c.surface, marginTop: 4, maxHeight: 320 },
            theme.style === 'win95'
              ? bevel(theme)
              : { borderRadius: theme.radius, borderWidth: 1, borderColor: c.border, overflow: 'hidden' },
          ]}>
          {!text.trim() ? (
            <T variant="caption" style={{ paddingHorizontal: 12, paddingTop: 8 }}>
              {saved.items.length ? t('Saved & recent') : t('Recent')}
            </T>
          ) : null}
          {suggestions.isFetching && text.trim() ? <ActivityIndicator style={{ padding: 12 }} color={c.primary} /> : null}
          {list.map((p) => (
            <Pressable
              key={p.account}
              onPress={() => pick(p)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                paddingHorizontal: 12,
                paddingVertical: 10,
                backgroundColor: pressed ? (theme.style === 'win95' ? c.primary : c.surfaceAlt) : 'transparent',
              })}>
              <T>
                {savedAccounts.has(p.account) ? '★ ' : ''}
                {p.address}
                {p.unit ? ` · ${t('Unit {{unit}}', { unit: p.unit })}` : ''}
              </T>
              <T variant="caption">
                OPA #{p.account}
                {watch?.unseen[p.account]?.length ? ` · ${t('New activity: {{count}}', { count: watch.unseen[p.account].length })}` : ''}
              </T>
            </Pressable>
          ))}
          {text.trim() && !suggestions.isFetching && suggestions.isSuccess && list.length === 0 ? (
            <T variant="caption" style={{ padding: 12 }}>
          {t('No Philadelphia properties match. This app covers Philadelphia addresses only.')}
        </T>
          ) : null}
          {!online && text.trim() && !list.length ? (
            <T testID="search-offline" variant="caption" style={{ padding: 12 }}>
              {t('Search needs an internet connection. Saved and recent properties still open.')}
            </T>
          ) : null}
          {suggestions.isError && text.trim() ? (
            <T variant="caption" style={{ padding: 12, color: c.danger }}>
          {t('Search is unavailable right now. Check your connection.')}
        </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
