import { type ReactNode, useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme/ThemeProvider';

export type Detent = 'peek' | 'half' | 'full';
const ORDER: Detent[] = ['peek', 'half', 'full'];

/** Visible height of the sheet when it is collapsed: handle, address and the Save/Share/Street View row. */
const PEEK_HEIGHT = 100;
/** Gap left above the full sheet so the toolbar (back, layers, search) stays usable. */
const FULL_TOP_GAP = 60;

/** Top edge of the sheet (its translateY) for each detent, for a given window height. */
export function sheetPositions(windowHeight: number, insetTop: number, insetBottom: number): Record<Detent, number> {
  const full = insetTop + FULL_TOP_GAP;
  const peek = windowHeight - insetBottom - PEEK_HEIGHT;
  const half = Math.min(Math.max(Math.round(windowHeight * 0.48), full + 80), peek - 80);
  return { full, half, peek };
}

/** Where a flick would come to rest if it kept decelerating (UIScrollView's decay). */
function project(velocity: number, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Past an edge, the sheet follows the finger less and less. */
function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

const SPRING = { duration: 300, dampingRatio: 0.8, reduceMotion: ReduceMotion.System } as const;

type Props = {
  detent: Detent;
  onDetentChange: (detent: Detent) => void;
  /** Drag area under the handle (title, buttons, tabs). */
  header: ReactNode;
  /** Scrolling content. */
  children: ReactNode;
};

/**
 * A sheet over a full-screen map with three heights, like Apple Maps: drag the handle
 * or header, flick, or tap the handle. VoiceOver users adjust it with swipe up/down.
 */
export function BottomSheet({ detent, onDetentChange, header, children }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const positions = useMemo(() => sheetPositions(windowHeight, insets.top, insets.bottom), [windowHeight, insets.top, insets.bottom]);

  const y = useSharedValue(positions[detent]);
  const start = useSharedValue(0);
  /** Where the sheet is heading; lets a detent change from a drag skip the follow-up animation. */
  const target = useSharedValue(positions[detent]);

  // Detent changed by a tap, VoiceOver, the parent, or a rotation/fold: move there.
  useEffect(() => {
    const to = positions[detent];
    if (target.get() !== to) {
      target.set(to);
      y.set(withSpring(to, SPRING));
    }
  }, [detent, positions, target, y]);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-8, 8]) // vertical intent before taking over
        .failOffsetX([-16, 16]) // let the topic tabs scroll sideways
        .onStart(() => {
          start.set(y.get());
        })
        .onUpdate((e) => {
          const next = start.get() + e.translationY;
          const span = positions.peek - positions.full;
          if (next < positions.full) y.set(positions.full + rubberband(next - positions.full, span));
          else if (next > positions.peek) y.set(positions.peek + rubberband(next - positions.peek, span));
          else y.set(next);
        })
        .onEnd((e) => {
          // Velocity decides as much as distance: a quick flick moves a whole step.
          const projected = y.get() + project(e.velocityY);
          let best: Detent = 'half';
          for (const d of ['peek', 'half', 'full'] as const) {
            if (Math.abs(positions[d] - projected) < Math.abs(positions[best] - projected)) best = d;
          }
          target.set(positions[best]);
          y.set(withSpring(positions[best], { ...SPRING, velocity: e.velocityY }));
          scheduleOnRN(onDetentChange, best);
        }),
    [positions, onDetentChange, start, target, y],
  );

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  const step = (dir: 1 | -1) => {
    const i = ORDER.indexOf(detent) + dir;
    if (i >= 0 && i < ORDER.length) onDetentChange(ORDER[i]);
  };
  const cycle = () => onDetentChange(detent === 'peek' ? 'half' : detent === 'half' ? 'full' : 'half');
  const stateLabel = { peek: t('Collapsed'), half: t('Half screen'), full: t('Full screen') }[detent];

  return (
    <Animated.View
      style={[
        styles.sheet,
        {
          height: windowHeight - positions.full,
          backgroundColor: c.background,
          borderTopLeftRadius: theme.style === 'win95' ? 0 : 16,
          borderTopRightRadius: theme.style === 'win95' ? 0 : 16,
        },
        sheetStyle,
      ]}>
      <GestureDetector gesture={pan}>
        <View>
          <Pressable
            onPress={cycle}
            hitSlop={8}
            accessibilityRole="adjustable"
            accessibilityLabel={t('Details panel')}
            accessibilityValue={{ text: stateLabel }}
            accessibilityHint={t('Swipe up or down to resize the details over the map')}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
            style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: c.border }]} />
          </Pressable>
          <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>{header}</View>
        </View>
      </GestureDetector>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 12,
          gap: 12,
          // The sheet is taller than what shows at half height; let the end scroll into view.
          paddingBottom: positions[detent] - positions.full + insets.bottom + 12,
        }}>
        {children}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handleArea: { alignItems: 'center', paddingTop: 8, paddingBottom: 10, minHeight: 28 },
  handle: { width: 40, height: 5, borderRadius: 3 },
});
