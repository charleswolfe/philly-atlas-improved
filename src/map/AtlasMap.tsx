import { type ComponentType, type Ref, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import type { MapPoint, Shape } from '@/api/topics';
import { t } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';

import { useMapLayer } from './layers';
import { mapHtml } from './mapHtml';

// react-native-webview's class typings don't line up with React 19's JSX types yet.
const WebViewView = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebView> }>;

export type MapState = {
  /** The selected property. */
  center?: { lat: number; lon: number; label?: string };
  /** Extra points for the current topic (schools, 311 requests, ...). */
  points?: MapPoint[];
  /** Parcel, zoning and division outlines for the current topic. */
  shapes?: Shape[];
  /** Topic-specific basemap: 'dor' = Department of Records parcel map (Deeds). */
  basemap?: 'dor';
  /** A tapped result to ring and pan to. */
  highlight?: { lat: number; lon: number; label?: string };
};

type Props = MapState & {
  /** What a screen reader hears for the map, e.g. "Map of 1400 JOHN F KENNEDY BLVD with 15 schools". */
  summary?: string;
  onPress?: (lat: number, lon: number) => void;
  /** A marker was tapped: its index in `points`. Without this, a marker tap counts as a map press. */
  onPointPress?: (index: number) => void;
  /** Top inset so the map centers below floating UI. */
  paddingTop?: number;
  /** Bottom inset so the map centers above a sheet. */
  paddingBottom?: number;
};

/**
 * MapLibre GL JS running in a WebView, with the City's basemap tiles.
 * Runs in Expo Go; can be swapped for @maplibre/maplibre-react-native in a dev build later.
 */
export function AtlasMap({ center, points, shapes, highlight, basemap, onPress, onPointPress, paddingTop = 0, paddingBottom = 0, summary }: Props) {
  const theme = useTheme();
  const { layer } = useMapLayer();
  const ref = useRef<WebView>(null);
  const ready = useRef(false);
  const html = useMemo(() => mapHtml(), []);
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  const state = JSON.stringify({
    center: center ?? null,
    points: points ?? [],
    shapes: shapes ?? [],
    highlight: highlight ?? null,
    basemap: basemap ?? null,
    reduceMotion,
    dark: theme.mapDark && layer === 'map',
    layer,
    accent: theme.colors.primary,
    paddingTop,
    paddingBottom,
  });
  const latest = useRef(state);

  useEffect(() => {
    latest.current = state;
    if (ready.current) ref.current?.injectJavaScript(`window.setState(${state}); true;`);
  }, [state]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type: string; lat?: number; lon?: number; index?: number };
      if (msg.type === 'ready') {
        ready.current = true;
        ref.current?.injectJavaScript(`window.setState(${latest.current}); true;`);
      } else if (msg.type === 'point' && msg.index != null && onPointPress) {
        onPointPress(msg.index);
      } else if ((msg.type === 'press' || msg.type === 'point') && msg.lat != null && msg.lon != null) {
        onPress?.(msg.lat, msg.lon);
      }
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      // The map is a visual extra: everything on it is also in the lists, so screen readers get a
      // one-line summary and skip the web view's internals. Tapping the map is never required.
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary ?? t('Map')}
      importantForAccessibility="yes"
      onLayout={() => ref.current?.injectJavaScript('window.resize && window.resize(); true;')}>
      <WebViewView
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        ref={ref}
        source={{ html, baseUrl: 'https://localhost' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        style={{ backgroundColor: theme.dark ? '#1b1b1b' : '#e8e8e8' }}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
      />
    </View>
  );
}
