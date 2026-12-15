import * as AppIntents from 'expo-app-intents';
import { router } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { reportExternalLookup } from '@/analytics/telemetry';

/** First line of shared text that looks like an address or account number (drops URLs and extra lines). */
export function queryFromSharedText(text: string | null | undefined): string | null {
  if (!text) return null;
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/https?:\/\/\S+/g, '').trim())
    .filter(Boolean);
  const pick = lines.find((l) => /^\d{9}$/.test(l) || /^\d{3}[NS]\d{6}$/i.test(l) || /^\d+[A-Z]?\s+\S+/i.test(l)) ?? lines[0];
  return pick ? pick.slice(0, 120) : null;
}

function openSearch(query: string) {
  router.push({ pathname: '/search', params: { q: query } });
}

/** iOS Shortcuts / Siri: "Look Up Philly Property" (see app-intents/LookUpPropertyIntent.swift). */
function AppIntentHandler() {
  AppIntents.useAppIntents(async (pending) => {
    for (const invocation of pending) {
      if (invocation.name === 'lookUpProperty') {
        const q = invocation.params?.query;
        if (typeof q === 'string' && q.trim()) {
          reportExternalLookup('shortcut');
          openSearch(q.trim());
        }
      }
      await AppIntents.removePendingInvocationAsync(invocation.id);
    }
  });
  return null;
}

/** Text shared into the app from Maps, Messages, Notes, a browser… (iOS share extension, Android share target). */
function ShareHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (!hasShareIntent) return;
    const q = queryFromSharedText(shareIntent.text ?? shareIntent.meta?.title ?? null);
    resetShareIntent();
    if (q) {
      reportExternalLookup('share');
      openSearch(q);
    }
  }, [hasShareIntent, shareIntent, resetShareIntent]);
  return null;
}

export function IntentHandlers() {
  return (
    <>
      {Platform.OS === 'ios' ? <AppIntentHandler /> : null}
      <ShareHandler />
    </>
  );
}
