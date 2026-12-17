import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** Must match the native splash in app.json (expo-splash-screen) so the handoff is invisible. */
export const LAUNCH_BACKGROUND = '#032C72';
const LOGO_SIZE = 120;
const RINGS = 3;
const RING_MS = 1350;
/** How long the rings play before the map shows; long enough for one full ring, short enough not to wait on. */
const SHOW_MS = 1500;
const FADE_MS = 400;

// Keep the native splash up until the overlay has drawn, so the map never flashes in between.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** One ring rippling out from behind the logo, like the bell ringing. */
function Ring({ index }: { index: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(index * (RING_MS / RINGS), withRepeat(withTiming(1, { duration: RING_MS, easing: Easing.out(Easing.cubic) }), -1));
  }, [index, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 0.85 * (1 - t.value),
    transform: [{ scale: 0.9 + t.value * 2.4 }],
  }));
  return <Animated.View style={[styles.ring, style]} />;
}

/**
 * Animated launch screen: continues the native splash (same logo, same place, same color) with rings
 * behind the logo, then fades into the app. It never blocks touches and screen readers skip it.
 */
export function LaunchOverlay() {
  const reduceMotion = useReducedMotion();
  const [done, setDone] = useState(false);
  const opacity = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    // If the first frame never reports layout, don't leave the native splash up.
    const fallback = setTimeout(() => SplashScreen.hide(), 1000);
    const timer = setTimeout(
      () => {
        opacity.value = withTiming(0, { duration: FADE_MS }, (finished) => {
          if (finished) scheduleOnRN(setDone, true);
        });
      },
      reduceMotion ? 300 : SHOW_MS,
    );
    return () => {
      clearTimeout(fallback);
      clearTimeout(timer);
    };
  }, [opacity, reduceMotion]);

  if (done) return null;
  return (
    <Animated.View
      testID="launch-overlay"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={() => SplashScreen.hide()}
      style={[StyleSheet.absoluteFill, styles.screen, fade]}>
      <StatusBar style="light" />
      <View style={styles.center}>
        {reduceMotion ? null : Array.from({ length: RINGS }, (_, i) => <Ring key={i} index={i} />)}
        <Image source={require('../../assets/images/splash-logo.png')} style={styles.logo} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: LAUNCH_BACKGROUND, alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
  center: { width: LOGO_SIZE, height: LOGO_SIZE, alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO_SIZE, height: LOGO_SIZE },
  ring: {
    position: 'absolute',
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    borderWidth: 3,
    borderColor: '#9cc8ff',
    backgroundColor: 'rgba(156, 200, 255, 0.08)',
  },
});
