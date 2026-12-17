import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAnalytics, useAnalyticsOptOut } from '@/analytics/useAnalytics';
import { type Language, LANGUAGES, type LanguagePreference, loadLanguagePreference, setLanguagePreference } from '@/i18n';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AlertsPanel } from '@/features/watch/AlertsPanel';
import { forgetNewestForTests } from '@/features/watch/watch';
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
  const { t } = useTranslation();
  const { stylePref, setStylePref, appearance, setAppearance } = useThemeSettings();
  const recent = useRecent();
  const saved = useSaved();
  const { trackFeature } = useAnalytics();
  const analytics = useAnalyticsOptOut();
  // phillyatlas://settings?theme=win95&appearance=dark (handy for Shortcuts and screenshots)
  // ...&layer=CityImagery_1928_RPF picks a basemap; ...&language=es sets the language
  const params = useLocalSearchParams<{ theme?: string; appearance?: string; layer?: string; language?: string; e2e?: string }>();
  const { setLayer } = useMapLayer();
  const [language, setLanguage] = useState<LanguagePreference>('auto');
  useEffect(() => {
    loadLanguagePreference().then(setLanguage);
  }, []);
  useEffect(() => {
    if (isStyle(params.theme)) setStylePref(params.theme);
    if (isAppearance(params.appearance)) setAppearance(params.appearance);
    if (params.layer && MAP_LAYERS.some((l) => l.id === params.layer)) setLayer(params.layer as MapLayerId);
    if (params.language && (params.language === 'auto' || params.language in LANGUAGES)) {
      const lang = params.language as LanguagePreference;
      setLanguagePreference(lang).then(() => setLanguage(lang));
    }
  }, [params.theme, params.appearance, params.layer, params.language, setStylePref, setAppearance, setLayer]);
  // UI tests: ...?e2e=forget-newest makes the next alert check find records as new. Test builds only.
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_E2E === '1' && params.e2e === 'forget-newest') forgetNewestForTests(2).catch(() => {});
  }, [params.e2e]);
  const styles = (Object.keys(THEME_STYLE_LABELS) as ThemeStylePreference[]).map((k) => ({ key: k, label: t(THEME_STYLE_LABELS[k]) }));
  const languages = [
    { key: 'auto' as LanguagePreference, label: t('Automatic') },
    ...(Object.keys(LANGUAGES) as Language[]).map((k) => ({ key: k as LanguagePreference, label: LANGUAGES[k] })),
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Panel title={t('Language')}>
        <Choices
          options={languages}
          value={language}
          onChange={(v) => {
            setLanguage(v);
            setLanguagePreference(v);
            trackFeature('language_changed', { language: v });
          }}
        />
        <T variant="caption">{t('City data such as owner names and permit descriptions stays in English.')}</T>
      </Panel>
      <Panel title={t('Theme')}>
        <Choices
          options={styles}
          value={stylePref}
          onChange={(v) => {
            setStylePref(v);
            trackFeature('theme_changed', { theme: v });
          }}
        />
        <T variant="caption">{t('Automatic uses the iOS look on iPhone and iPad, and Material on Android.')}</T>
      </Panel>
      <Panel title={t('Appearance')}>
        <Choices
          options={APPEARANCE.map((a) => ({ ...a, label: t(a.label) }))}
          value={appearance}
          onChange={(v) => {
            setAppearance(v);
            trackFeature('appearance_changed', { appearance: v });
          }}
        />
      </Panel>
      {analytics.available ? (
        <Panel title={t('Privacy')}>
          <Choices
            options={[
              { key: 'on', label: t('Share anonymous usage data') },
              { key: 'off', label: "Don't share" },
            ]}
            value={analytics.sharing ? 'on' : 'off'}
            onChange={(v) => analytics.setSharing(v === 'on')}
          />
          <T variant="caption">
          {t('Helps improve the app: which features and screens are used, plus device type. Never your searches, addresses or precise location.')}
        </T>
        </Panel>
      ) : null}
      <Panel title={t('Recent searches')}>
        <T variant="caption">{t('Stored only on this device.')}</T>
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t('Clear recent searches')} kind="secondary" onPress={recent.clear} />
        </View>
      </Panel>
      <Panel title={`${t('Saved properties')} (${saved.items.length})`}>
        <T variant="caption">{t('Star a property to keep it at the top of search. Stored only on this device.')}</T>
        {saved.items.length ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t('Clear saved properties')} kind="secondary" onPress={saved.clear} />
          </View>
        ) : null}
      </Panel>
      <AlertsPanel savedCount={saved.items.length} />
      <View style={{ alignItems: 'flex-start', gap: 8 }}>
        <Button label={t('About & data sources')} kind="secondary" onPress={() => router.push('/about')} />
        <Button label={t('Privacy policy')} kind="secondary" onPress={() => router.push('/privacy')} />
      </View>
    </ScrollView>
  );
}
