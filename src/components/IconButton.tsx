import { Pressable } from 'react-native';

import { bevel, T } from '@/theme/primitives';
import { useTheme } from '@/theme/ThemeProvider';

/** Small square button with a text glyph (no icon font needed). */
export function IconButton({ glyph, label, onPress, testID }: { glyph: string; label: string; onPress: () => void; testID?: string }) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
        theme.style === 'win95'
          ? bevel(theme, pressed)
          : {
              borderRadius: theme.style === 'atlas' ? 0 : 22,
              borderWidth: theme.style === 'atlas' ? 2 : 0,
              borderColor: c.headerBg,
              opacity: pressed ? 0.7 : 1,
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
              elevation: 2,
            },
      ]}>
      <T maxFontSizeMultiplier={1.3} importantForAccessibility="no" style={{ fontSize: 20, color: theme.style === 'win95' ? c.text : c.primary }}>
        {glyph}
      </T>
    </Pressable>
  );
}
