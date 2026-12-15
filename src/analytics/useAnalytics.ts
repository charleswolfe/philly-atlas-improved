import type { PostHog } from 'posthog-react-native';
import { useCallback, useState } from 'react';

import { useAnalyticsClient } from './AnalyticsProvider';

type PostHogEventProperties = NonNullable<Parameters<PostHog['capture']>[1]>;

type Props = Record<string, string | number | boolean | null | undefined>;

/** Drop undefined values (PostHog properties must be JSON). */
const clean = (p?: Props): PostHogEventProperties =>
  Object.fromEntries(Object.entries(p ?? {}).filter(([, v]) => v !== undefined)) as PostHogEventProperties;

/**
 * Analytics helpers. All calls are no-ops when PostHog isn't configured.
 *
 *   const { trackFeature } = useAnalytics();
 *   trackFeature('map_layer_changed', { layer: 'CityImagery_1928_RPF' });
 *
 * Do not pass addresses, OPA/DOR numbers, owner names or free-text search input.
 */
export function useAnalytics() {
  const client = useAnalyticsClient();

  const trackFeature = useCallback(
    (name: string, properties?: Props) => {
      client?.capture('feature_used', { feature: name, ...clean(properties) });
    },
    [client],
  );

  /**
   * The app has no accounts, so users stay anonymous. If sign-in is ever added, call this after
   * login with a stable, non-personal ID (not an email), e.g. identify(user.id, { plan: 'free' }).
   */
  const identify = useCallback((distinctId: string, properties?: Props) => client?.identify(distinctId, clean(properties)), [client]);

  /** Call on sign-out so the next user isn't merged with this one. */
  const reset = useCallback(() => client?.reset(), [client]);

  return { enabled: !!client, trackFeature, identify, reset };
}

/** "Share anonymous usage data" switch for Settings. */
export function useAnalyticsOptOut() {
  const client = useAnalyticsClient();
  const [override, setOverride] = useState<boolean | null>(null);
  const optedOut = override ?? client?.optedOut ?? false;
  const setSharing = useCallback(
    async (share: boolean) => {
      if (!client) return;
      if (share) await client.optIn();
      else await client.optOut();
      setOverride(!share);
    },
    [client],
  );
  return { available: !!client, sharing: !optedOut, setSharing };
}
