import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { reportNoResults, reportTopicLoad } from '@/analytics/telemetry';
import { useAnalytics } from '@/analytics/useAnalytics';
import { classifyQuery, propertyAt, resolveProperty } from '@/api/search';
import {
  ACTIVITY_LABELS,
  type ActivityDays,
  type ActivityType,
  fetchTopic,
  type MapPoint,
  type Shape,
} from '@/api/topics';
import { BottomSheet, type Detent, sheetPositions } from '@/components/BottomSheet';
import { IconButton } from '@/components/IconButton';
import { OfflineBanner, OfflinePanel } from '@/components/OfflineNotice';
import { SectionView } from '@/components/SectionView';
import { openProperty } from '@/features/search/SearchBox';
import { waitingForNetwork } from '@/lib/network';
import { openExternal } from '@/lib/openExternal';
import { DEFAULT_TOPIC, isTopic, type Topic, TOPIC_LABELS, TOPICS } from '@/features/topics';
import { useWidthClass } from '@/layout/breakpoints';
import { AtlasMap } from '@/map/AtlasMap';
import { LayerPickerButton } from '@/map/LayerPicker';
import { addRecent } from '@/storage/recent';
import { baselineSaved } from '@/features/watch/alerts';
import { NewActivity } from '@/features/watch/NewActivity';
import { useSaved } from '@/storage/saved';
import { bevel, Button, Choices, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

const NO_POINTS: MapPoint[] = [];
const NO_SHAPES: Shape[] = [];

const DAYS: { key: `${ActivityDays}`; label: string }[] = [
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: '365', label: 'Last year' },
];

