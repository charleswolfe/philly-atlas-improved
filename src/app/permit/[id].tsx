import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { currentLocale } from '@/i18n';

import { getPermit } from '@/api/permits';
import { AtlasMap } from '@/map/AtlasMap';
import { Button, FieldRow, LinkText, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(currentLocale(), { timeZone: 'America/New_York' }) : null);

/** One permit, with a way into the full Atlas view of its property. */
export default function PermitScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const q = useQuery({ queryKey: ['permit', id], queryFn: ({ signal }) => getPermit(id, signal) });
  const p = q.data;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Stack.Screen options={{ title: id }} />
      {p?.lat != null && p.lon != null ? (
        <View style={{ height: 220 }}>
          <AtlasMap center={{ lat: p.lat, lon: p.lon }} />
        </View>
      ) : null}
      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        {q.isLoading ? <ActivityIndicator color={theme.colors.primary} /> : null}
        {q.isError ? (
          <Panel testID="permit-error" title={t("Couldn't load")}>
            <T>{t('Check your connection and try again.')}</T>
          </Panel>
        ) : null}
        {q.isSuccess && !p ? (
          <Panel title={t('Not found')}>
            <T>{t('No permit {{id}} in the open data.', { id })}</T>
          </Panel>
        ) : null}
        {p ? (
          <>
            <Panel testID="permit-loaded" title={t('Zoning Permit {{id}}', { id: p.permitnumber })}>
              <FieldRow label={t('Address')} value={p.address} />
              <FieldRow label={t('Issued')} value={fmt(p.permitissuedate)} />
              <FieldRow label={t('Status')} value={p.status} />
              <FieldRow label={t('Scope of Work')} value={p.approvedscopeofwork || p.typeofwork} />
              <FieldRow label={t('Type')} value={p.permitdescription} />
              <FieldRow label={t('Commercial / Residential')} value={p.commercialorresidential} />
              <FieldRow label={t('Units')} value={p.numberofunits} />
              <FieldRow label={t('Applicant Type')} value={p.applicanttype} />
              <FieldRow label={t('Contractor')} value={p.contractorname} />
              <FieldRow label={t('OPA Account #')} value={p.opa_account_num} />
              <LinkText href="https://li.phila.gov/property-history">{t('Look up on L&I Property History')}</LinkText>
            </Panel>
            {p.opa_account_num || p.address ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  label={t('View property in Atlas')}
                  onPress={() =>
                    router.push({
                      pathname: '/[address]/[topic]',
                      params: { address: p.opa_account_num || p.address || '', topic: 'zoning' },
                    })
                  }
                />
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
