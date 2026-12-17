import { useEffect, useRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useIsOnline } from '@/lib/network';
import { Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * A slim notice while the device is offline. It doesn't block anything: pages opened in
 * the last 7 days still show from the device, and everything reloads when the connection returns.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useIsOnline();
  const theme = useTheme();
  const c = theme.colors;

  // Screen readers hear the change once, when it happens, not on every screen.
  const was = useRef(online);
  useEffect(() => {
    if (was.current === online) return;
    was.current = online;
    AccessibilityInfo.announceForAccessibility(online ? t('Back online') : t("You're offline"));
  }, [online, t]);

  if (online) return null;
  return (
    <View
      testID="offline-banner"
      accessible
      accessibilityRole="text"
      style={{
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        backgroundColor: c.surface,
        borderColor: c.border,
        borderWidth: 1,
        borderRadius: theme.radius,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}>
      <T style={{ fontWeight: '700' }}>{t("You're offline")}</T>
      <T variant="caption" style={{ flex: 1 }}>
        {t('Showing what’s saved on this device.')}
      </T>
    </View>
  );
}

/** In place of a page that has never been loaded on this device. It loads by itself once back online. */
export function OfflinePanel() {
  const { t } = useTranslation();
  return (
    <Panel testID="offline" title={t("You're offline")}>
      <T>{t('This hasn’t been saved on this device yet. It will load when you’re back online.')}</T>
      <T variant="caption">{t('Properties you opened in the last 7 days work offline.')}</T>
    </Panel>
  );
}