/** One property, one topic. URL matches Atlas: /1400 JOHN F KENNEDY BLVD/property */
export default function TopicScreen() {
  const { t, i18n } = useTranslation();
  const params = useLocalSearchParams<{ address: string; topic: string; map?: string }>();
  const topic: Topic = isTopic(params.topic) ? params.topic : DEFAULT_TOPIC;
  const theme = useTheme();
  const c = theme.colors;
  const width = useWidthClass();
  const insets = useSafeAreaInsets();
  const { trackFeature } = useAnalytics();
  const saved = useSaved();
  const [activity, setActivity] = useState<ActivityType>('311');
  const [days, setDays] = useState<ActivityDays>(30);

  const prop = useQuery({
    queryKey: ['resolve', params.address],
    queryFn: async ({ signal }) => {
      const found = await resolveProperty(params.address, signal);
      if (!found) reportNoResults('property_page', classifyQuery(params.address), params.address.length);
      return found;
    },
  });
  const p = prop.data ?? null;

  useEffect(() => {
    if (p) addRecent(p).catch(() => {});
  }, [p]);

  const opts = topic === 'nearby-activity' ? { activity, days } : {};
  const sections = useQuery({
    // Results contain translated labels, so cache them per language.
    queryKey: ['topic', topic, p?.account, opts, i18n.language],
    queryFn: async ({ signal }) => {
      const started = Date.now();
      try {
        const result = await fetchTopic(topic, p!, opts, signal);
        reportTopicLoad(topic, Date.now() - started, true, result.sections.length);
        return result;
      } catch (e) {
        if (!signal.aborted) reportTopicLoad(topic, Date.now() - started, false, 0);
        throw e;
      }
    },
    enabled: !!p,
  });

  // Tell screen-reader users when a topic finishes loading or fails (the spinner is silent).
  useEffect(() => {
    if (sections.isSuccess) AccessibilityInfo.announceForAccessibility(t('{{topic}} loaded', { topic: t(TOPIC_LABELS[topic]) }));
    else if (sections.isError) AccessibilityInfo.announceForAccessibility(t('{{topic}} could not load', { topic: t(TOPIC_LABELS[topic]) }));
  }, [sections.isSuccess, sections.isError, topic, t]);

  const points: MapPoint[] = sections.data?.points ?? NO_POINTS;
  const [highlight, setHighlight] = useState<{ lat: number; lon: number; label: string } | null>(null);
  const shapes: Shape[] = sections.data?.shapes ?? NO_SHAPES;
  /** Tablets: map beside the content, or map only. */
  const [mapMode, setMapModeState] = useState<'split' | 'full'>(params.map === 'full' ? 'full' : 'split');
  const setMapMode = (mode: 'split' | 'full') => {
    setMapModeState(mode);
    trackFeature('map_mode_changed', { mode, topic });
  };
  /** Phones: how far the details sheet is pulled up over the map. ?map=full|hidden still work in links. */
  const [detent, setDetentState] = useState<Detent>(params.map === 'full' ? 'peek' : params.map === 'hidden' ? 'full' : 'half');
  const setDetent = useCallback(
    (d: Detent) => {
      setDetentState(d);
      trackFeature('sheet_detent_changed', { detent: d, topic });
    },
    [trackFeature, topic],
  );
  const { height: windowHeight } = useWindowDimensions();
  const sheet = sheetPositions(windowHeight, insets.top, insets.bottom);
  const setTopic = (t: Topic) => {
    setHighlight(null);
    router.setParams({ topic: t });
  };
  const onMapPress = async (lat: number, lon: number) => {
    const hit = await propertyAt(lat, lon).catch(() => null);
    trackFeature('map_property_tap', { found: !!hit, topic });
    if (hit && hit.account !== p?.account) openProperty(hit, topic);
  };
  const share = () => {
    if (!p) return;
    trackFeature('property_shared', { topic });
    Share.share({
      message: `${p.address} – Philly Atlas Improved\nphillyatlas://${encodeURIComponent(p.address)}/${topic}`,
    }).catch(() => {});
  };
  // Google Street View, not Atlas's Cyclomedia imagery: Atlas shows Cyclomedia under the City's own
  // license, and Cyclomedia's API terms don't allow other apps to show it to the public without its
  // written approval (https://developer.cyclomedia.com/terms/, sections 1.1 and 3).
  const streetView = () => {
    if (!p) return;
    trackFeature('street_view_opened', { topic });
    openExternal(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat},${p.lon}`, 'Street View', 'property_header', { system: true });
  };

  const header = (
    <View style={[{ gap: 10 }, theme.style === 'win95' ? [{ backgroundColor: c.surface, padding: 8 }, bevel(theme)] : null]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: '100%' }}>
          <T variant="heading" accessibilityRole="header" numberOfLines={2}>
            {p ? p.address : params.address}
          </T>
          {p ? (
            <T variant="caption">
              {p.unit ? `${t('Unit {{unit}}', { unit: p.unit })} · ` : ''}PHILADELPHIA, PA {p.zip ?? ''} · OPA #{p.account}
            </T>
          ) : null}
        </View>
        {p ? (
          <Button
            label={saved.isSaved(p.account) ? `★ ${t('Saved')}` : `☆ ${t('Save')}`}
            kind="secondary"
            accessibilityLabel={saved.isSaved(p.account) ? t('Remove from saved properties') : t('Save this property')}
            onPress={() => {
              const saving = !saved.isSaved(p.account);
              trackFeature('property_saved_toggled', { saved: saving });
              // With alerts on, record what the property has today so only later records alert.
              saved.toggle(p).then(() => (saving ? baselineSaved(p.account) : undefined));
            }}
          />
        ) : null}
        {p ? <Button label={t('Share')} kind="secondary" onPress={share} /> : null}
        {p ? (
          <Button label={t('Street View')} kind="secondary" accessibilityHint={t('Opens Google Street View at this property')} onPress={streetView} />
        ) : null}
      </View>
      {width === 'compact' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -12 }} contentContainerStyle={{ paddingHorizontal: 12 }}>
          <Choices options={TOPICS.map((k) => ({ key: k, label: t(TOPIC_LABELS[k]) }))} value={topic} onChange={setTopic} wrap={false} />
        </ScrollView>
      ) : (
        <Choices options={TOPICS.map((k) => ({ key: k, label: t(TOPIC_LABELS[k]) }))} value={topic} onChange={setTopic} />
      )}
      {topic === 'nearby-activity' ? (
        <View style={{ gap: 6 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -12 }} contentContainerStyle={{ paddingHorizontal: 12 }}>
            <Choices
              options={(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((k) => ({ key: k, label: t(ACTIVITY_LABELS[k]) }))}
              value={activity}
              onChange={(a) => {
                setActivity(a);
                trackFeature('nearby_activity_filter', { activity: a, days });
              }}
              wrap={false}
            />
          </ScrollView>
          <Choices options={DAYS.map((d) => ({ ...d, label: t(d.label) }))} value={`${days}`} onChange={(d) => setDays(Number(d) as ActivityDays)} />
        </View>
      ) : null}
    </View>
  );

  const content = (() => {
    if (prop.isLoading) return <ActivityIndicator accessibilityLabel={t('Loading property')} style={{ marginTop: 24 }} color={c.primary} />;
    // testIDs mark each outcome for the UI tests in .maestro/.
    // Offline and never loaded on this device: say so, rather than spin or claim "Not found".
    if (waitingForNetwork(prop)) return <OfflinePanel />;
    if (prop.isError)
      return (
        <Panel testID="topic-error" title={t("Couldn't load")}>
          <T>{t('Check your connection and try again.')}</T>
        </Panel>
      );
    if (!p)
      return (
        <Panel testID="topic-not-found" title={t('Not found')}>
          <T>{t('No Philadelphia property matches “{{query}}”. This app covers Philadelphia addresses only.', { query: params.address })}</T>
        </Panel>
      );
    if (waitingForNetwork(sections)) return <OfflinePanel />;
    if (sections.isLoading)
      return <ActivityIndicator accessibilityLabel={t('Loading {{topic}}', { topic: t(TOPIC_LABELS[topic]) })} style={{ marginTop: 24 }} color={c.primary} />;
    if (sections.isError)
      return (
        <Panel testID="topic-error" title={t("Couldn't load")}>
          <T>{t("Some City data services didn't respond.")}</T>
          <Button label={t('Try again')} onPress={() => sections.refetch()} />
        </Panel>
      );
    return (
      <View style={{ gap: 12 }}>
        {/* Small marker at the top: UI tests check for it, and a long list's center can be off screen. */}
        <View testID={`topic-loaded-${topic}`} style={{ height: 1, marginBottom: -13 }} />
        {(sections.data?.sections ?? []).map((s, i) => (
          <SectionView
            key={`${topic}-${i}`}
            section={s}
            highlighted={highlight ? `${highlight.lat},${highlight.lon}` : null}
            onHighlight={(pt) => {
              setHighlight(pt);
              // Show the map so the highlighted place is visible.
              if (width === 'compact' && detent === 'full') setDetentState('half');
              trackFeature('result_highlighted', { topic });
            }}
          />
        ))}
      </View>
    );
  })();

  const body = (
    <View style={{ gap: 12 }}>
      {waitingForNetwork(prop) || waitingForNetwork(sections) ? null : <OfflineBanner />}
      {p ? <NewActivity account={p.account} onOpenTopic={setTopic} /> : null}
      {content}
    </View>
  );

  const footer = (
    <T variant="page" style={{ textAlign: 'center', paddingVertical: 12 }}>
          {t('Data: City of Philadelphia. Not affiliated with the City of Philadelphia.')}
        </T>
  );

  // Tablets only; on phones the details sheet does this.
  const mapToggle =
    width === 'compact' ? null : mapMode === 'full' ? (
      <IconButton glyph="⤡" label={t('Show details')} onPress={() => setMapMode('split')} />
    ) : (
      <IconButton glyph="⤢" label={t('Full-screen map')} onPress={() => setMapMode('full')} />
    );

  const toolbar = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <IconButton glyph="‹" label={t('Back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ flex: 1 }} />
      <LayerPickerButton />
      {mapToggle}
      <IconButton glyph="⌕" label={t('New search')} onPress={() => router.dismissTo('/')} />
    </View>
  );

  const mapSummary = p
    ? [
        t('Map of {{address}}', { address: p.address }),
        shapes.length ? t('showing {{topic}} outlines', { topic: t(TOPIC_LABELS[topic]) }) : null,
        points.length ? t('{{count}} nearby places', { count: points.length }) : null,
        t('The same information is in the list.'),
      ]
        .filter(Boolean)
        .join('. ')
    : t('Map');
  const map = <AtlasMap basemap={topic === 'deeds' ? 'dor' : undefined} summary={mapSummary} center={p ?? undefined} points={points} shapes={shapes} highlight={highlight ?? undefined} onPress={onMapPress} paddingTop={width === 'compact' ? insets.top + 50 : 0} paddingBottom={width === 'compact' ? windowHeight - sheet[detent === 'full' ? 'half' : detent] : 0} />;

  // Tablets, full-screen map: map only, with a slim address bar at the bottom.
  if (mapMode === 'full' && width !== 'compact') {
    return (
      <View style={{ flex: 1, backgroundColor: c.background }}>
        {map}
        <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 6, left: insets.left + 12, right: insets.right + 12 }}>
          {toolbar}
        </View>
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: insets.left + 12, right: insets.right + 60, bottom: insets.bottom + 12 }}>
          <Panel>
            <T variant="title" numberOfLines={1}>
              {p ? p.address : params.address}
            </T>
            <T variant="caption">{t(TOPIC_LABELS[topic])}</T>
          </Panel>
        </View>
      </View>
    );
  }

  // Tablets and unfolded foldables: content panel beside the map.
  if (width !== 'compact') {
    const panelWidth = width === 'expanded' ? 520 : 400;
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.background }}>
        <View style={{ width: panelWidth, paddingTop: insets.top + 8, paddingLeft: insets.left }}>
          <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>{toolbar}</View>
          <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: insets.bottom + 12 }}>
            {header}
            {body}
            {footer}
          </ScrollView>
        </View>
        <View style={{ flex: 1 }}>{map}</View>
      </View>
    );
  }

  // Phones: full-screen map with the details in a sheet over it.
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={StyleSheet.absoluteFill}>{map}</View>
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 6, left: insets.left + 12, right: insets.right + 12 }}>
        {toolbar}
      </View>
      <BottomSheet detent={detent} onDetentChange={setDetent} header={header}>
        {body}
        {footer}
      </BottomSheet>
    </View>
  );
}
