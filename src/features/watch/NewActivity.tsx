import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { currentLocale } from '@/i18n';
import type { Topic } from '@/features/topics';
import { Button, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

import { useWatch } from './useWatch';
import { KIND_LABELS, KIND_TOPIC, markSeen, type WatchKind } from './watch';

const KIND_ONE: Record<WatchKind, string> = {
  violation: 'Violation',
  permit: 'Permit',
  appeal: 'Zoning appeal',
  sale: 'Sale',
};

const day = (at: string | null) => {
  const d = at ? new Date(at.replace(' ', 'T').replace(/\+00$/, 'Z')) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(currentLocale()) : '';
};

/** On a saved property: records the alert check found since it was last marked as seen. */
export function NewActivity({ account, onOpenTopic }: { account: string; onOpenTopic: (t: Topic) => void }) {
  const { t } = useTranslation();
  const c = useTheme().colors;
  const watch = useWatch();
  const records = watch?.unseen[account];
  if (!records?.length) return null;
  return (
    <Panel title={t('New since your last visit')} testID="watch-new">
      {records.map((r) => (
        <Pressable
          key={`${r.kind}:${r.id}`}
          accessibilityRole="button"
          accessibilityHint={t(KIND_LABELS[r.kind])}
          onPress={() => onOpenTopic(KIND_TOPIC[r.kind])}
          style={({ pressed }) => ({ paddingVertical: 6, opacity: pressed ? 0.6 : 1, borderBottomWidth: 1, borderColor: c.border })}>
          <T style={{ fontWeight: '600' }}>
            {t(KIND_ONE[r.kind])} · {r.id}
          </T>
          <T variant="caption">{[day(r.at), r.label].filter(Boolean).join(' · ')}</T>
        </Pressable>
      ))}
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={t('Mark as seen')} kind="secondary" onPress={() => markSeen(account)} />
      </View>
    </Panel>
  );
}
