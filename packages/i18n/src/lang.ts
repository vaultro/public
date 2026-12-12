/** Canonical language metadata shared by the app and the relayer renderer. */
export type Lang = 'pt' | 'en' | 'es' | 'fr' | 'hi' | 'id' | 'ja' | 'ko' | 'ru' | 'tr' | 'vi' | 'zh';

export const LANG_FLAGS: Record<Lang, string> = {
  pt: '🇧🇷',
  en: '🇺🇸',
  es: '🇪🇸',
  fr: '🇫🇷',
  hi: '🇮🇳',
  id: '🇮🇩',
  ja: '🇯🇵',
  ko: '🇰🇷',
  ru: '🇷🇺',
  tr: '🇹🇷',
  vi: '🇻🇳',
  zh: '🇨🇳',
};

export const LANG_NAMES: Record<Lang, string> = {
  pt: 'Português',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  hi: 'हिन्दी',
  id: 'Bahasa Indonesia',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  tr: 'Türkçe',
  vi: 'Tiếng Việt',
  zh: '中文',
};
