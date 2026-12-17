import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { coarseLocation } from '@/analytics/coarseLocation';
import { useAnalytics } from '@/analytics/useAnalytics';
import { propertyAt } from '@/api/search';
import { IconButton } from '@/components/IconButton';
import { OfflineBanner } from '@/components/OfflineNotice';
import { findPropertyNearMe } from '@/features/nearMe';
import { openProperty, SearchBox } from '@/features/search/SearchBox';
import { useWidthClass } from '@/layout/breakpoints';
import { useIsOnline } from '@/lib/network';
import { AtlasMap } from '@/map/AtlasMap';
import { LayerPickerButton } from '@/map/LayerPicker';
import { Button, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

/** Home: full-screen map with a single search field (address, OPA account or DOR number). */
export default function Home() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const theme = useTheme();
  const width = useWidthClass();
  const { trackFeature } = useAnalytics();
  const [busy, setBusy] = useState(false);
  // A short message over the map; with an action, tapping it runs the action.
  const [notice, setNotice] = useState<{ text: string; action?: () => void; id: string } | null>(null);
  const online = useIsOnline();
  const offline = () => setNotice({ text: t('Finding a property on the map needs an internet connection.'), id: 'map-offline' });

  const onMapPress = async (lat: number, lon: number) => {
    setBusy(true);
    setNotice(null);
    try {
      const p = await propertyAt(lat, lon);
      trackFeature('map_property_tap', { found: !!p, topic: 'home' });
      if (p) openProperty(p);
      else setNotice({ text: t('No property found there. Tap closer to a building.'), id: 'map-miss' });
    } catch {
      if (online) setNotice({ text: t('No property found there. Tap closer to a building.'), id: 'map-miss' });
      else offline();
    } finally {
      setBusy(false);
    }
  };

  const nearMeText = (kind: 'none' | 'outside' | 'unavailable') =>
    kind === 'none'
      ? t('No property found within 60 m of you. Try again closer to a building, or tap the map.')
      : kind === 'outside'
        ? t('You seem to be outside Philadelphia. This app covers Philadelphia properties only.')
        : t('Couldn’t get your location. Check that location services are on, then try again.');
  const nearMe = async () => {
    if (busy) return;
    if (!online) return offline();
    setBusy(true);
    setNotice(null);
    try {
      const r = await findPropertyNearMe();
      // Rounded to ~1 km: where in the city "near me" is used and whether it finds a property there.
      trackFeature('near_me', { result: r.kind, ...('position' in r ? coarseLocation(r.position) : {}) });
      if (r.kind === 'found') openProperty(r.property);
      else if (r.kind === 'denied')
        setNotice({
          text: t('Location is off for this app. Tap here to open Settings and allow it.'),
          action: () => Linking.openSettings(),
          id: 'near-me-denied',
        });
      else setNotice({ text: nearMeText(r.kind), id: `near-me-${r.kind}` });
    } catch {
      setNotice({ text: t('Could not reach City data. Try again later.'), id: 'near-me-error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AtlasMap onPress={onMapPress} summary={t('Map of Philadelphia. Use the search field to look up a property.')} />
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: insets.top + 8,
          left: insets.left + 12,
          right: insets.right + 12,
          flexDirection: 'row',
          gap: 8,
          alignItems: 'flex-start',
        }}>
        <View style={{ flex: 1, maxWidth: width === 'compact' ? undefined : 480 }}>
          <SearchBox />
        </View>
        <IconButton glyph="📍" label={t('Look up the property where I am')} onPress={nearMe} testID="near-me" />
        <LayerPickerButton />
        <IconButton glyph="⚙︎" label={t('Settings')} onPress={() => router.push('/settings')} />
      </View>
      <View
        pointerEvents="box-none"
        // Centered and clear of the map's attribution (bottom-left) and zoom buttons (bottom-right).
        style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 28, alignItems: 'center' }}>
        <View style={{ width: Math.min(320, windowWidth - insets.left - insets.right - 2 * 68), gap: 8 }}>
          <OfflineBanner />
          <Button
            label={t('Recent property activity')}
            onPress={() => {
              trackFeature('property_activity_opened', { from: 'home' });
              router.push('/property-activity');
            }}
          />
          <Button
            label={t('Recent zoning permits')}
            onPress={() => {
              trackFeature('zoning_permits_opened', { from: 'home' });
              router.push('/zoning-permits');
            }}
          />
        </View>
      </View>
      {busy || notice ? (
        <Pressable
          disabled={!notice?.action}
          onPress={notice?.action}
          accessibilityRole={notice?.action ? 'button' : 'text'}
          accessibilityLiveRegion="polite"
          testID={busy ? 'map-busy' : notice?.id}
          // Above the two buttons.
          style={{ position: 'absolute', bottom: insets.bottom + (online ? 140 : 200), alignSelf: 'center', maxWidth: 340, marginHorizontal: 16, backgroundColor: theme.colors.surface, padding: 10, borderRadius: theme.radius }}>
          {busy ? <ActivityIndicator color={theme.colors.primary} accessibilityLabel={t('Looking up')} /> : <T>{notice?.text}</T>}
        </Pressable>
      ) : null}
    </View>
  );
}
