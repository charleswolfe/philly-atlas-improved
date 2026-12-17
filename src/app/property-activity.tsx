import { useQuery } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { recentAssessmentUpdates, recentDeeds } from '@/api/activity';
import type { Topic } from '@/features/topics';
import { currentLocale } from '@/i18n';
import { useWidthClass } from '@/layout/breakpoints';
import { AtlasMap } from '@/map/AtlasMap';
import { Choices, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { OfflineBanner, OfflinePanel } from '@/components/OfflineNotice';
import { waitingForNetwork } from '@/lib/network';

type Kind = 'deeds' | 'assessments';

const KINDS = [
  { key: 'deeds', label: 'Sales & deeds' },
  { key: 'assessments', label: 'Assessment updates' },
] as const;

type Item = {
  key: string;
  title: string;
  date: string | null;
  detail: string;
  lat: number | null;
  lon: number | null;
  /** OPA account, or the address when the record has none; both open the property page. */
  target: string | null;
  topic: Topic;
};

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString(currentLocale(), { timeZone: 'America/New_York' }) : '');
const fmtMoney = (n: number | null) =>
  n && n > 1 ? Math.round(n).toLocaleString(currentLocale(), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }) : null;

/** Citywide feed of the newest recorded deeds and assessment updates. */
export default function PropertyActivity() {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  const width = useWidthClass();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>('deeds');
  /** Key of the record picked on the map: highlighted in the list and ringed on the map. */
  const [selected, setSelected] = useState<string | null>(null);
  const listRef = useRef<FlatList<Item>>(null);
  const changeKind = (k: Kind) => {
    setKind(k);
    setSelected(null);
  };

  const q = useQuery({
    queryKey: ['property-activity', kind],
    queryFn: async ({ signal }): Promise<Item[]> => {
      if (kind === 'deeds') {
        const rows = await recentDeeds(signal);
        return rows.map((r, n) => {
          const address = [r.street_address, r.unit_num ? t('Unit {{unit}}', { unit: r.unit_num }) : null].filter(Boolean).join(' ');
          return {
            // One deed can list the same property twice, so the position keeps keys unique.
            key: `${r.document_id}-${r.opa_account_num ?? r.street_address}-${n}`,
            title: address || t('Address not listed'),
            date: r.recording_date,
            detail: [
              r.document_type,
              fmtMoney(r.total_consideration) &&
                (r.property_count && r.property_count > 1
                  ? t('{{price}} for {{count}} properties', { price: fmtMoney(r.total_consideration), count: r.property_count })
                  : fmtMoney(r.total_consideration)),
            ]
              .filter(Boolean)
              .join(' · '),
            lat: r.lat,
            lon: r.lon,
            target: r.opa_account_num || r.street_address,
            topic: 'deeds',
          };
        });
      }
      const rows = await recentAssessmentUpdates(signal);
      return rows.map((r) => ({
        key: r.parcel_number,
        title: [r.location, r.unit ? t('Unit {{unit}}', { unit: r.unit }) : null].filter(Boolean).join(' ') || t('Address not listed'),
        date: r.assessment_date,
        detail: [r.category_code_description, fmtMoney(r.market_value) && t('Market value {{value}}', { value: fmtMoney(r.market_value) })]
          .filter(Boolean)
          .join(' · '),
        lat: r.lat,
        lon: r.lon,
        target: r.parcel_number,
        topic: 'property',
      }));
    },
  });

  const items = q.data ?? [];
  const mapped = items.map((item, index) => ({ item, index })).filter(({ item }) => item.lat != null && item.lon != null);
  const points = mapped.map(({ item }) => ({ lat: item.lat!, lon: item.lon!, label: item.title }));
  const latest = items[0]?.date;
  const selectedItem = selected ? items.find((i) => i.key === selected) : undefined;
  const highlight = selectedItem?.lat != null && selectedItem.lon != null ? { lat: selectedItem.lat, lon: selectedItem.lon, label: selectedItem.title } : undefined;

  // Tapping a dot on the map highlights its record and scrolls the list to it.
  const onPointPress = (pointIndex: number) => {
    const hit = mapped[pointIndex];
    if (!hit) return;
    setSelected(hit.item.key);
    listRef.current?.scrollToIndex({ index: hit.index, viewPosition: 0.1, animated: true });
    AccessibilityInfo.announceForAccessibility(hit.item.title);
  };

  const list = (
    <FlatList
      ref={listRef}
      data={items}
      extraData={selected}
      // Rows not laid out yet: jump near the estimated spot, then land on the row once it is measured.
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
        setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.1, animated: true }), 100);
      }}
      keyExtractor={(i) => i.key}
      contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: insets.bottom + 12 }}
      ListHeaderComponent={
        <View style={{ gap: 8, paddingBottom: 4 }}>
          {waitingForNetwork(q) ? null : <OfflineBanner />}
          <Choices options={KINDS.map((k) => ({ ...k, label: t(k.label) }))} value={kind} onChange={changeKind} />
          <T variant="page">
            {kind === 'deeds'
              ? t('Newest recorded deeds in City open data. Documents appear a few weeks after recording. Names are on each property’s Deeds tab.')
              : t('Properties whose assessment record the Office of Property Assessment updated most recently.')}
          </T>
          {q.isSuccess && latest ? <T variant="caption">{t('{{count}} records, newest {{date}}', { count: items.length, date: fmtDate(latest) })}</T> : null}
          {q.isLoading ? <ActivityIndicator color={c.primary} /> : null}
          {waitingForNetwork(q) ? <OfflinePanel /> : null}
          {q.isError ? (
            <T testID="activity-error" style={{ color: c.danger }}>
              {t("Couldn't load property activity. Check your connection.")}
            </T>
          ) : null}
        </View>
      }
      renderItem={({ item: i }) => {
        const active = i.key === selected;
        return (
        <Pressable
          disabled={!i.target}
          onPress={() => i.target && router.push({ pathname: '/[address]/[topic]', params: { address: i.target, topic: i.topic } })}
          testID="activity-row"
          accessibilityRole="button"
          accessibilityLabel={`${i.title}. ${fmtDate(i.date)}. ${i.detail}`}
          accessibilityHint={t('Opens this property')}
          accessibilityState={{ selected: active }}>
          <Panel style={active ? { borderColor: c.primary, borderWidth: 2, backgroundColor: c.surfaceAlt } : undefined}>
            <T style={{ fontWeight: '700', color: i.target ? c.link : c.text }}>{i.title}</T>
            <T variant="caption">{fmtDate(i.date)}</T>
            {i.detail ? <T numberOfLines={2}>{i.detail}</T> : null}
          </Panel>
        </Pressable>
        );
      }}
    />
  );


  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: t('Recent Property Activity') }} />
      {width === 'compact' ? (
        <>
          <View style={{ height: '32%' }}>
            <AtlasMap points={points} highlight={highlight} onPointPress={onPointPress} summary={t('Map of {{count}} recent property records. The same records are listed below.', { count: points.length })} />
          </View>
          {list}
        </>
      ) : (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ width: width === 'expanded' ? 520 : 400 }}>{list}</View>
          <View style={{ flex: 1 }}>
            <AtlasMap points={points} highlight={highlight} onPointPress={onPointPress} summary={t('Map of {{count}} recent property records. The same records are listed beside it.', { count: points.length })} />
          </View>
        </View>
      )}
    </View>
  );
}
