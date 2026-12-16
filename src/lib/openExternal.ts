import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { reportOutboundLink } from '@/analytics/telemetry';

/**
 * Open a link and record which kind of link it was (domain + label, not the URL).
 * Web pages open in the in-app browser (Safari View Controller / Custom Tabs), so
 * people stay in the app; phone, email and map links go to the system. Pass
 * `system` for links another app should handle (Google Maps for Street View).
 */
export function openExternal(url: string, label: string | null, context: string, options: { system?: boolean } = {}) {
  reportOutboundLink(url, label, context);
  if (!options.system && /^https?:\/\//i.test(url)) {
    WebBrowser.openBrowserAsync(url, { dismissButtonStyle: 'done', enableBarCollapsing: true }).catch(() => {
      Linking.openURL(url).catch(() => {});
    });
  } else {
    Linking.openURL(url).catch(() => {});
  }
}
