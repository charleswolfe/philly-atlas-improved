/**
 * PostHog settings come from env vars (see .env.example / docs/SECRETS.md).
 * The project API key (phc_...) is a public, client-side key by design.
 *
 * Analytics runs only in production builds with a key. Development builds (__DEV__) never send
 * events unless EXPO_PUBLIC_POSTHOG_IN_DEV=true, e.g. to debug the integration itself; those
 * events carry environment=development so they can be filtered out.
 */
export const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY || '';
export const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
const ALLOW_IN_DEV = process.env.EXPO_PUBLIC_POSTHOG_IN_DEV === 'true';
export const ANALYTICS_ENVIRONMENT = __DEV__ ? 'development' : 'production';
export const ANALYTICS_ENABLED = POSTHOG_KEY.length > 0 && (!__DEV__ || ALLOW_IN_DEV);
