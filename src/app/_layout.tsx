import { Montserrat_700Bold } from '@expo-google-fonts/montserrat';
import { OpenSans_400Regular, OpenSans_600SemiBold, OpenSans_700Bold } from '@expo-google-fonts/open-sans';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { ShareIntentProvider } from 'expo-share-intent';
import { useTranslation } from 'react-i18next';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnalyticsProvider } from '@/analytics/AnalyticsProvider';
import { loadLanguagePreference } from '@/i18n';
import { LaunchOverlay } from '@/components/LaunchOverlay';
import { IntentHandlers } from '@/features/IntentHandlers';
import { AlertHandlers } from '@/features/watch/AlertHandlers';
import { watchConnectivity } from '@/lib/network';
import { MapLayerProvider } from '@/map/layers';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

// Offline: queries pause and resume on reconnect instead of failing.
watchConnectivity();

const queryClient = new QueryClient({
  // gcTime must cover the persisted age so cached lookups survive restarts (offline use).
  defaultOptions: { queries: { staleTime: 10 * 60_000, gcTime: 7 * 24 * 60 * 60_000, retry: 1 } },
});

/** Recently viewed properties and topics are saved on the device for 7 days so they open offline. */
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'query-cache.v1', throttleTime: 2000 });
const PERSISTED = new Set(['resolve', 'topic', 'permit']);

function ThemedStack() {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  return (
    <>
      <StatusBar style={theme.dark || theme.style === 'atlas' || theme.style === 'win95' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.headerBg },
          headerTintColor: c.headerText,
          headerTitleStyle: { fontFamily: theme.fonts.heading, color: c.headerText },
          headerShadowVisible: theme.style !== 'ios',
          contentStyle: { backgroundColor: c.background },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false, title: t('Map') }} />
        <Stack.Screen name="search" options={{ headerShown: false }} />
        <Stack.Screen name="[address]/[topic]" options={{ headerShown: false }} />
        <Stack.Screen name="property-activity" options={{ title: t('Recent Property Activity') }} />
        <Stack.Screen name="zoning-permits" options={{ title: t('Recent Zoning Permits') }} />
        <Stack.Screen name="permit/[id]" options={{ title: t('Permit'), headerBackTitle: t('Back') }} />
        <Stack.Screen name="settings" options={{ title: t('Settings') }} />
        <Stack.Screen name="about" options={{ title: t('About') }} />
        <Stack.Screen name="privacy" options={{ title: t('Privacy Policy') }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    loadLanguagePreference().catch(() => {});
  }, []);
  // Fonts are only used by the Atlas theme; render immediately and let text reflow once loaded.
  useFonts({ OpenSans_400Regular, OpenSans_600SemiBold, OpenSans_700Bold, Montserrat_700Bold });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    {/* Share-sheet text arrives through this provider; it must wrap everything else. */}
    <ShareIntentProvider>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 7 * 24 * 60 * 60_000,
        dehydrateOptions: {
          shouldDehydrateQuery: (q) => q.state.status === 'success' && PERSISTED.has(String(q.queryKey[0])),
        },
      }}>
      <ThemeProvider>
        <MapLayerProvider>
          <AnalyticsProvider>
            <IntentHandlers />
            <AlertHandlers />
            <ThemedStack />
          </AnalyticsProvider>
        </MapLayerProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
    {/* Last, so it covers everything while the app starts. */}
    <LaunchOverlay />
    </ShareIntentProvider>
    </GestureHandlerRootView>
  );
}
