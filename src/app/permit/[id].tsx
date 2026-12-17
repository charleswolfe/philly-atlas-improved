import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { currentLocale } from '@/i18n';

import { getPermit, type ZoningPermit } from '@/api/permits';
import { liDetailUrl, liHistoryUrl } from '@/api/topics';
import { AtlasMap } from '@/map/AtlasMap';
import { Button, FieldRow, LinkText, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';
import { OfflineBanner, OfflinePanel } from '@/components/OfflineNotice';
import { waitingForNetwork } from '@/lib/network';

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(currentLocale(), { timeZone: 'America/New_York' }) : null);
const clean = (v: string | null | undefined) => (v ?? '').trim() || null;
/** Type of work and the use categories it covers, one per line (as on L&I Property History). */
const workLines = (p: ZoningPermit) =>
  [clean(p.typeofwork), ...(p.usecategories ?? '').split(/[|;\n]/).map(clean)].filter(Boolean).join('\n') || null;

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
        {waitingForNetwork(q) ? <OfflinePanel /> : <OfflineBanner />}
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
              <FieldRow label={t('Address')} value={[clean(p.address), clean(p.unit_num) && t('Unit {{unit}}', { unit: clean(p.unit_num) })].filter(Boolean).join(' ') || null} />
              <FieldRow label={t('OPA Account #')} value={p.opa_account_num} />
              <FieldRow label={t('Permit #')} value={p.permitnumber} />
              <FieldRow label={t('Permit Type')} value={p.permitdescription} />
              <FieldRow label={t('Type of Work')} value={workLines(p)} />
              <FieldRow label={t('Scope of Work')} value={p.approvedscopeofwork} />
              <FieldRow label={t('Status')} value={p.status} />
              <FieldRow label={t('Issued')} value={fmt(p.permitissuedate)} />
              {/* Shown only when the permit has them. */}
              {fmt(p.permitcompleteddate) ? <FieldRow label={t('Completed')} value={fmt(p.permitcompleteddate)} /> : null}
              {fmt(p.denialdate) ? <FieldRow label={t('Denied')} value={fmt(p.denialdate)} href={clean(p.denialdocumentlink) ?? undefined} /> : null}
              {clean(p.commercialorresidential) ? <FieldRow label={t('Commercial / Residential')} value={p.commercialorresidential} /> : null}
              {clean(p.occupancytype) ? <FieldRow label={t('Occupancy Type')} value={p.occupancytype} /> : null}
              {clean(p.typeofstructure) ? <FieldRow label={t('Structure Type')} value={p.typeofstructure} /> : null}
              {clean(p.numberofunits) ? <FieldRow label={t('Units')} value={p.numberofunits} /> : null}
              {clean(p.numberofstories) ? <FieldRow label={t('Stories')} value={p.numberofstories} /> : null}
              {clean(p.certificateofoccupancyrequired) || clean(p.certificateofoccupancydate) ? (
                <FieldRow
                  label={t('Certificate of Occupancy')}
                  value={fmt(p.certificateofoccupancydate) ?? p.certificateofoccupancyrequired}
                  href={clean(p.certificateofoccupancylink) ?? undefined}
                />
              ) : null}
              {clean(p.council_district) ? <FieldRow label={t('Council District')} value={p.council_district} /> : null}
              <FieldRow label={t('Applicant Type')} value={p.applicanttype} />
              <FieldRow label={t('Contractor')} value={p.contractorname} />
              <LinkText href={liDetailUrl('permit', clean(p.address) ?? '', p.permitnumber) || liHistoryUrl(clean(p.address))}>
                {t('View on L&I Property History')}
              </LinkText>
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
