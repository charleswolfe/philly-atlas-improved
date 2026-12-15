import { Platform } from 'react-native';

/** Visual style families. "auto" picks iOS on iPhone/iPad and Material on Android. */
export type ThemeStyle = 'atlas' | 'material' | 'ios' | 'win95';
export type ThemeStylePreference = ThemeStyle | 'auto';
export type AppearancePreference = 'system' | 'light' | 'dark';

export const THEME_STYLE_LABELS: Record<ThemeStylePreference, string> = {
  auto: 'Automatic',
  atlas: 'Atlas (web)',
  material: 'Material',
  ios: 'iOS',
  win95: 'Windows 95',
};

export type Palette = {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  /** Text drawn directly on `background` (outside panels). */
  onBackground: string;
  onBackgroundMuted: string;
  primary: string;
  onPrimary: string;
  border: string;
  headerBg: string;
  headerText: string;
  link: string;
  danger: string;
  inputBg: string;
  /** Win95 bevel colors; other styles use border. */
  bevelLight: string;
  bevelDark: string;
  bevelDarkest: string;
};

export type Theme = {
  style: ThemeStyle;
  dark: boolean;
  colors: Palette;
  radius: number;
  /** How panels are drawn. */
  panel: 'card' | 'grouped' | 'window' | 'flat';
  fonts: { regular?: string; semibold?: string; bold?: string; heading?: string };
  /** Base font size; Win95 is a little smaller. */
  fontSize: number;
  /** Invert raster basemap colors in dark mode. */
  mapDark: boolean;
};

const ARIAL = Platform.select({ ios: 'Arial', android: 'sans-serif', default: 'Arial, sans-serif' });

