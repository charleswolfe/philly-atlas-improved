import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import es from './locales/es.json';
import fr from './locales/fr.json';
import pl from './locales/pl.json';
import ru from './locales/ru.json';
import vi from './locales/vi.json';
import zh from './locales/zh.json';

/**
 * Keys are the English text itself, so untranslated strings fall back to English.
 * To add a string, wrap the English text in t() and run `node scripts/i18n-check.mjs`.
 */
export const LANGUAGES = {
  en: 'English',
  es: 'Español',
  zh: '中文（简体）',
  ru: 'Русский',
  pl: 'Polski',
  fr: 'Français',
  vi: 'Tiếng Việt',
} as const;
export type Language = keyof typeof LANGUAGES;
export type LanguagePreference = Language | 'auto';

const STORAGE_KEY = 'settings.language.v1';

function deviceLanguage(): Language {
  for (const l of getLocales()) {
    const code = (l.languageCode ?? '').toLowerCase();
    if (code in LANGUAGES) return code as Language;
  }
  return 'en';
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    zh: { translation: zh },
    ru: { translation: ru },
    pl: { translation: pl },
    fr: { translation: fr },
    vi: { translation: vi },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  keySeparator: false,
  nsSeparator: false,
  returnEmptyString: false,
  interpolation: { escapeValue: false },
});

export async function loadLanguagePreference(): Promise<LanguagePreference> {
  const saved = (await AsyncStorage.getItem(STORAGE_KEY).catch(() => null)) as LanguagePreference | null;
  const pref = saved && (saved === 'auto' || saved in LANGUAGES) ? saved : 'auto';
  await i18n.changeLanguage(pref === 'auto' ? deviceLanguage() : pref);
  return pref;
}

export async function setLanguagePreference(pref: LanguagePreference) {
  await AsyncStorage.setItem(STORAGE_KEY, pref).catch(() => {});
  await i18n.changeLanguage(pref === 'auto' ? deviceLanguage() : pref);
}

/** BCP 47 locale for dates and numbers in the current language. */
export function currentLocale(): string {
  const lang = i18n.language as Language;
  return lang === 'zh' ? 'zh-Hans-CN' : lang === 'en' ? 'en-US' : lang;
}

/** Translate outside React (API code). */
export const t = (key: string, options?: Record<string, unknown>): string => i18n.t(key, (options ?? {}) as Record<string, unknown>) as string;

export default i18n;
