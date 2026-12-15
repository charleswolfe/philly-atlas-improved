import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';

import { router } from 'expo-router';

import { Button, LinkText, Panel, T } from '@/theme/primitives';

export default function About() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Panel title={t('Philly Atlas Improved')}>
        <T>
          {t('An independent, open-source app for Philadelphia property and neighborhood information, inspired by atlas.phila.gov.')}
        </T>
        <T style={{ fontWeight: '700' }}>{t('Not affiliated with or endorsed by the City of Philadelphia.')}</T>
        <T>
          {t('No account needed. Recent searches are stored only on this device. Anonymous usage analytics (which features are used, never your searches or addresses) can be turned off in Settings.')}
        </T>
      </Panel>
      <Panel title={t('Data sources')}>
        <T>
          {t('City of Philadelphia open data: Office of Property Assessment, Department of Records, Licenses & Inspections, Department of Planning and Development, City Commissioners, Philly311, Police Department, Parks & Recreation, and the School District of Philadelphia. Data is provided as-is and may be incomplete or out of date.')}
        </T>
        <LinkText href="https://opendataphilly.org/">{t('OpenDataPhilly')}</LinkText>
        <LinkText href="https://atlas.phila.gov/">{t('The official Atlas (atlas.phila.gov)')}</LinkText>
      </Panel>
      <Panel title={t('Open source')}>
        <T>{t('Source code, issues and feedback:')}</T>
        <LinkText href="https://github.com/charleswolfe/philly-atlas-improved" context="about">
          github.com/charleswolfe/philly-atlas-improved
        </LinkText>
      </Panel>
      <Panel title={t('License')}>
        <T>{t('MIT License © 2026 Datasphere Solutions')}</T>
        <Button label={t('Privacy policy')} kind="secondary" onPress={() => router.push('/privacy')} />
      </Panel>
    </ScrollView>
  );
}
