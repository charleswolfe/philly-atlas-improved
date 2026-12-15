import { router, useLocalSearchParams } from 'expo-router';

import { useAnalytics, useAnalyticsOptOut } from '@/analytics/useAnalytics';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';

import { useRecent } from '@/storage/recent';
import { useSaved } from '@/storage/saved';
import { Button, Choices, Panel, T } from '@/theme/primitives';
import { MAP_LAYERS, type MapLayerId, useMapLayer } from '@/map/layers';
import { useThemeSettings } from '@/theme/ThemeProvider';
import { type AppearancePreference, THEME_STYLE_LABELS, type ThemeStylePreference } from '@/theme/tokens';

const isStyle = (v?: string): v is ThemeStylePreference => !!v && v in THEME_STYLE_LABELS;
const isAppearance = (v?: string): v is AppearancePreference => v === 'system' || v === 'light' || v === 'dark';

const APPEARANCE: { key: AppearancePreference; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

export default function Settings() {
  const { stylePref, setStylePref, appearance, setAppearance } = useThemeSettings();
  const recent = useRecent();
  const saved = useSaved();
  const { trackFeature } = useAnalytics();
  const analytics = useAnalyticsOptOut();
  // phillyatlas://settings?theme=win95&appearance=dark (handy for Shortcuts and screenshots)
  // ...&layer=CityImagery_1928_RPF picks a basemap
  const params = useLocalSearchParams<{ theme?: string; appearance?: string; layer?: string }>();
  const { setLayer } = useMapLayer();
  useEffect(() => {
    if (isStyle(params.theme)) setStylePref(params.theme);
    if (isAppearance(params.appearance)) setAppearance(params.appearance);
    if (params.layer && MAP_LAYERS.some((l) => l.id === params.layer)) setLayer(params.layer as MapLayerId);
  }, [params.theme, params.appearance, params.layer, setStylePref, setAppearance, setLayer]);
  const styles = (Object.keys(THEME_STYLE_LABELS) as ThemeStylePreference[]).map((k) => ({ key: k, label: THEME_STYLE_LABELS[k] }));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Panel title="Theme">
        <Choices
          options={styles}
          value={stylePref}
          onChange={(v) => {
            setStylePref(v);
            trackFeature('theme_changed', { theme: v });
          }}
        />
        <T variant="caption">Automatic uses the iOS look on iPhone and iPad, and Material on Android.</T>
      </Panel>
      <Panel title="Appearance">
        <Choices
          options={APPEARANCE}
          value={appearance}
          onChange={(v) => {
            setAppearance(v);
            trackFeature('appearance_changed', { appearance: v });
          }}
        />
      </Panel>
      {analytics.available ? (
        <Panel title="Privacy">
          <Choices
            options={[
              { key: 'on', label: 'Share anonymous usage data' },
              { key: 'off', label: "Don't share" },
            ]}
            value={analytics.sharing ? 'on' : 'off'}
            onChange={(v) => analytics.setSharing(v === 'on')}
          />
          <T variant="caption">
            Helps improve the app: which features and screens are used, plus device type. Never your searches, addresses
            or precise location.
          </T>
        </Panel>
      ) : null}
      <Panel title="Recent searches">
        <T variant="caption">Stored only on this device.</T>
        <View style={{ alignItems: 'flex-start' }}>
          <Button label="Clear recent searches" kind="secondary" onPress={recent.clear} />
        </View>
      </Panel>
      <Panel title={`Saved properties (${saved.items.length})`}>
        <T variant="caption">Star a property to keep it at the top of search. Stored only on this device.</T>
        {saved.items.length ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label="Clear saved properties" kind="secondary" onPress={saved.clear} />
          </View>
        ) : null}
      </Panel>
      <View style={{ alignItems: 'flex-start', gap: 8 }}>
        <Button label="About & data sources" kind="secondary" onPress={() => router.push('/about')} />
        <Button label="Privacy policy" kind="secondary" onPress={() => router.push('/privacy')} />
      </View>
    </ScrollView>
  );
}
