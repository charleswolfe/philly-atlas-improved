import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { recentZoningPermits } from '@/api/permits';
import { useWidthClass } from '@/layout/breakpoints';
import { AtlasMap } from '@/map/AtlasMap';
import { Choices, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

const RANGES = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
] as const;

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : '');

/** Citywide feed of newly issued zoning permits. */
export default function ZoningPermits() {
  const theme = useTheme();
  const c = theme.colors;
  const width = useWidthClass();
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<'7' | '30' | '90'>('7');
  const q = useQuery({ queryKey: ['zoning-permits', days], queryFn: ({ signal }) => recentZoningPermits(Number(days), signal) });
  const permits = q.data ?? [];
  const points = permits
    .filter((p) => p.lat != null && p.lon != null)
    .map((p) => ({ lat: p.lat!, lon: p.lon!, label: p.address ?? p.permitnumber }));

  const list = (
    <FlatList
      data={permits}
      keyExtractor={(p) => p.permitnumber}
      contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: insets.bottom + 12 }}
      ListHeaderComponent={
        <View style={{ gap: 8, paddingBottom: 4 }}>
          <Choices options={[...RANGES]} value={days} onChange={setDays} />
          <T variant="page">
            {q.isSuccess ? `${permits.length} zoning permits issued` : ' '} · Source: L&I. Tap a permit for details.
          </T>
          {q.isLoading ? <ActivityIndicator color={c.primary} /> : null}
          {q.isError ? <T style={{ color: c.danger }}>Couldn&apos;t load permits. Check your connection.</T> : null}
        </View>
      }
      renderItem={({ item: p }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/permit/[id]', params: { id: p.permitnumber } })}
          accessibilityRole="button"
          accessibilityLabel={`${p.address ?? 'Address not listed'}. ${fmt(p.permitissuedate)}. ${p.approvedscopeofwork || p.typeofwork || ''}. ${p.status ?? ''}`}
          accessibilityHint="Opens permit details">
          <Panel>
            <T style={{ fontWeight: '700' }}>{p.address ?? 'Address not listed'}</T>
            <T variant="caption">
              {fmt(p.permitissuedate)} · {p.permitnumber} · {p.status}
            </T>
            <T numberOfLines={2}>{p.approvedscopeofwork || p.typeofwork || p.permitdescription}</T>
          </Panel>
        </Pressable>
      )}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: 'Recent Zoning Permits' }} />
      {width === 'compact' ? (
        <>
          <View style={{ height: '32%' }}>
            <AtlasMap points={points} summary={`Map of ${points.length} recent zoning permits. The same permits are listed below.`} />
          </View>
          {list}
        </>
      ) : (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: width === 'expanded' ? 520 : 400 }}>{list}</View>
          <View style={{ flex: 1 }}>
            <AtlasMap points={points} summary={`Map of ${points.length} recent zoning permits. The same permits are listed beside it.`} />
          </View>
        </View>
      )}
    </View>
  );
}
