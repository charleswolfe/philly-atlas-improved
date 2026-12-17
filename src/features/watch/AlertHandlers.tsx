import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { loadWatch } from './watch';
import { runCheck } from './alerts';

// Alerts that arrive while the app is open still show as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** When foregrounded checks are due: the background check may be delayed by the OS. */
const FOREGROUND_CHECK_AFTER = 6 * 60 * 60_000;

/** Tapping an alert opens its property; opening the app runs a check if one is overdue. */
export function AlertHandlers() {
  useEffect(() => {
    const open = (n: Notifications.Notification) => {
      const url = n.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) {
        router.push(url as never);
        Notifications.clearLastNotificationResponse();
      }
    };
    const last = Notifications.getLastNotificationResponse();
    if (last?.notification) open(last.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification));
    loadWatch().then((s) => {
      if (s.enabled && (!s.lastCheck || Date.now() - s.lastCheck > FOREGROUND_CHECK_AFTER)) runCheck().catch(() => {});
    });
    return () => sub.remove();
  }, []);
  return null;
}
