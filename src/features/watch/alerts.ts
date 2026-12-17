/**
 * Saved-property alerts: local notifications from a background check. No push service and no server:
 * the phone's scheduler (WorkManager on Android, BGTaskScheduler on iOS) wakes the app about twice a
 * day, when it has power and a network, and the app checks the City's public data itself.
 */
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { loadLanguagePreference, t } from '@/i18n';
import { loadSaved } from '@/storage/saved';

import { checkProperties, type CheckResult, loadWatch, summarize, updateWatch } from './watch';

export const WATCH_TASK = 'saved-property-alerts';
const CHANNEL = 'saved-property-alerts';
/** The OS may run it later; it never runs sooner. */
const INTERVAL_MINUTES = 12 * 60;

/** Check every saved property and post one notification per property with something new. */
export async function runCheck(): Promise<CheckResult> {
  const result = await checkProperties(await loadSaved());
  for (const { property, records } of result.found) {
    const s = summarize(records);
    if (!s) continue;
    await Notifications.scheduleNotificationAsync({
      // One notification per property: a newer one replaces it.
      identifier: `watch-${property.account}`,
      content: {
        title: property.unit ? `${property.address} · ${t('Unit {{unit}}', { unit: property.unit })}` : property.address,
        body: s.body,
        data: { url: `/${property.account}/${s.topic}` },
      },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
    }).catch(() => {});
  }
  return result;
}

// Must be defined when the bundle loads (see index.ts): the OS can start the app just to run it.
TaskManager.defineTask(WATCH_TASK, async () => {
  try {
    if (!(await loadWatch()).enabled) return BackgroundTask.BackgroundTaskResult.Success;
    await loadLanguagePreference().catch(() => {});
    await runCheck();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('Saved property alerts'),
    importance: AndroidImportance.DEFAULT,
  });
}

export type EnableResult = 'enabled' | 'denied';

/** Turn alerts on: ask for notification permission (only now), schedule the check, store a baseline. */
export async function enableAlerts(): Promise<EnableResult> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  const perm = current.granted
    ? current
    : await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  if (!perm.granted) return 'denied';
  await updateWatch((s) => ({ ...s, enabled: true }));
  await BackgroundTask.registerTaskAsync(WATCH_TASK, { minimumInterval: INTERVAL_MINUTES }).catch(() => {});
  // First check only records what exists today.
  await runCheck().catch(() => {});
  return 'enabled';
}

export async function disableAlerts() {
  await updateWatch((s) => ({ ...s, enabled: false, baselines: {}, unseen: {} }));
  await BackgroundTask.unregisterTaskAsync(WATCH_TASK).catch(() => {});
}

/** After saving a property: record what it has today, so only later records alert. */
export async function baselineSaved(account: string) {
  if (!(await loadWatch()).enabled) return;
  await checkProperties(await loadSaved(), undefined, [account]).catch(() => {});
}

export const backgroundStatus = () => BackgroundTask.getStatusAsync();
export { BackgroundTaskStatus } from 'expo-background-task';
