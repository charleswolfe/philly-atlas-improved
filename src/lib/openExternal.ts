import { Linking } from 'react-native';

import { reportOutboundLink } from '@/analytics/telemetry';

/** Open a link outside the app and record which kind of link it was (domain + label, not the URL). */
export function openExternal(url: string, label: string | null, context: string) {
  reportOutboundLink(url, label, context);
  Linking.openURL(url).catch(() => {});
}
