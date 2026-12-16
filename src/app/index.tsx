import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useAnalytics } from '@/analytics/useAnalytics';
import { propertyAt } from '@/api/search';
import { IconButton } from '@/components/IconButton';
import { openProperty, SearchBox } from '@/features/search/SearchBox';
import { useWidthClass } from '@/layout/breakpoints';
import { AtlasMap } from '@/map/AtlasMap';
import { LayerPickerButton } from '@/map/LayerPicker';
import { Button, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

/** Home: full-screen map with a single search field (address, OPA account or DOR number). */
export default function Home() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const width = useWidthClass();
  const { trackFeature } = useAnalytics();
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(false);

  const onMapPress = async (lat: number, lon: number) => {
    setBusy(true);
    setMiss(false);
    try {
      const p = await propertyAt(lat, lon);
      trackFeature('map_property_tap', { found: !!p, topic: 'home' });
      if (p) openProperty(p);
      else setMiss(true);
    } catch {
      setMiss(true);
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
        <LayerPickerButton />
        <IconButton glyph="⚙︎" label={t('Settings')} onPress={() => router.push('/settings')} />
      </View>
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: insets.left + 12, bottom: insets.bottom + 16 }}>
        <Button
          label={t('Recent zoning permits')}
          onPress={() => {
            trackFeature('zoning_permits_opened', { from: 'home' });
            router.push('/zoning-permits');
          }}
        />
      </View>
      {busy || miss ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', bottom: insets.bottom + 24, alignSelf: 'center', backgroundColor: theme.colors.surface, padding: 10, borderRadius: theme.radius }}>
          {busy ? <ActivityIndicator color={theme.colors.primary} /> : <T>{t('No property found there. Tap closer to a building.')}</T>}
        </View>
      ) : null}
    </View>
  );
}
