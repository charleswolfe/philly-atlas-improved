import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { useAnalytics } from '@/analytics/useAnalytics';
import { currentLocale } from '@/i18n';
import { Button, Choices, Panel, T } from '@/theme/primitives';

import { backgroundStatus, BackgroundTaskStatus, disableAlerts, enableAlerts, runCheck } from './alerts';
import { useWatch } from './useWatch';

/** Settings: turn saved-property alerts on or off, and check now. */
export function AlertsPanel({ savedCount }: { savedCount: number }) {
  const { t } = useTranslation();
  const { trackFeature } = useAnalytics();
  const watch = useWatch();
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [restricted, setRestricted] = useState(false);
  useEffect(() => {
    backgroundStatus()
      .then((s) => setRestricted(s === BackgroundTaskStatus.Restricted))
      .catch(() => {});
  }, []);
  if (!watch) return null;

  const toggle = async (on: boolean) => {
    if (busy || on === watch.enabled) return;
    setBusy(true);
    setMessage(null);
    if (on) {
      const r = await enableAlerts();
      setDenied(r === 'denied');
      trackFeature('alerts_toggled', { on: r === 'enabled' });
    } else {
      await disableAlerts();
      trackFeature('alerts_toggled', { on: false });
    }
    setBusy(false);
  };
  const checkNow = async () => {
    setBusy(true);
    setMessage(null);
    const r = await runCheck().catch(() => null);
    setMessage(
      !r || (r.failed && !r.checked)
        ? t('Could not reach City data. Try again later.')
        : r.found.length
          ? t('Properties with new activity: {{count}}', { count: r.found.length })
          : t('No new activity.'),
    );
    trackFeature('alerts_checked', { found: r?.found.length ?? -1 });
    setBusy(false);
  };

  return (
    <Panel title={t('Alerts')} testID="alerts-panel">
      <Choices
        options={[
          { key: 'on', label: t('Alert me') },
          { key: 'off', label: t('Off') },
        ]}
        value={watch.enabled ? 'on' : 'off'}
        onChange={(v) => toggle(v === 'on')}
      />
      <T variant="caption">
        {t(
          'Get a notification when a saved property has a new permit, violation, sale or zoning appeal. Your phone checks City data about twice a day, when it chooses. Nothing else leaves your device.',
        )}
      </T>
      {denied ? (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <T testID="alerts-denied">{t('Notifications are off for this app. Turn them on in your phone’s settings.')}</T>
          <Button label={t('Open settings')} kind="secondary" onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
      {watch.enabled ? (
        <>
          {savedCount === 0 ? <T variant="caption">{t('Save a property to get alerts for it.')}</T> : null}
          {restricted ? (
            <T variant="caption">
              {t('Background checks are off on this phone, for example in Low Power Mode. The app checks when you open it.')}
            </T>
          ) : null}
          <T variant="caption" testID="alerts-last-check">
            {watch.lastCheck
              ? t('Last checked {{time}}', { time: new Date(watch.lastCheck).toLocaleString(currentLocale()) })
              : t('Not checked yet')}
          </T>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={busy ? t('Checking…') : t('Check now')} kind="secondary" onPress={busy ? () => {} : checkNow} />
          </View>
          {message ? <T testID="alerts-result">{message}</T> : null}
        </>
      ) : null}
    </Panel>
  );
}
