import { type ReactNode } from 'react';
import { t } from '@/i18n';
import { openExternal } from '@/lib/openExternal';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from './ThemeProvider';
import type { Theme } from './tokens';

/** Win95-style raised (or sunken) 3D border. */
export function bevel(theme: Theme, sunken = false): ViewStyle {
  const { bevelLight, bevelDark } = theme.colors;
  return {
    borderWidth: 2,
    borderTopColor: sunken ? bevelDark : bevelLight,
    borderLeftColor: sunken ? bevelDark : bevelLight,
    borderRightColor: sunken ? bevelLight : theme.colors.bevelDarkest,
    borderBottomColor: sunken ? bevelLight : theme.colors.bevelDarkest,
  };
}

/** `page` is caption-sized text drawn directly on the screen background (outside panels). */
type Variant = 'body' | 'caption' | 'label' | 'title' | 'heading' | 'page';

export function T({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const theme = useTheme();
  const base = theme.fontSize;
  const s: TextStyle = (() => {
    switch (variant) {
      case 'page':
        return { fontSize: base - 3, color: theme.colors.onBackgroundMuted, fontFamily: theme.fonts.regular };
      case 'caption':
        return { fontSize: base - 3, color: theme.colors.textMuted, fontFamily: theme.fonts.regular };
      case 'label':
        return {
          fontSize: base - 2,
          color: theme.colors.textMuted,
          fontFamily: theme.fonts.semibold,
          fontWeight: theme.fonts.semibold ? undefined : '600',
        };
      case 'title':
        return {
          fontSize: base + 2,
          color: theme.colors.text,
          fontFamily: theme.fonts.bold,
          fontWeight: theme.fonts.bold && theme.style !== 'win95' ? undefined : '700',
        };
      case 'heading':
        return {
          fontSize: base + 7,
          color: theme.colors.text,
          fontFamily: theme.fonts.heading,
          fontWeight: theme.fonts.heading && theme.style !== 'win95' ? undefined : '700',
        };
      default:
        return { fontSize: base, color: theme.colors.text, fontFamily: theme.fonts.regular };
    }
  })();
  return <Text {...rest} style={[s, style]} />;
}

export function LinkText({ href, children, context = 'link' }: { href: string; children: ReactNode; context?: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="link"
      onPress={() => openExternal(href, typeof children === 'string' ? children : null, context)}
      style={{
        color: theme.colors.link,
        fontSize: theme.fontSize,
        fontFamily: theme.fonts.regular,
        textDecorationLine: theme.style === 'win95' || theme.style === 'atlas' ? 'underline' : 'none',
      }}>
      {children}
    </Text>
  );
}

/** A content block: card (Material), inset group (iOS), window (Win95) or flat panel (Atlas). */
export function Panel({
  title,
  right,
  children,
  style,
  testID,
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const theme = useTheme();
  const c = theme.colors;

  if (theme.panel === 'window') {
    return (
      <View testID={testID} style={[{ backgroundColor: c.surface, padding: 2 }, bevel(theme), style]}>
        {title ? (
          <View style={[styles.row, { backgroundColor: c.headerBg, paddingHorizontal: 6, paddingVertical: 3 }]}>
            <T accessibilityRole="header" style={{ color: c.headerText, fontWeight: '700', flex: 1 }} numberOfLines={1}>
              {title}
            </T>
            {right}
          </View>
        ) : null}
        <View style={{ padding: 8, gap: 6 }}>{children}</View>
      </View>
    );
  }

  if (theme.panel === 'grouped') {
    return (
      <View testID={testID} style={style}>
        {title ? (
          <View style={[styles.row, { paddingHorizontal: 16, paddingBottom: 6 }]}>
            <T accessibilityRole="header" variant="caption" style={{ textTransform: 'uppercase', flex: 1 }}>
              {title}
            </T>
            {right}
          </View>
        ) : null}
        <View style={{ backgroundColor: c.surface, borderRadius: theme.radius, padding: 14, gap: 8 }}>{children}</View>
      </View>
    );
  }

  if (theme.panel === 'flat') {
    return (
      <View testID={testID} style={[{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }, style]}>
        {title ? (
          <View style={[styles.row, { backgroundColor: c.headerBg, paddingHorizontal: 12, paddingVertical: 8 }]}>
            <T accessibilityRole="header" variant="title" style={{ color: c.headerText, flex: 1 }}>
              {title}
            </T>
            {right}
          </View>
        ) : null}
        <View style={{ padding: 12, gap: 8 }}>{children}</View>
      </View>
    );
  }

  // Material card
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: theme.radius,
          padding: 16,
          gap: 8,
          shadowColor: '#000',
          shadowOpacity: theme.dark ? 0 : 0.08,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 1,
        },
        style,
      ]}>
      {title ? (
        <View style={styles.row}>
          <T accessibilityRole="header" variant="title" style={{ flex: 1 }}>
            {title}
          </T>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function FieldRow({ label, value, href }: { label: string; value?: string | null; href?: string }) {
  const theme = useTheme();
  const shown = value === null || value === undefined || value === '' ? '—' : value;
  const spoken = value === null || value === undefined || value === '' ? t('not available') : value;
  return (
    <View
      // Read label and value together ("Owners: City of Phila") instead of as two stops.
      accessible
      accessibilityLabel={`${label}: ${spoken}`}
      accessibilityRole={href ? 'link' : undefined}
      onAccessibilityTap={href ? () => openExternal(href, label, 'field') : undefined}
      style={{
        flexDirection: 'row',
        gap: 12,
        paddingVertical: 4,
        borderBottomWidth: theme.style === 'win95' ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: theme.colors.border,
      }}>
      <T variant="label" style={{ width: '40%' }}>
        {label}
      </T>
      <View style={{ flex: 1 }}>{href ? <LinkText href={href}>{shown}</LinkText> : <T selectable>{shown}</T>}</View>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  accessibilityLabel,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const theme = useTheme();
  const c = theme.colors;
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        { paddingHorizontal: 14, paddingVertical: 8, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
        theme.style === 'win95'
          ? [{ backgroundColor: c.surface }, bevel(theme, pressed)]
          : {
              backgroundColor: primary ? c.primary : 'transparent',
              borderRadius: theme.style === 'material' ? 20 : theme.radius,
              borderWidth: primary ? 0 : 1,
              borderColor: c.border,
              opacity: pressed ? 0.7 : 1,
            },
      ]}>
      <T
        style={{
          color: theme.style === 'win95' ? c.text : primary ? c.onPrimary : c.primary,
          fontWeight: '600',
        }}>
        {label}
      </T>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <TextInput
      placeholderTextColor={c.textMuted}
      {...props}
      style={[
        {
          color: c.text,
          backgroundColor: c.inputBg,
          fontSize: theme.fontSize + 1,
          fontFamily: theme.fonts.regular,
          paddingHorizontal: 12,
          paddingVertical: 10,
        },
        theme.style === 'win95'
          ? bevel(theme, true)
          : theme.style === 'atlas'
            ? { borderWidth: 2, borderColor: c.headerBg }
            : { borderRadius: theme.style === 'material' ? 28 : theme.radius },
        props.style,
      ]}
    />
  );
}

/** Horizontal set of selectable options (topics, filters, settings). */
export function Choices<K extends string>({
  options,
  value,
  onChange,
  wrap = true,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  wrap?: boolean;
}) {
  const theme = useTheme();
  const c = theme.colors;
  return (
    <View style={{ flexDirection: 'row', flexWrap: wrap ? 'wrap' : 'nowrap', gap: 6 }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.key)}
            style={[
              { paddingHorizontal: 12, paddingVertical: 6, minHeight: 40, justifyContent: 'center' },
              theme.style === 'win95'
                ? [{ backgroundColor: c.surface }, bevel(theme, active)]
                : {
                    backgroundColor: active ? c.primary : c.surface,
                    borderRadius: theme.style === 'material' ? 8 : theme.style === 'ios' ? 16 : 0,
                    borderWidth: 1,
                    borderColor: active ? c.primary : c.border,
                  },
            ]}>
            <T
              style={{
                fontSize: theme.fontSize - 1,
                color: theme.style === 'win95' ? c.text : active ? c.onPrimary : c.text,
                fontWeight: active ? '700' : '400',
              }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
