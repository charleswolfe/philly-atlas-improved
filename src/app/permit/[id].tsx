import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { getPermit } from '@/api/permits';
import { AtlasMap } from '@/map/AtlasMap';
import { Button, FieldRow, LinkText, Panel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) : null);

/** One permit, with a way into the full Atlas view of its property. */
export default function PermitScreen() {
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
        {q.isSuccess && !p ? (
          <Panel title="Not found">
            <T>No permit {id} in the open data.</T>
          </Panel>
        ) : null}
        {p ? (
          <>
            <Panel title={`Zoning Permit ${p.permitnumber}`}>
              <FieldRow label="Address" value={p.address} />
              <FieldRow label="Issued" value={fmt(p.permitissuedate)} />
              <FieldRow label="Status" value={p.status} />
              <FieldRow label="Scope of Work" value={p.approvedscopeofwork || p.typeofwork} />
              <FieldRow label="Type" value={p.permitdescription} />
              <FieldRow label="Commercial / Residential" value={p.commercialorresidential} />
              <FieldRow label="Units" value={p.numberofunits} />
              <FieldRow label="Applicant Type" value={p.applicanttype} />
              <FieldRow label="Contractor" value={p.contractorname} />
              <FieldRow label="OPA Account #" value={p.opa_account_num} />
              <LinkText href="https://li.phila.gov/property-history">Look up on L&I Property History</LinkText>
            </Panel>
            {p.opa_account_num || p.address ? (
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  label="View property in Atlas"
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
