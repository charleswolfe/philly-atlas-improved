import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { usePathname, useSegments } from 'expo-router';
import { type PostHog, PostHogProvider, usePostHog } from 'posthog-react-native';
import { createContext, type ReactNode, useContext, useEffect } from 'react';
import { Linking, Platform, useWindowDimensions } from 'react-native';

import { widthClass } from '@/layout/breakpoints';

import { ANALYTICS_ENABLED, ANALYTICS_ENVIRONMENT, POSTHOG_HOST, POSTHOG_KEY } from './config';
import { reportLinkOpen, setTelemetryClient } from './telemetry';

/**
 * Wraps the app in PostHog when a key is configured; otherwise renders children unchanged.
 * Privacy rules: never send searched addresses, account numbers or other property identifiers.
 * Touch autocapture records element labels/testIDs only, not on-screen text.
 */
/** The PostHog client, or null when analytics is off (so hooks never touch PostHog outside its provider). */
const ClientContext = createContext<PostHog | null>(null);
export const useAnalyticsClient = () => useContext(ClientContext);

function ClientBridge({ children }: { children: ReactNode }) {
  const posthog = usePostHog();
  useEffect(() => {
    setTelemetryClient(posthog ?? null);
    return () => setTelemetryClient(null);
  }, [posthog]);
  return <ClientContext.Provider value={posthog ?? null}>{children}</ClientContext.Provider>;
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  if (!ANALYTICS_ENABLED) return <>{children}</>;
  return (
    <PostHogProvider
      projectToken={POSTHOG_KEY}
      // captureAppLifecycleEvents: Application Installed / Updated / Opened / Backgrounded (retention).
      options={{ host: POSTHOG_HOST, personProfiles: 'identified_only', captureAppLifecycleEvents: true }}
      autocapture={{
        captureTouches: true,
        // expo-router: screens are captured manually below with route patterns (no addresses).
        captureScreens: false,
        // Leave out 'children' so on-screen text (addresses, owner names) is never sent.
        propsToCapture: ['testID', 'accessibilityLabel', 'ph-label'],
      }}>
      <DeviceInfo />
      <ScreenTracker />
      <LinkTracker />
      <ClientBridge>{children}</ClientBridge>
    </PostHogProvider>
  );
}

/** Extra device properties on every event (PostHog already adds OS, app version, model, locale). */
function DeviceInfo() {
  const posthog = usePostHog();
  const { width, height } = useWindowDimensions();
  const layout = widthClass(width);
  useEffect(() => {
    posthog?.register({
      device_type: Device.deviceType != null ? Device.DeviceType[Device.deviceType] : 'UNKNOWN',
      device_year_class: Device.deviceYearClass ?? null,
      device_total_memory_mb: Device.totalMemory ? Math.round(Device.totalMemory / 1_048_576) : null,
      is_physical_device: Device.isDevice,
      os_build: Device.osBuildId ?? null,
      app_build: Application.nativeBuildVersion ?? null,
      platform: Platform.OS,
      environment: ANALYTICS_ENVIRONMENT,
    });
  }, [posthog]);
  useEffect(() => {
    // Phone vs tablet vs unfolded foldable, kept current as the window changes.
    posthog?.register({ layout_width_class: layout, window_width_dp: Math.round(width), window_height_dp: Math.round(height) });
  }, [posthog, layout, width, height]);
  return null;
}

/** How people arrive: links from Shortcuts, shares and other apps (route type only). */
function LinkTracker() {
  const posthog = usePostHog();
  useEffect(() => {
    if (!posthog) return;
    Linking.getInitialURL()
      .then((url) => url && reportLinkOpen(url, true))
      .catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => reportLinkOpen(url, false));
    return () => sub.remove();
  }, [posthog]);
  return null;
}

/** Screen views by route pattern (e.g. "[address]/[topic]") plus the topic, never the address. */
function ScreenTracker() {
  const posthog = usePostHog();
  const pathname = usePathname();
  const segments = useSegments() as string[];
  useEffect(() => {
    if (!posthog) return;
    const pattern = '/' + segments.filter((s) => !s.startsWith('(')).join('/');
    const topic = segments.includes('[topic]') ? pathname.split('/').pop() : undefined;
    posthog.screen(pattern === '/' ? 'home' : pattern, topic ? { topic } : undefined);
  }, [posthog, pathname, segments]);
  return null;
}
