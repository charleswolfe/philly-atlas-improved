import { ScrollView } from 'react-native';

import { router } from 'expo-router';

import { Button, LinkText, Panel, T } from '@/theme/primitives';

export default function About() {
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Panel title="Philly Atlas Improved">
        <T>
          An independent, open-source app for Philadelphia property and neighborhood information, inspired by atlas.phila.gov.
        </T>
        <T style={{ fontWeight: '700' }}>Not affiliated with or endorsed by the City of Philadelphia.</T>
        <T>
          No account needed. Recent searches are stored only on this device. Anonymous usage analytics (which features
          are used, never your searches or addresses) can be turned off in Settings.
        </T>
      </Panel>
      <Panel title="Data sources">
        <T>
          City of Philadelphia open data: Office of Property Assessment, Department of Records, Licenses & Inspections,
          Department of Planning and Development, City Commissioners, Philly311, Police Department, Parks & Recreation,
          and the School District of Philadelphia. Data is provided as-is and may be incomplete or out of date.
        </T>
        <LinkText href="https://opendataphilly.org/">OpenDataPhilly</LinkText>
        <LinkText href="https://atlas.phila.gov/">The official Atlas (atlas.phila.gov)</LinkText>
      </Panel>
      <Panel title="Open source">
        <T>Source code, issues and feedback:</T>
        <LinkText href="https://github.com/charleswolfe/philly-atlas-improved" context="about">
          github.com/charleswolfe/philly-atlas-improved
        </LinkText>
      </Panel>
      <Panel title="License">
        <T>MIT License © 2026 Datasphere Solutions</T>
        <Button label="Privacy policy" kind="secondary" onPress={() => router.push('/privacy')} />
      </Panel>
    </ScrollView>
  );
}