const palettes: Record<ThemeStyle, { light: Palette; dark: Palette }> = {
  // Colors approximate atlas.phila.gov / the phila.gov design system. No City logos or seal are used.
  atlas: {
    light: {
      background: '#f0f0f0',
      surface: '#ffffff',
      surfaceAlt: '#f0f0f0',
      text: '#444444',
      textMuted: '#6d6d6d',
      onBackground: '#444444',
      onBackgroundMuted: '#6d6d6d',
      primary: '#2176d2',
      onPrimary: '#ffffff',
      border: '#cfcfcf',
      headerBg: '#0f4d90',
      headerText: '#ffffff',
      link: '#2176d2',
      danger: '#cc3000',
      inputBg: '#ffffff',
      bevelLight: '#ffffff',
      bevelDark: '#cfcfcf',
      bevelDarkest: '#a1a1a1',
    },
    dark: {
      background: '#0b1a2b',
      surface: '#13263d',
      surfaceAlt: '#0f2033',
      text: '#e8edf2',
      textMuted: '#a7b4c2',
      onBackground: '#e8edf2',
      onBackgroundMuted: '#a7b4c2',
      primary: '#96c9ff',
      onPrimary: '#0b1a2b',
      border: '#2a4260',
      headerBg: '#0f4d90',
      headerText: '#ffffff',
      link: '#96c9ff',
      danger: '#ff8a65',
      inputBg: '#0f2033',
      bevelLight: '#2a4260',
      bevelDark: '#0b1a2b',
      bevelDarkest: '#000000',
    },
  },
  // Material 3 baseline scheme.
  material: {
    light: {
      background: '#fef7ff',
      surface: '#f7f2fa',
      surfaceAlt: '#ece6f0',
      text: '#1d1b20',
      textMuted: '#49454f',
      onBackground: '#1d1b20',
      onBackgroundMuted: '#49454f',
      primary: '#6750a4',
      onPrimary: '#ffffff',
      border: '#cac4d0',
      headerBg: '#fef7ff',
      headerText: '#1d1b20',
      link: '#6750a4',
      danger: '#b3261e',
      inputBg: '#ece6f0',
      bevelLight: '#ffffff',
      bevelDark: '#cac4d0',
      bevelDarkest: '#79747e',
    },
    dark: {
      background: '#141218',
      surface: '#1d1b20',
      surfaceAlt: '#2b2930',
      text: '#e6e0e9',
      textMuted: '#cac4d0',
      onBackground: '#e6e0e9',
      onBackgroundMuted: '#cac4d0',
      primary: '#d0bcff',
      onPrimary: '#381e72',
      border: '#49454f',
      headerBg: '#141218',
      headerText: '#e6e0e9',
      link: '#d0bcff',
      danger: '#f2b8b5',
      inputBg: '#2b2930',
      bevelLight: '#49454f',
      bevelDark: '#141218',
      bevelDarkest: '#000000',
    },
  },
  // iOS system colors.
  ios: {
    light: {
      background: '#f2f2f7',
      surface: '#ffffff',
      surfaceAlt: '#f2f2f7',
      text: '#000000',
      textMuted: '#6c6c70',
      onBackground: '#000000',
      onBackgroundMuted: '#6c6c70',
      primary: '#0062cc',
      onPrimary: '#ffffff',
      border: '#c6c6c8',
      headerBg: '#f9f9f9',
      headerText: '#000000',
      link: '#0062cc',
      danger: '#ff3b30',
      inputBg: '#7676801f',
      bevelLight: '#ffffff',
      bevelDark: '#c6c6c8',
      bevelDarkest: '#8e8e93',
    },
    dark: {
      background: '#000000',
      surface: '#1c1c1e',
      surfaceAlt: '#2c2c2e',
      text: '#ffffff',
      textMuted: '#ebebf599',
      onBackground: '#ffffff',
      onBackgroundMuted: '#ebebf599',
      primary: '#0a84ff',
      onPrimary: '#000000',
      border: '#38383a',
      headerBg: '#1c1c1e',
      headerText: '#ffffff',
      link: '#0a84ff',
      danger: '#ff453a',
      inputBg: '#7676803d',
      bevelLight: '#38383a',
      bevelDark: '#1c1c1e',
      bevelDarkest: '#000000',
    },
  },
  // Classic Windows 95 look (colors and bevels only; no Microsoft logos or assets).
  win95: {
    light: {
      background: '#008080',
      surface: '#c0c0c0',
      surfaceAlt: '#ffffff',
      text: '#000000',
      textMuted: '#404040',
      onBackground: '#ffffff',
      onBackgroundMuted: '#ffffff',
      primary: '#000080',
      onPrimary: '#ffffff',
      border: '#808080',
      headerBg: '#000080',
      headerText: '#ffffff',
      link: '#0000ee',
      danger: '#800000',
      inputBg: '#ffffff',
      bevelLight: '#ffffff',
      bevelDark: '#808080',
      bevelDarkest: '#000000',
    },
    dark: {
      background: '#002b2b',
      surface: '#3a3a3a',
      surfaceAlt: '#202020',
      text: '#e0e0e0',
      textMuted: '#b0b0b0',
      onBackground: '#e0e0e0',
      onBackgroundMuted: '#b0b0b0',
      primary: '#4aa3e0',
      onPrimary: '#000000',
      border: '#5a5a5a',
      headerBg: '#000060',
      headerText: '#ffffff',
      link: '#7fb2ff',
      danger: '#ff7b7b',
      inputBg: '#202020',
      bevelLight: '#6a6a6a',
      bevelDark: '#202020',
      bevelDarkest: '#000000',
    },
  },
};

export function buildTheme(style: ThemeStyle, dark: boolean): Theme {
  const colors = palettes[style][dark ? 'dark' : 'light'];
  switch (style) {
    case 'atlas':
      return {
        style,
        dark,
        colors,
        radius: 0,
        panel: 'flat',
        fonts: {
          regular: 'OpenSans_400Regular',
          semibold: 'OpenSans_600SemiBold',
          bold: 'OpenSans_700Bold',
          heading: 'Montserrat_700Bold',
        },
        fontSize: 15,
        mapDark: dark,
      };
    case 'material':
      return { style, dark, colors, radius: 16, panel: 'card', fonts: {}, fontSize: 15, mapDark: dark };
    case 'ios':
      return { style, dark, colors, radius: 10, panel: 'grouped', fonts: {}, fontSize: 16, mapDark: dark };
    case 'win95':
      return {
        style,
        dark,
        colors,
        radius: 0,
        panel: 'window',
        fonts: { regular: ARIAL, semibold: ARIAL, bold: ARIAL, heading: ARIAL },
        fontSize: 14,
        mapDark: dark,
      };
  }
}

export function resolveStyle(pref: ThemeStylePreference): ThemeStyle {
  if (pref !== 'auto') return pref;
  return Platform.OS === 'android' ? 'material' : 'ios';
}
