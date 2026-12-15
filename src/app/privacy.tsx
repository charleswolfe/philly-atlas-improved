import { ScrollView } from 'react-native';

import { PRIVACY_CONTACT_URL, PRIVACY_EFFECTIVE, PRIVACY_SECTIONS } from '@/features/privacyText';
import { LinkText, Panel, T } from '@/theme/primitives';

export default function Privacy() {
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <T variant="page">Effective {PRIVACY_EFFECTIVE}</T>
      {PRIVACY_SECTIONS.map((s) => (
        <Panel key={s.title} title={s.title}>
          <T>{s.body}</T>
          {s.title === 'Contact' && !PRIVACY_CONTACT_URL.includes('[') ? (
            <LinkText href={PRIVACY_CONTACT_URL} context="privacy">
              Project page
            </LinkText>
          ) : null}
        </Panel>
      ))}
    </ScrollView>
  );
}
