import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { currentLocale } from '@/i18n';

import { recentZoningPermits } from '@/api/permits';
import { useWidthClass } from '@/layout/breakpoints';
import { AtlasMap } from '@/map/AtlasMap';
import { Choices, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { OfflineBanner, OfflinePanel } from '@/components/OfflineNotice';
import { waitingForNetwork } from '@/lib/network';

const RANGES = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
] as const;

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(currentLocale(), { timeZone: 'America/New_York' }) : '');

/** Citywide feed of newly issued zoning permits. */
export default function ZoningPermits() {
  const { t } = useTranslation();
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
          {waitingForNetwork(q) ? null : <OfflineBanner />}
          <Choices options={RANGES.map((r) => ({ ...r, label: t(r.label) }))} value={days} onChange={setDays} />
          <T variant="page">
            {q.isSuccess ? t('{{count}} zoning permits issued', { count: permits.length }) : ' '} · {t('Source: L&I. Tap a permit for details.')}
          </T>
          {q.isLoading ? <ActivityIndicator color={c.primary} /> : null}
          {waitingForNetwork(q) ? <OfflinePanel /> : null}
          {q.isError ? <T testID="permits-error" style={{ color: c.danger }}>{t("Couldn't load permits. Check your connection.")}</T> : null}
        </View>
      }
      renderItem={({ item: p }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/permit/[id]', params: { id: p.permitnumber } })}
          testID="permit-row"
          accessibilityRole="button"
          accessibilityLabel={`${p.address ?? t('Address not listed')}. ${fmt(p.permitissuedate)}. ${p.approvedscopeofwork || p.typeofwork || ''}. ${p.status ?? ''}`}
          accessibilityHint={t('Opens permit details')}>
          <Panel>
            <T style={{ fontWeight: '700' }}>{p.address ?? t('Address not listed')}</T>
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
      <Stack.Screen options={{ title: t('Recent Zoning Permits') }} />
      {width === 'compact' ? (
        <>
          <View style={{ height: '32%' }}>
            <AtlasMap points={points} summary={t('Map of {{count}} recent zoning permits. The same permits are listed below.', { count: points.length })} />
          </View>
          {list}
        </>
      ) : (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: width === 'expanded' ? 520 : 400 }}>{list}</View>
          <View style={{ flex: 1 }}>
            <AtlasMap points={points} summary={t('Map of {{count}} recent zoning permits. The same permits are listed beside it.', { count: points.length })} />
          </View>
        </View>
      )}
    </View>
  );
}
